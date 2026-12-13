import json
import pytest
from httpx import AsyncClient
from starlette.testclient import TestClient

from app.core.config import settings
from app.schemas.messages import RealtimeEventType
from app.services.connection_manager import connection_manager
from app.services.redis_subscriber import redis_subscriber


@pytest.mark.asyncio
async def test_health_check(async_client: AsyncClient):
    """Kiểm tra liveness endpoint."""
    res = await async_client.get("/api/v1/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert "Realtime" in data["service"]


@pytest.mark.asyncio
async def test_ready_check(async_client: AsyncClient):
    """Kiểm tra readiness probe (không crash nếu Redis chưa sẵn sàng)."""
    res = await async_client.get("/api/v1/ready")
    assert res.status_code in [200, 503]


def test_websocket_anonymous_connect_and_ping(sync_client: TestClient):
    """Kiểm tra kết nối ẩn danh và phản hồi Ping/Pong."""
    with sync_client.websocket_connect("/ws") as ws:
        # 1. Nhận gói CONNECTED đầu tiên
        welcome = ws.receive_json()
        assert welcome["event"] == RealtimeEventType.CONNECTED.value
        assert welcome["data"]["authenticated"] is False
        assert welcome["data"]["user_id"] is None
        assert "conn_" in welcome["data"]["connection_id"]

        # 2. Gửi PING -> nhận PONG
        ws.send_json({"action": "PING"})
        pong = ws.receive_json()
        assert pong["event"] == RealtimeEventType.PONG.value
        assert "server_time" in pong["data"]


def test_websocket_authenticated_via_query_token(sync_client: TestClient, player1_token: str):
    """Kiểm tra kết nối kèm token ở URL query parameter."""
    with sync_client.websocket_connect(f"/ws?token={player1_token}&room=taixiu_vip") as ws:
        welcome = ws.receive_json()
        assert welcome["event"] == RealtimeEventType.CONNECTED.value
        assert welcome["data"]["authenticated"] is True
        assert welcome["data"]["user_id"] == 101
        assert welcome["data"]["username"] == "player_alpha"
        assert welcome["data"]["room"] == "taixiu_vip"


def test_websocket_post_handshake_auth(sync_client: TestClient, player1_token: str):
    """Kiểm tra nâng cấp xác thực tài khoản sau khi đã kết nối ẩn danh."""
    with sync_client.websocket_connect("/ws") as ws:
        # Đọc tin chào mừng
        welcome = ws.receive_json()
        assert welcome["data"]["authenticated"] is False

        # Gửi action AUTH
        ws.send_json({"action": "AUTH", "token": player1_token})
        auth_res = ws.receive_json()
        assert auth_res["event"] == RealtimeEventType.AUTH_SUCCESS.value
        assert auth_res["data"]["user_id"] == 101
        assert auth_res["data"]["username"] == "player_alpha"


def test_websocket_auth_with_invalid_token(sync_client: TestClient):
    """Kiểm tra gửi token rác bị từ chối với AUTH_ERROR."""
    with sync_client.websocket_connect("/ws") as ws:
        ws.receive_json()
        ws.send_json({"action": "AUTH", "token": "invalid_jwt_garbage"})
        err = ws.receive_json()
        assert err["event"] == RealtimeEventType.AUTH_ERROR.value
        assert "Token không hợp lệ" in err["data"]["detail"]


def test_websocket_chat_authenticated(sync_client: TestClient, player1_token: str):
    """Kiểm tra gửi chat từ người chơi đã xác thực thành công."""
    with sync_client.websocket_connect(f"/ws?token={player1_token}&room=taixiu_main") as ws:
        ws.receive_json()  # Consume CONNECTED

        # Gửi chat
        ws.send_json({"action": "CHAT", "content": "Tài chắc luôn anh em!"})
        chat_msg = ws.receive_json()
        assert chat_msg["event"] == RealtimeEventType.CHAT_MESSAGE.value
        assert chat_msg["data"]["user_id"] == 101
        assert chat_msg["data"]["username"] == "player_alpha"
        assert chat_msg["data"]["content"] == "Tài chắc luôn anh em!"


def test_websocket_chat_unauthenticated_rejected(sync_client: TestClient):
    """Kiểm tra người chơi ẩn danh bị chặn khi chat."""
    with sync_client.websocket_connect("/ws") as ws:
        ws.receive_json()  # Consume CONNECTED

        ws.send_json({"action": "CHAT", "content": "Spam không đăng nhập"})
        err = ws.receive_json()
        assert err["event"] == RealtimeEventType.ERROR.value
        assert "Vui lòng đăng nhập" in err["data"]["detail"]


def test_internal_broadcast_endpoint(sync_client: TestClient):
    """Kiểm tra gọi API POST /broadcast gửi dữ liệu tới WebSocket client."""
    with sync_client.websocket_connect("/ws") as ws:
        ws.receive_json()  # Consume CONNECTED

        # Gửi yêu cầu broadcast qua REST API nội bộ
        headers = {"X-Internal-Service-Key": settings.INTERNAL_API_KEY}
        payload = {
            "event": RealtimeEventType.COUNTDOWN_TICK.value,
            "data": {
                "round_id": 999,
                "status": "BETTING",
                "time_remaining": 15,
                "total_tai_amount": 5000000,
                "total_xiu_amount": 7500000,
            },
        }
        res = sync_client.post("/api/v1/realtime/broadcast", json=payload, headers=headers)
        assert res.status_code == 200
        assert res.json()["success"] is True
        assert res.json()["local_recipients"] >= 1

        # WebSocket nhận được đúng sự kiện broadcast
        received = ws.receive_json()
        assert received["event"] == RealtimeEventType.COUNTDOWN_TICK.value
        assert received["data"]["round_id"] == 999
        assert received["data"]["time_remaining"] == 15


def test_internal_notify_user_targeted(
    sync_client: TestClient,
    player1_token: str,
    player2_token: str,
):
    """Kiểm tra unicast gửi thông báo trúng thưởng chỉ tới đúng người chơi."""
    with sync_client.websocket_connect(f"/ws?token={player1_token}") as ws1:
        ws1.receive_json()  # Consume CONNECTED ws1

        with sync_client.websocket_connect(f"/ws?token={player2_token}") as ws2:
            ws2.receive_json()  # Consume CONNECTED ws2

            # Gửi thông báo trúng cược cho Player 1 (user_id=101)
            headers = {"X-Internal-Service-Key": settings.INTERNAL_API_KEY}
            payout_payload = {
                "event": RealtimeEventType.USER_PAYOUT.value,
                "data": {
                    "round_id": 888,
                    "bet_id": 1234,
                    "result": "WIN",
                    "payout_amount": 200000,
                },
            }
            res = sync_client.post(
                "/api/v1/realtime/notify-user/101",
                json=payout_payload,
                headers=headers,
            )
            assert res.status_code == 200
            assert res.json()["local_recipients"] == 1

            # Player 1 nhận được tin nhắn
            msg1 = ws1.receive_json()
            assert msg1["event"] == RealtimeEventType.USER_PAYOUT.value
            assert msg1["data"]["payout_amount"] == 200000

            # Gửi một ping từ Player 2 để xác nhận socket của player 2 không bị nhiễm tin nhắn của player 1
            ws2.send_json({"action": "PING"})
            msg2 = ws2.receive_json()
            assert msg2["event"] == RealtimeEventType.PONG.value


def test_internal_api_security_protection(sync_client: TestClient):
    """Kiểm tra API nội bộ chặn các request không có Service Key hoặc quyền Admin."""
    res = sync_client.post(
        "/api/v1/realtime/broadcast",
        json={"event": "TEST", "data": {}},
    )
    assert res.status_code == 403

    res_user = sync_client.post(
        "/api/v1/realtime/notify-user/101",
        json={"event": "TEST", "data": {}},
    )
    assert res_user.status_code == 403


def test_realtime_stats_endpoint(sync_client: TestClient, player1_token: str):
    """Kiểm tra số liệu thống kê realtime."""
    with sync_client.websocket_connect(f"/ws?token={player1_token}") as ws:
        ws.receive_json()
        res = sync_client.get("/api/v1/realtime/stats")
        assert res.status_code == 200
        stats = res.json()
        assert stats["total_connections"] >= 1
        assert stats["authenticated_users"] >= 1
        assert stats["rooms_count"] >= 1
        assert stats["uptime_seconds"] >= 0


@pytest.mark.asyncio
async def test_redis_subscriber_message_dispatch(player1_token: str):
    """Kiểm tra bộ phân phối tin nhắn RedisSubscriber trực tiếp."""
    # 1. Thử nghiệm dispatch broadcast
    raw_broadcast = {
        "type": "message",
        "channel": settings.REDIS_CHANNEL_BROADCAST,
        "data": json.dumps({
            "event": RealtimeEventType.ROUND_SHAKING.value,
            "data": {"round_id": 777, "duration": 10},
        }),
    }
    # Hàm xử lý tin nhắn chạy mượt mà không văng exception
    await redis_subscriber._handle_redis_message(raw_broadcast)

    # 2. Thử nghiệm dispatch user message
    raw_user_msg = {
        "type": "message",
        "channel": f"{settings.REDIS_CHANNEL_USER_PREFIX}101",
        "data": json.dumps({
            "event": RealtimeEventType.USER_PAYOUT.value,
            "data": {"round_id": 777, "amount": 50000},
        }),
    }
    await redis_subscriber._handle_redis_message(raw_user_msg)

