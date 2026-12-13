from datetime import datetime, timezone
import json
import logging
from typing import Optional
from uuid import uuid4
from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect

from app.core.security import verify_token_or_none
from app.schemas.messages import ClientAction, RealtimeEventType
from app.services.connection_manager import connection_manager

logger = logging.getLogger(__name__)

router = APIRouter()


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


@router.websocket("/ws")
async def websocket_endpoint(
    websocket: WebSocket,
    token: Optional[str] = Query(None, description="JWT Access Token người chơi (nếu có)"),
    room: str = Query("taixiu_main", description="Mã phòng cược Tài Xỉu"),
):
    """
    Endpoint WebSocket thời gian thực cho trò chơi Tài Xỉu.
    - Hỗ trợ cả khách ẩn danh (Anonymous) và người chơi đã đăng nhập (Authenticated).
    - Client có thể xác thực ngay khi bắt tay qua query '?token=...' hoặc gửi gói tin AUTH sau khi kết nối.
    """
    await websocket.accept()

    connection_id = f"conn_{uuid4().hex[:12]}"
    user_id: Optional[int] = None
    username: Optional[str] = None

    # Xác thực token từ query parameter nếu có
    if token:
        payload = verify_token_or_none(token)
        if payload and payload.get("sub"):
            user_id = int(payload["sub"])
            username = payload.get("username", f"player_{user_id}")

    # Đăng ký kết nối vào ConnectionManager
    await connection_manager.register(
        websocket=websocket,
        connection_id=connection_id,
        user_id=user_id,
        username=username,
        room=room,
    )

    # Gửi gói tin chào mừng kèm thông tin định danh
    welcome_payload = {
        "event": RealtimeEventType.CONNECTED.value,
        "timestamp": utc_now().isoformat(),
        "data": {
            "connection_id": connection_id,
            "authenticated": user_id is not None,
            "user_id": user_id,
            "username": username,
            "room": room,
            "server_time": utc_now().isoformat(),
        },
    }
    await websocket.send_text(json.dumps(welcome_payload))

    try:
        while True:
            raw_text = await websocket.receive_text()
            try:
                message_dict = json.loads(raw_text)
            except Exception:
                await connection_manager.send_to_connection(
                    connection_id,
                    RealtimeEventType.ERROR.value,
                    {"detail": "Định dạng tin nhắn phải là JSON hợp lệ"},
                )
                continue

            action = message_dict.get("action")

            # 1. Heartbeat Ping / Pong
            if action == ClientAction.PING.value:
                await connection_manager.send_to_connection(
                    connection_id,
                    RealtimeEventType.PONG.value,
                    {"server_time": utc_now().isoformat()},
                )

            # 2. Xác thực sau khi mở kết nối (Post-handshake Authentication)
            elif action == ClientAction.AUTH.value:
                auth_token = message_dict.get("token")
                auth_payload = verify_token_or_none(auth_token)
                if auth_payload and auth_payload.get("sub"):
                    new_user_id = int(auth_payload["sub"])
                    new_username = auth_payload.get("username", f"player_{new_user_id}")
                    await connection_manager.authenticate(
                        connection_id=connection_id,
                        user_id=new_user_id,
                        username=new_username,
                    )
                    await connection_manager.send_to_connection(
                        connection_id,
                        RealtimeEventType.AUTH_SUCCESS.value,
                        {
                            "user_id": new_user_id,
                            "username": new_username,
                            "message": "Xác thực tài khoản thành công",
                        },
                    )
                else:
                    await connection_manager.send_to_connection(
                        connection_id,
                        RealtimeEventType.AUTH_ERROR.value,
                        {"detail": "Token không hợp lệ hoặc đã hết hạn"},
                    )

            # 3. Tin nhắn trò chuyện trên bàn cược (Chat)
            elif action == ClientAction.CHAT.value:
                meta = connection_manager.get_meta(connection_id)
                if not meta or meta.user_id is None:
                    await connection_manager.send_to_connection(
                        connection_id,
                        RealtimeEventType.ERROR.value,
                        {"detail": "Vui lòng đăng nhập để gửi tin nhắn chat"},
                    )
                    continue

                content = (message_dict.get("content") or "").strip()
                if not content:
                    continue
                if len(content) > 200:
                    content = content[:200]

                chat_data = {
                    "user_id": meta.user_id,
                    "username": meta.username or f"user_{meta.user_id}",
                    "content": content,
                    "room": meta.room,
                }
                # Broadcast tin nhắn cho tất cả người chơi trong phòng
                await connection_manager.broadcast_room(
                    room=meta.room,
                    event=RealtimeEventType.CHAT_MESSAGE.value,
                    data=chat_data,
                )

            # 4. Yêu cầu chưa rõ hoặc không hỗ trợ
            else:
                await connection_manager.send_to_connection(
                    connection_id,
                    RealtimeEventType.ERROR.value,
                    {"detail": f"Hành động '{action}' không được hỗ trợ"},
                )

    except WebSocketDisconnect:
        await connection_manager.unregister(connection_id)
    except Exception as exc:
        logger.debug(f"Kết nối WebSocket {connection_id} bị gián đoạn: {exc}")
        await connection_manager.unregister(connection_id)

