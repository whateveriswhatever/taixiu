import asyncio
from datetime import datetime, timezone
import json
import logging
from typing import Any, Dict, List, Optional, Set
from fastapi import WebSocket
from pydantic import BaseModel

logger = logging.getLogger(__name__)


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


class ConnectionMeta(BaseModel):
    connection_id: str
    user_id: Optional[int] = None
    username: Optional[str] = None
    room: str = "taixiu_main"
    connected_at: datetime


class ConnectionManager:
    """Quản lý các kết nối WebSocket, phân luồng theo phòng và theo người dùng."""

    def __init__(self) -> None:
        self._active_sockets: Dict[str, WebSocket] = {}
        self._meta: Dict[str, ConnectionMeta] = {}
        self._user_to_conns: Dict[int, Set[str]] = {}
        self._room_to_conns: Dict[str, Set[str]] = {}
        self._lock = asyncio.Lock()

    @property
    def total_connections(self) -> int:
        return len(self._active_sockets)

    @property
    def authenticated_users_count(self) -> int:
        return len(self._user_to_conns)

    @property
    def rooms_count(self) -> int:
        return len(self._room_to_conns)

    async def register(
        self,
        websocket: WebSocket,
        connection_id: str,
        user_id: Optional[int] = None,
        username: Optional[str] = None,
        room: str = "taixiu_main",
    ) -> ConnectionMeta:
        """Đăng ký kết nối WebSocket mới vào bộ quản lý."""
        meta = ConnectionMeta(
            connection_id=connection_id,
            user_id=user_id,
            username=username,
            room=room,
            connected_at=utc_now(),
        )

        async with self._lock:
            self._active_sockets[connection_id] = websocket
            self._meta[connection_id] = meta

            # Đưa vào room
            if room not in self._room_to_conns:
                self._room_to_conns[room] = set()
            self._room_to_conns[room].add(connection_id)

            # Đưa vào user mapping nếu đã đăng nhập
            if user_id is not None:
                if user_id not in self._user_to_conns:
                    self._user_to_conns[user_id] = set()
                self._user_to_conns[user_id].add(connection_id)

        logger.info(
            f"Đã mở kết nối {connection_id} (user_id={user_id}, room={room}). "
            f"Tổng kết nối online: {len(self._active_sockets)}"
        )
        return meta

    async def authenticate(self, connection_id: str, user_id: int, username: str) -> bool:
        """Nâng cấp kết nối ẩn danh thành kết nối có định danh sau khi client gửi token."""
        async with self._lock:
            meta = self._meta.get(connection_id)
            if not meta:
                return False

            # Xóa user_id cũ nếu có
            if meta.user_id is not None and meta.user_id in self._user_to_conns:
                self._user_to_conns[meta.user_id].discard(connection_id)
                if not self._user_to_conns[meta.user_id]:
                    del self._user_to_conns[meta.user_id]

            # Cập nhật thông tin mới
            meta.user_id = user_id
            meta.username = username

            if user_id not in self._user_to_conns:
                self._user_to_conns[user_id] = set()
            self._user_to_conns[user_id].add(connection_id)

        logger.info(f"Kết nối {connection_id} đã xác thực thành công cho user_id={user_id} ({username})")
        return True

    async def unregister(self, connection_id: str) -> Optional[ConnectionMeta]:
        """Xóa kết nối khỏi bộ quản lý khi client ngắt kết nối."""
        async with self._lock:
            meta = self._meta.pop(connection_id, None)
            self._active_sockets.pop(connection_id, None)

            if meta:
                # Xóa khỏi room
                if meta.room in self._room_to_conns:
                    self._room_to_conns[meta.room].discard(connection_id)
                    if not self._room_to_conns[meta.room]:
                        del self._room_to_conns[meta.room]

                # Xóa khỏi user mapping
                if meta.user_id is not None and meta.user_id in self._user_to_conns:
                    self._user_to_conns[meta.user_id].discard(connection_id)
                    if not self._user_to_conns[meta.user_id]:
                        del self._user_to_conns[meta.user_id]

        logger.info(f"Đã đóng kết nối {connection_id}. Còn lại: {len(self._active_sockets)}")
        return meta

    def get_meta(self, connection_id: str) -> Optional[ConnectionMeta]:
        return self._meta.get(connection_id)

    async def send_to_connection(self, connection_id: str, event: str, data: Any) -> bool:
        """Gửi thông điệp tới một kết nối socket cụ thể."""
        ws = self._active_sockets.get(connection_id)
        if not ws:
            return False

        payload = {
            "event": event,
            "timestamp": utc_now().isoformat(),
            "data": data,
        }
        try:
            await ws.send_text(json.dumps(payload, default=str))
            return True
        except Exception as exc:
            logger.debug(f"Lỗi khi gửi dữ liệu tới {connection_id}: {exc}")
            # Tự động dọn dẹp kết nối hỏng
            await self.unregister(connection_id)
            return False

    async def broadcast_all(self, event: str, data: Any) -> int:
        """Broadcast thông điệp tới toàn bộ các kết nối đang mở một cách song song."""
        if not self._active_sockets:
            return 0

        conn_ids = list(self._active_sockets.keys())
        tasks = [self.send_to_connection(cid, event, data) for cid in conn_ids]
        results = await asyncio.gather(*tasks, return_exceptions=True)
        success_count = sum(1 for r in results if r is True)
        return success_count

    async def broadcast_room(self, room: str, event: str, data: Any) -> int:
        """Broadcast thông điệp tới các kết nối trong một phòng cụ thể."""
        conn_ids = list(self._room_to_conns.get(room, set()))
        if not conn_ids:
            return 0

        tasks = [self.send_to_connection(cid, event, data) for cid in conn_ids]
        results = await asyncio.gather(*tasks, return_exceptions=True)
        return sum(1 for r in results if r is True)

    async def send_to_user(self, user_id: int, event: str, data: Any) -> int:
        """Gửi thông điệp riêng tới toàn bộ kết nối của một user_id."""
        conn_ids = list(self._user_to_conns.get(user_id, set()))
        if not conn_ids:
            return 0

        tasks = [self.send_to_connection(cid, event, data) for cid in conn_ids]
        results = await asyncio.gather(*tasks, return_exceptions=True)
        return sum(1 for r in results if r is True)

    def get_stats(self) -> Dict[str, Any]:
        """Lấy thông số thống kê kết nối."""
        return {
            "total_connections": self.total_connections,
            "authenticated_users": self.authenticated_users_count,
            "rooms_count": self.rooms_count,
            "rooms": {r: len(c) for r, c in self._room_to_conns.items()},
        }


connection_manager = ConnectionManager()

