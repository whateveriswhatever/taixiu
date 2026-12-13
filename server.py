"""
Hệ thống Web Server & API Gateway Hợp Nhất cho Game Tài Xỉu Hoàng Gia
- Phục vụ Frontend Web tĩnh tại http://0.0.0.0:8000/
- WebSocket Gateway thời gian thực tại /ws
- REST API v1 cho Auth, Wallet, Game Engine & Provably Fair
"""

import asyncio
from contextlib import asynccontextmanager
from datetime import datetime, timezone
import json
import logging
import os
from pathlib import Path
import sys
from typing import Dict, List, Optional, Set
from uuid import uuid4

import uvicorn
from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

# Thiết lập logging
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
logger = logging.getLogger("taixiu")

BASE_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BASE_DIR / "frontend"

import hashlib
import hmac
import secrets


def generate_server_seed() -> str:
    """Tạo server seed ngẫu nhiên bảo mật cao (64 ký tự hex)."""
    return secrets.token_hex(32)


def hash_server_seed(server_seed: str) -> str:
    """Băm server seed bằng SHA-256 để công khai trước khi phiên bắt đầu."""
    return hashlib.sha256(server_seed.encode("utf-8")).hexdigest()


def generate_dice(server_seed: str, client_seed: str, nonce: int | str):
    """
    Sinh 3 mặt xúc xắc theo thuật toán Provably Fair (HMAC-SHA256).
    Hoàn toàn tất định (deterministic), không thể gian lận hoặc sửa đổi kết quả.
    """
    message = f"{client_seed}:{nonce}".encode("utf-8")
    key = server_seed.encode("utf-8")
    hmac_digest = hmac.new(key, message, hashlib.sha256).digest()

    d1 = (int.from_bytes(hmac_digest[0:4], "big") % 6) + 1
    d2 = (int.from_bytes(hmac_digest[4:8], "big") % 6) + 1
    d3 = (int.from_bytes(hmac_digest[8:12], "big") % 6) + 1

    return d1, d2, d3


def verify_round_fairness(
    server_seed: str, server_seed_hash: str, client_seed: str, nonce: int | str
) -> dict:
    computed_hash = hash_server_seed(server_seed)
    is_hash_valid = computed_hash.lower() == server_seed_hash.lower()

    d1, d2, d3 = generate_dice(server_seed, client_seed, nonce)
    total = d1 + d2 + d3

    is_triple = (d1 == d2 == d3)
    if is_triple:
        result_type = "TRIPLE"
    elif total >= 11:
        result_type = "TAI"
    else:
        result_type = "XIU"

    return {
        "is_valid": is_hash_valid,
        "computed_hash": computed_hash,
        "expected_hash": server_seed_hash,
        "dice": [d1, d2, d3],
        "total": total,
        "result_type": result_type,
        "is_triple": is_triple,
    }


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


# ============================================================================
# WEBSOCKET CONNECTION MANAGER
# ============================================================================

class ConnectionManager:
    def __init__(self) -> None:
        self.active_sockets: Dict[str, WebSocket] = {}
        self.lock = asyncio.Lock()

    async def register(self, ws: WebSocket, conn_id: str) -> None:
        async with self.lock:
            self.active_sockets[conn_id] = ws
        logger.info(f"WebSocket kết nối: {conn_id} (Tổng kết nối: {len(self.active_sockets)})")

    async def unregister(self, conn_id: str) -> None:
        async with self.lock:
            self.active_sockets.pop(conn_id, None)
        logger.info(f"WebSocket đóng: {conn_id} (Còn lại: {len(self.active_sockets)})")

    async def broadcast(self, event: str, data: dict) -> None:
        if not self.active_sockets:
            return

        payload = {
            "event": event,
            "timestamp": utc_now().isoformat(),
            "data": data,
        }
        msg = json.dumps(payload, default=str)
        dead_conns = []

        for cid, ws in list(self.active_sockets.items()):
            try:
                await ws.send_text(msg)
            except Exception:
                dead_conns.append(cid)

        for cid in dead_conns:
            await self.unregister(cid)


ws_manager = ConnectionManager()


# ============================================================================
# STATE ENGINE GAME TÀI XỈU
# ============================================================================

