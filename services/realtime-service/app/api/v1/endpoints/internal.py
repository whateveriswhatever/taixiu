import json
import logging
import time
from fastapi import APIRouter, Depends, Path, status
from redis.asyncio import Redis

from app.api.deps import InternalServiceDep
from app.core.config import settings
from app.core.redis import get_redis_client, ping_redis
from app.schemas.messages import (
    BroadcastRequest,
    RealtimeStatsResponse,
    UserNotifyRequest,
)
from app.services.connection_manager import connection_manager

logger = logging.getLogger(__name__)

router = APIRouter()

SERVICE_START_TIME = time.time()


@router.get(
    "/stats",
    response_model=RealtimeStatsResponse,
    summary="Xem thông số kỹ thuật và số lượng kết nối thời gian thực",
)
async def get_stats():
    """Xem số lượng kết nối active, người chơi đã xác thực và trạng thái Redis."""
    stats = connection_manager.get_stats()
    redis_ok = await ping_redis()
    uptime = time.time() - SERVICE_START_TIME

    return RealtimeStatsResponse(
        total_connections=stats["total_connections"],
        authenticated_users=stats["authenticated_users"],
        rooms_count=stats["rooms_count"],
        uptime_seconds=round(uptime, 2),
        redis_connected=redis_ok,
    )


@router.post(
    "/broadcast",
    status_code=status.HTTP_200_OK,
    summary="[Internal/Admin] Phát sự kiện broadcast tới người chơi",
)
async def internal_broadcast(
    payload: BroadcastRequest,
    _: InternalServiceDep,
):
    """
    API nội bộ cho phép Game Engine Service hoặc Admin kích hoạt broadcast sự kiện
    (như ROUND_START, COUNTDOWN_TICK, ROUND_RESULT) tới toàn bộ người chơi.
    """
    # 1. Lan tỏa ngay tới các kết nối cục bộ của pod hiện tại
    if payload.room:
        local_sent = await connection_manager.broadcast_room(
            room=payload.room,
            event=payload.event,
            data=payload.data,
        )
    else:
        local_sent = await connection_manager.broadcast_all(
            event=payload.event,
            data=payload.data,
        )

    # 2. Đồng thời publish lên Redis Pub/Sub để các pod Realtime khác cùng lan tỏa
    redis_client = await get_redis_client()
    if redis_client:
        try:
            redis_msg = json.dumps(
                {
                    "event": payload.event,
                    "data": payload.data,
                    "room": payload.room,
                },
                default=str,
            )
            await redis_client.publish(settings.REDIS_CHANNEL_BROADCAST, redis_msg)
        except Exception as exc:
            logger.warning(f"Không thể publish sự kiện lên Redis: {exc}")

    return {
        "success": True,
        "event": payload.event,
        "local_recipients": local_sent,
        "published_to_redis": redis_client is not None,
    }


@router.post(
    "/notify-user/{user_id}",
    status_code=status.HTTP_200_OK,
    summary="[Internal/Admin] Gửi thông báo riêng cho 1 người chơi",
)
async def notify_single_user(
    payload: UserNotifyRequest,
    _: InternalServiceDep,
    user_id: int = Path(..., description="ID người chơi cần gửi thông báo riêng"),
):
    """
    API nội bộ gửi thông báo trúng thưởng (USER_PAYOUT) hoặc biến động số dư
    tới riêng tài khoản của người chơi đó.
    """
    # 1. Gửi trực tiếp nếu người chơi đang kết nối ở pod này
    local_sent = await connection_manager.send_to_user(
        user_id=user_id,
        event=payload.event,
        data=payload.data,
    )

    # 2. Publish vào kênh riêng của user trên Redis (taixiu:events:user:{user_id})
    # để nếu user kết nối ở pod khác thì pod đó vẫn nhận và gửi được
    redis_client = await get_redis_client()
    if redis_client:
        try:
            channel = f"{settings.REDIS_CHANNEL_USER_PREFIX}{user_id}"
            redis_msg = json.dumps(
                {
                    "event": payload.event,
                    "data": payload.data,
                },
                default=str,
            )
            await redis_client.publish(channel, redis_msg)
        except Exception as exc:
            logger.warning(f"Không thể publish thông báo user lên Redis: {exc}")

    return {
        "success": True,
        "user_id": user_id,
        "event": payload.event,
        "local_recipients": local_sent,
    }

