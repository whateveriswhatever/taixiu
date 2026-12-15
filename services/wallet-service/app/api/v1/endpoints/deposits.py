import hashlib
import hmac
import re
import time
from secrets import compare_digest

from fastapi import APIRouter, Header, HTTPException, Query, Request
from sqlalchemy import select

from app.api.deps import CurrentPlayerIdDep, DbDep
from app.core.config import settings
from app.models.deposit import Deposit
from app.models.wallet import Wallet
from app.schemas.wallet import (
    DepositConfirmation, DepositRequest, DepositResponse, DepositStatus, SePayTransfer,
)
from app.services import deposit_service

router = APIRouter()


@router.post("/deposit", response_model=DepositResponse)
async def deposit(db: DbDep, player_id: CurrentPlayerIdDep, data: DepositRequest):
    order = await deposit_service.create_deposit(db, player_id, data)
    response = DepositResponse.model_validate(order)
    await db.commit()
    return response


@router.get("/deposits", response_model=list[DepositResponse])
async def history(db: DbDep, player_id: CurrentPlayerIdDep,
                  skip: int = Query(0, ge=0), limit: int = Query(10, ge=1, le=100)):
    return (await db.scalars(
        select(Deposit).filter_by(user_id=player_id)
        .order_by(Deposit.created_at.desc(), Deposit.code.desc()).offset(skip).limit(limit)
    )).all()


@router.get("/deposits/{code}", response_model=DepositStatus)
async def deposit_status(db: DbDep, player_id: CurrentPlayerIdDep, code: str):
    # Read the order and balance from the same committed snapshot.
    row = (await db.execute(
        select(Deposit, Wallet.balance)
        .join(Wallet, Deposit.user_id == Wallet.user_id)
        .where(Deposit.user_id == player_id, Deposit.code == code)
    )).one_or_none()
    if row is None:
        raise HTTPException(404, "Không tìm thấy yêu cầu nạp tiền")
    order, balance = row
    return DepositStatus(**DepositResponse.model_validate(order).model_dump(), balance=balance)


@router.post("/deposits/sepay/webhook")
async def sepay_webhook(request: Request, db: DbDep, data: SePayTransfer):
    secret = settings.SEPAY_WEBHOOK_SECRET
    timestamp = request.headers.get("X-SePay-Timestamp", "")
    signature = request.headers.get("X-SePay-Signature", "")
    if (not secret or not re.fullmatch(r"[0-9]{10}", timestamp)
            or abs(time.time() - int(timestamp)) > 300):
        raise HTTPException(401, "Thông báo không hợp lệ")
    message = timestamp.encode() + b"." + await request.body()
    expected = "sha256=" + hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()
    if not compare_digest(expected.encode(), signature.encode()):
        raise HTTPException(401, "Chữ ký không hợp lệ")

    # Banks may add a prefix or suffix. Never choose between multiple order codes.
    codes = re.findall(r"TX[A-F0-9]{16}(?![A-F0-9])", data.content.upper())
    if data.transferType != "in" or len(codes) != 1:
        raise HTTPException(400, "Không xác định được giao dịch nạp tiền")
    code = codes[0]
    destination = (await db.execute(
        select(Deposit.bank, Deposit.account).where(Deposit.code == code)
    )).one_or_none()
    if (destination is None or destination.account != data.accountNumber
            or destination.bank.casefold() != data.gateway.casefold()):
        raise HTTPException(409, "Tài khoản nhận không khớp")

    payment = DepositConfirmation(amount=data.transferAmount, receipt=f"SEPAY:{data.id}")
    await deposit_service.confirm_deposit(db, code, payment)
    await db.commit()
    return {"success": True}


@router.post("/deposits/{code}/confirm", response_model=DepositResponse)
async def confirm(db: DbDep, code: str, data: DepositConfirmation,
                  x_deposit_key: str = Header(default="")):
    key = settings.DEPOSIT_CONFIRM_KEY
    if not key or not compare_digest(x_deposit_key.encode(), key.encode()):
        raise HTTPException(403, "Không có quyền xác nhận chuyển khoản")
    order = await deposit_service.confirm_deposit(db, code, data)
    response = DepositResponse.model_validate(order)
    await db.commit()
    return response
