import hashlib
import hmac
import json
import time
from decimal import Decimal
from uuid import uuid4

import pytest

from app.core.config import settings
from tests.conftest import create_test_token


@pytest.mark.asyncio
async def test_signed_transfer(client, bank, monkeypatch, player2_token):
    monkeypatch.setattr(settings, "DEPOSIT_CONFIRM_KEY", "")
    monkeypatch.setattr(settings, "SEPAY_WEBHOOK_SECRET", "test-hook")
    path = "/api/v1/wallet"
    headers = {"Authorization": "Bearer " + create_test_token(910, "qr_player")}
    order = (await client.post(path + "/deposit", headers=headers,
                               json={"request_id": str(uuid4()), "amount": 50000})).json()
    code = order["code"]
    url = f"{path}/deposits/{code}"
    other = {"Authorization": "Bearer " + player2_token}
    assert (await client.get(url, headers=other)).status_code == 404

    async def send(secret="test-hook", offset=0, **changes):
        body = json.dumps({
            "id": 923, "accountNumber": "000123", "gateway": "Test Bank",
            "transferType": "in", "transferAmount": 50000, "code": None,
            "content": f"FT123 {code.lower()} chuyen khoan", **changes,
        }).encode()
        stamp = str(int(time.time()) + offset)
        signature = hmac.new(secret.encode(), stamp.encode() + b"." + body, hashlib.sha256)
        return await client.post(path + "/deposits/sepay/webhook", content=body, headers={
            "Content-Type": "application/json", "X-SePay-Timestamp": stamp,
            "X-SePay-Signature": "sha256=" + signature.hexdigest(),
        })

    assert (await send(secret="different")).status_code == 401
    assert (await send(offset=-360)).status_code == 401
    assert (await send(accountNumber="123")).status_code == 409
    assert (await send(gateway="Other")).status_code == 409
    assert (await send(transferType="out")).status_code == 400
    assert (await send(transferAmount=60000)).status_code == 409
    assert (await send(content="no reference")).status_code == 400
    assert (await send(content=code + " " + code)).status_code == 400
    before = (await client.get(url, headers=headers)).json()
    assert before["status"] == "PENDING"
    for _ in range(2):
        assert (await send()).json() == {"success": True}
    after = (await client.get(url, headers=headers)).json()
    assert after["status"] == "COMPLETED"
    assert Decimal(after["balance"]) == Decimal(before["balance"]) + 50000
