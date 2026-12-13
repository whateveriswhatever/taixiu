from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.endpoints.websocket import websocket_endpoint
from app.api.v1.router import api_router
from app.core.config import settings
from app.core.redis import close_redis
from app.services.redis_subscriber import redis_subscriber


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Khởi động Redis Pub/Sub worker
    await redis_subscriber.start()
    yield
    # Dọn dẹp tài nguyên khi tắt ứng dụng
    await redis_subscriber.stop()
    await close_redis()


app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Microservice Realtime Gateway quản lý hàng chục ngàn kết nối WebSocket, phân phối nhịp đếm ngược và kết quả Tài Xỉu trực tiếp.",
    version="1.0.0",
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url=f"{settings.API_V1_STR}/docs",
    redoc_url=f"{settings.API_V1_STR}/redoc",
    lifespan=lifespan,
)

if settings.BACKEND_CORS_ORIGINS:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.BACKEND_CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

# Đăng ký routes chính thức dưới /api/v1
app.include_router(api_router, prefix=settings.API_V1_STR)

# Đăng ký alias /ws tại gốc domain (phục vụ Nginx rewrite: proxy_pass /ws)
app.add_api_websocket_route("/ws", websocket_endpoint)


@app.get("/", summary="Root index")
async def root():
    return {
        "service": settings.PROJECT_NAME,
        "docs": f"{settings.API_V1_STR}/docs",
        "websocket_endpoint": "/ws",
        "status": "online",
    }

