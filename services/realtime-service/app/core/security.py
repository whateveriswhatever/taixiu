import secrets
from typing import Any, Dict, Optional
import jwt

from app.core.config import settings


def decode_token(token: str) -> Dict[str, Any]:
    """Decode and validate a JWT token."""
    try:
        payload = jwt.decode(
            token,
            settings.SECRET_KEY,
            algorithms=[settings.ALGORITHM],
            options={"require": ["exp", "sub", "type"]},
        )
        return payload
    except jwt.ExpiredSignatureError:
        raise ValueError("Token đã hết hạn")
    except jwt.InvalidTokenError:
        raise ValueError("Token không hợp lệ")


def verify_token_or_none(token: Optional[str]) -> Optional[Dict[str, Any]]:
    """Decode JWT token an toàn, trả về None nếu không hợp lệ hoặc đã hết hạn."""
    if not token:
        return None
    try:
        return decode_token(token)
    except Exception:
        return None


def verify_internal_key(provided_key: str) -> bool:
    """Xác thực mã bí mật giao tiếp nội bộ giữa các microservices."""
    if not provided_key:
        return False
    return secrets.compare_digest(provided_key, settings.INTERNAL_API_KEY)

