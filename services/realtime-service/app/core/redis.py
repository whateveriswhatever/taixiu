import logging
from typing import Optional
import redis.asyncio as aioredis
from redis.asyncio import Redis

from app.core.config import settings

logger = logging.getLogger(__name__)

_redis_client: Optional[Redis] = None


async def get_redis_client() -> Optional[Redis]:
    """Lấy thể hiện Redis Client kết nối không đồng bộ."""
    global _redis_client
    if _redis_client is None:
        try:
            _redis_client = aioredis.from_url(
                settings.REDIS_URL,
                encoding="utf-8",
                decode_responses=True,
                socket_connect_timeout=3,
                socket_timeout=5,
            )
        except Exception as e:
            logger.warning(f"Không thể khởi tạo kết nối Redis: {e}")
            _redis_client = None
    return _redis_client


async def ping_redis() -> bool:
    """Kiểm tra tình trạng sống của Redis."""
    try:
        client = await get_redis_client()
        if client:
            return bool(await client.ping())
    except Exception as e:
        logger.debug(f"Redis ping thất bại: {e}")
    return False


async def close_redis() -> None:
    """Đóng kết nối Redis an toàn khi ứng dụng dừng."""
    global _redis_client
    if _redis_client is not None:
        try:
            await _redis_client.aclose()
        except Exception as e:
            logger.error(f"Lỗi khi đóng kết nối Redis: {e}")
        finally:
            _redis_client = None

