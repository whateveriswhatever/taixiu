from fastapi import APIRouter, Response, status
from app.core.config import settings
from app.core.redis import ping_redis

router = APIRouter()


@router.get("/health", summary="Kiểm tra trạng thái hoạt động (Liveness Probe)")
async def health():
    return {
        "status": "ok",
        "service": settings.PROJECT_NAME,
    }


@router.get("/ready", summary="Kiểm tra khả năng tiếp nhận lưu lượng (Readiness Probe)")
async def ready(response: Response):
    redis_ok = await ping_redis()
    if not redis_ok:
        response.status_code = status.HTTP_503_SERVICE_UNAVAILABLE
        return {
            "status": "degraded",
            "redis": "disconnected",
            "detail": "Redis Pub/Sub chưa sẵn sàng",
        }

    return {
        "status": "ready",
        "redis": "connected",
    }

