from datetime import datetime, timedelta, timezone
from typing import AsyncGenerator
from unittest.mock import AsyncMock
import jwt
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from starlette.testclient import TestClient

from app.core.config import settings
from app.main import app
from app.services.connection_manager import connection_manager


def create_test_token(user_id: int, username: str, role: str = "player") -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": str(user_id),
        "username": username,
        "role": role,
        "type": "access",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=1)).timestamp()),
    }
    return jwt.encode(payload, settings.SECRET_KEY, algorithm=settings.ALGORITHM)


@pytest.fixture(autouse=True)
async def reset_connection_manager():
    """Reset connection manager state between tests."""
    connection_manager._active_sockets.clear()
    connection_manager._meta.clear()
    connection_manager._user_to_conns.clear()
    connection_manager._room_to_conns.clear()
    yield
    connection_manager._active_sockets.clear()
    connection_manager._meta.clear()
    connection_manager._user_to_conns.clear()
    connection_manager._room_to_conns.clear()


@pytest_asyncio.fixture
async def async_client() -> AsyncGenerator[AsyncClient, None]:
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as ac:
        yield ac


@pytest.fixture
def sync_client():
    with TestClient(app) as tc:
        yield tc


@pytest.fixture
def player1_token() -> str:
    return create_test_token(user_id=101, username="player_alpha")


@pytest.fixture
def player2_token() -> str:
    return create_test_token(user_id=102, username="player_beta")


@pytest.fixture
def admin_token() -> str:
    return create_test_token(user_id=999, username="admin_master", role="admin")