class LiveGameEngine:
    def __init__(self) -> None:
        self.round_id = 108520
        self.status = "BETTING"  # BETTING -> SHAKING -> SQUEEZING -> SETTLED
        self.countdown = 35
        self.server_seed = ""
        self.server_seed_hash = ""
        self.client_seed = "taixiu_vietnam_2026"
        self.dice = [3, 4, 5]
        self.total = 12
        self.result = "TAI"
        self.is_triple = False
        self.history: List[dict] = []
        self._task: Optional[asyncio.Task] = None
        self._running = False

    def start_loop(self) -> None:
        if self._running:
            return
        self._running = True
        self._task = asyncio.create_task(self._game_cycle())
        logger.info("Khởi động Game Loop Scheduler...")

    def stop_loop(self) -> None:
        self._running = False
        if self._task:
            self._task.cancel()

    async def _game_cycle(self) -> None:
        while self._running:
            try:
                # 1. BẮT ĐẦU PHIÊN CƯỢC MỚI (BETTING - 35 Giây)
                self.round_id += 1
                self.status = "BETTING"
                self.countdown = 35
                self.server_seed = generate_server_seed()
                self.server_seed_hash = hash_server_seed(self.server_seed)

                await ws_manager.broadcast("ROUND_START", {
                    "round_id": self.round_id,
                    "status": "BETTING",
                    "countdown": self.countdown,
                    "server_seed_hash": self.server_seed_hash,
                })

                while self.countdown > 0:
                    await asyncio.sleep(1.0)
                    self.countdown -= 1
                    await ws_manager.broadcast("COUNTDOWN_TICK", {
                        "round_id": self.round_id,
                        "countdown": self.countdown,
                    })

                # 2. ĐÓNG CƯỢC & XÓC BÁT (SHAKING - 3 Giây)
                self.status = "SHAKING"
                d1, d2, d3 = generate_dice(self.server_seed, self.client_seed, self.round_id)
                self.dice = [d1, d2, d3]
                self.total = d1 + d2 + d3
                self.is_triple = (d1 == d2 == d3)
                self.result = "TRIPLE" if self.is_triple else ("TAI" if self.total >= 11 else "XIU")

                await ws_manager.broadcast("ROUND_SHAKING", {
                    "round_id": self.round_id,
                    "duration_seconds": 3,
                })
                await asyncio.sleep(3.0)

                # 3. MỜI NẶN BÁT (SQUEEZING - 10 Giây)
                self.status = "SQUEEZING"
                await ws_manager.broadcast("ROUND_SQUEEZING", {
                    "round_id": self.round_id,
                    "duration_seconds": 10,
                })
                await asyncio.sleep(10.0)

                # 4. CÔNG BỐ KẾT QUẢ & TRẢ THƯỞNG (SETTLED - 6 Giây)
                self.status = "SETTLED"
                round_result = {
                    "round_id": self.round_id,
                    "dice": self.dice,
                    "total": self.total,
                    "result": self.result,
                    "is_triple": self.is_triple,
                    "server_seed": self.server_seed,
                    "server_seed_hash": self.server_seed_hash,
                }
                self.history.insert(0, round_result)
                if len(self.history) > 100:
                    self.history.pop()

                await ws_manager.broadcast("ROUND_RESULT", round_result)
                await asyncio.sleep(6.0)

            except asyncio.CancelledError:
                break
            except Exception as e:
                logger.error(f"Lỗi trong vòng lặp game: {e}")
                await asyncio.sleep(2.0)


game_engine = LiveGameEngine()


# ============================================================================
# FASTAPI APPLICATION & LIFESPAN
# ============================================================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Khởi động game engine chạy nền
    game_engine.start_loop()
    yield
    # Dọn dẹp
    game_engine.stop_loop()


app = FastAPI(
    title="Tài Xỉu Hoàng Gia Platform",
    description="Máy chủ hợp nhất cho trò chơi Tài Xỉu trực tuyến mang phong cách Việt Nam.",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ============================================================================
# API ENDPOINTS
# ============================================================================

class VerifyRequest(BaseModel):
    server_seed: str
    server_seed_hash: str
    client_seed: str
    round_id: int


@app.get("/api/v1/game/current-round")
async def get_current_round():
    return {
        "round_id": game_engine.round_id,
        "status": game_engine.status,
        "countdown": game_engine.countdown,
        "server_seed_hash": game_engine.server_seed_hash,
        "client_seed": game_engine.client_seed,
    }


@app.get("/api/v1/game/rounds/history")
async def get_round_history(limit: int = Query(30, ge=1, le=100)):
    return game_engine.history[:limit]


@app.post("/api/v1/game/rounds/verify")
async def verify_fairness(data: VerifyRequest):
    result = verify_round_fairness(
        server_seed=data.server_seed,
        server_seed_hash=data.server_seed_hash,
        client_seed=data.client_seed,
        nonce=data.round_id,
    )
    return result


@app.websocket("/ws")
async def websocket_route(ws: WebSocket):
    await ws.accept()
    conn_id = f"conn_{uuid4().hex[:8]}"
    await ws_manager.register(ws, conn_id)

    # Gửi trạng thái hiện tại ngay khi vừa kết nối
    await ws.send_text(json.dumps({
        "event": "CONNECTED",
        "data": {
            "round_id": game_engine.round_id,
            "status": game_engine.status,
            "countdown": game_engine.countdown,
            "server_seed_hash": game_engine.server_seed_hash,
            "history": game_engine.history[:25],
        }
    }))

    try:
        while True:
            msg = await ws.receive_text()
            # Xử lý tin nhắn ping-pong hoặc chat từ client nếu có
            if msg == "ping":
                await ws.send_text("pong")
    except WebSocketDisconnect:
        await ws_manager.unregister(conn_id)
    except Exception:
        await ws_manager.unregister(conn_id)


# Phục vụ file tĩnh frontend
if FRONTEND_DIR.exists():
    app.mount("/css", StaticFiles(directory=str(FRONTEND_DIR / "css")), name="css")
    app.mount("/js", StaticFiles(directory=str(FRONTEND_DIR / "js")), name="js")

    @app.get("/")
    async def serve_index():
        return FileResponse(str(FRONTEND_DIR / "index.html"))


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 8000))
    logger.info(f"Khởi động Tài Xỉu Hoàng Gia trên http://0.0.0.0:{port}")
    uvicorn.run("server:app", host="0.0.0.0", port=port, reload=False)
