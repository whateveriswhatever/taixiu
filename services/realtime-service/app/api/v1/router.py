from fastapi import APIRouter

from app.api.v1.endpoints import health, internal, websocket

api_router = APIRouter()

api_router.include_router(health.router, tags=["Health & Readiness"])
api_router.include_router(websocket.router, tags=["WebSocket Realtime"])
api_router.include_router(internal.router, prefix="/realtime", tags=["Internal Realtime Operations"])

