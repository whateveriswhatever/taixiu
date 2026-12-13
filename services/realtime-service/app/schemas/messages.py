from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, Optional
from pydantic import BaseModel, Field


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class RealtimeEventType(str, Enum):
    CONNECTED = "CONNECTED"
    AUTH_SUCCESS = "AUTH_SUCCESS"
    AUTH_ERROR = "AUTH_ERROR"
    PING = "PING"
    PONG = "PONG"
    ROUND_START = "ROUND_START"
    COUNTDOWN_TICK = "COUNTDOWN_TICK"
    BET_UPDATE = "BET_UPDATE"
    ROUND_SHAKING = "ROUND_SHAKING"
    ROUND_RESULT = "ROUND_RESULT"
    USER_PAYOUT = "USER_PAYOUT"
    CHAT_MESSAGE = "CHAT_MESSAGE"
    ROOM_STATS = "ROOM_STATS"
    SYSTEM_ALERT = "SYSTEM_ALERT"
    ERROR = "ERROR"


class ClientAction(str, Enum):
    PING = "PING"
    AUTH = "AUTH"
    CHAT = "CHAT"
    SUBSCRIBE = "SUBSCRIBE"


class ServerEnvelope(BaseModel):
    event: str
    timestamp: datetime = Field(default_factory=utc_now)
    data: Any = None


class ClientIncomingMessage(BaseModel):
    action: Optional[str] = None
    token: Optional[str] = None
    content: Optional[str] = None
    room: Optional[str] = None


class BroadcastRequest(BaseModel):
    event: str = Field(..., description="Tên sự kiện (ROUND_START, COUNTDOWN_TICK, BET_UPDATE, ...)")
    data: Dict[str, Any] = Field(default_factory=dict, description="Nội dung chi tiết của sự kiện")
    room: Optional[str] = Field(None, description="Tùy chọn broadcast tới một phòng cụ thể (hoặc tất cả nếu None)")


class UserNotifyRequest(BaseModel):
    event: str = Field(..., description="Tên sự kiện gửi riêng cho người dùng (USER_PAYOUT, WALLET_UPDATE, ...)")
    data: Dict[str, Any] = Field(..., description="Dữ liệu thông báo cá nhân")


class RealtimeStatsResponse(BaseModel):
    total_connections: int
    authenticated_users: int
    rooms_count: int
    uptime_seconds: float
    redis_connected: bool

