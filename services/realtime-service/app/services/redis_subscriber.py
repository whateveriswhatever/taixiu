import asyncio
import json
import logging
from typing import Optional
from redis.asyncio import Redis

from app.core.config import settings
from app.core.redis import get_redis_client
from app.services.connection_manager import connection_manager

logger = logging.getLogger(__name__)


class RedisSubscriber:
    """Tiêu thụ các sự kiện thời gian thực từ Redis Pub/Sub và lan tỏa tới WebSockets."""

    def __init__(self) -> None:
        self._task: Optional[asyncio.Task] = None
        self._running: bool = False

    async def start(self) -> None:
        """Bắt đầu tác vụ chạy nền lắng nghe Redis."""
        if self._running:
            return
        self._running = True
        self._task = asyncio.create_task(self._listen_loop())
        logger.info("Khởi động Redis Subscriber background worker...")

    async def stop(self) -> None:
        """Dừng tác vụ chạy nền."""
        self._running = False
        if self._task:
            self._task.cancel()
            try:
                await self._task
            except asyncio.CancelledError:
                pass
            self._task = None
        logger.info("Đã dừng Redis Subscriber worker.")

    async def _listen_loop(self) -> None:
        """Vòng lặp tiêu thụ sự kiện bền vững với cơ chế tự động kết nối lại (Auto Reconnect)."""
        backoff = 1.0

        while self._running:
            pubsub = None
            try:
                client: Optional[Redis] = await get_redis_client()
                if not client:
                    await asyncio.sleep(min(backoff, 10.0))
                    backoff *= 1.5
                    continue

                pubsub = client.pubsub()
                # Đăng ký kênh broadcast toàn bàn và kênh quản trị
                await pubsub.subscribe(
                    settings.REDIS_CHANNEL_BROADCAST,
                    settings.REDIS_CHANNEL_ADMIN,
                )
                # Đăng ký pattern cho các kênh thông báo riêng của người chơi
                user_pattern = f"{settings.REDIS_CHANNEL_USER_PREFIX}*"
                await pubsub.psubscribe(user_pattern)

                logger.info(
                    f"Đã đăng ký kênh Redis: {settings.REDIS_CHANNEL_BROADCAST}, "
                    f"{user_pattern}, {settings.REDIS_CHANNEL_ADMIN}"
                )
                backoff = 1.0  # Reset backoff khi kết nối thành công

                while self._running:
                    msg = await pubsub.get_message(
                        ignore_subscribe_messages=True,
                        timeout=1.0,
                    )
                    if not msg:
                        await asyncio.sleep(0.05)
                        continue

                    await self._handle_redis_message(msg)

            except asyncio.CancelledError:
                break
            except Exception as exc:
                logger.warning(
                    f"Mất kết nối hoặc lỗi Redis Pub/Sub: {exc}. Thử kết nối lại sau {backoff:.1f}s..."
                )
                await asyncio.sleep(min(backoff, 10.0))
                backoff *= 1.5
            finally:
                if pubsub:
                    try:
                        if hasattr(pubsub, "aclose"):
                            await pubsub.aclose()
                        else:
                            await pubsub.close()
                    except Exception:
                        pass

    async def _handle_redis_message(self, message: dict) -> None:
        """Phân loại và định tuyến thông điệp từ Redis tới các WebSockets phù hợp."""
        try:
            msg_type = message.get("type")
            channel = message.get("channel")
            raw_data = message.get("data")

            if not raw_data or msg_type not in ("message", "pmessage"):
                return

            if isinstance(raw_data, bytes):
                raw_data = raw_data.decode("utf-8")

            payload = json.loads(raw_data) if isinstance(raw_data, str) else raw_data
            if not isinstance(payload, dict):
                return

            event = payload.get("event", "EVENT")
            data = payload.get("data", {})
            room = payload.get("room")

            # 1. Kênh Broadcast toàn bàn
            if channel == settings.REDIS_CHANNEL_BROADCAST:
                if room:
                    await connection_manager.broadcast_room(room, event, data)
                else:
                    await connection_manager.broadcast_all(event, data)

            # 2. Kênh Thông báo riêng từng người chơi (taixiu:events:user:{user_id})
            elif channel and channel.startswith(settings.REDIS_CHANNEL_USER_PREFIX):
                user_id_str = channel[len(settings.REDIS_CHANNEL_USER_PREFIX):]
                if user_id_str.isdigit():
                    user_id = int(user_id_str)
                    await connection_manager.send_to_user(user_id, event, data)

            # 3. Kênh Thông báo khẩn Admin
            elif channel == settings.REDIS_CHANNEL_ADMIN:
                await connection_manager.broadcast_all("SYSTEM_ALERT", data)

        except Exception as exc:
            logger.error(f"Lỗi khi xử lý gói tin Redis: {exc}")


redis_subscriber = RedisSubscriber()
