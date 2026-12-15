from fastapi import HTTPException
from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.models.deposit import Deposit
from app.models.transaction import TransactionStatus, utc_now
from app.schemas.wallet import DepositConfirmation, DepositRequest
from app.services.wallet_service import wallet_service


async def create_deposit(db: AsyncSession, user_id: int, data: DepositRequest) -> Deposit:
    request = select(Deposit).filter_by(user_id=user_id, request_id=str(data.request_id))
    order = await db.scalar(request)
    if order is None:
        if not all((settings.DEPOSIT_BANK, settings.DEPOSIT_ACCOUNT,
                    settings.DEPOSIT_BENEFICIARY,
                    settings.SEPAY_WEBHOOK_SECRET or settings.DEPOSIT_CONFIRM_KEY)):
            raise HTTPException(503, "Chưa cấu hình chuyển khoản ngân hàng")
        try:
            wallet = await wallet_service.get_or_create_wallet(db, user_id)
            if not wallet.is_active:
                raise HTTPException(403, "Ví của tài khoản đã bị khóa")
            order = Deposit(
                user_id=user_id, request_id=str(data.request_id), amount=data.amount,
                bank=settings.DEPOSIT_BANK, account=settings.DEPOSIT_ACCOUNT,
                beneficiary=settings.DEPOSIT_BENEFICIARY,
            )
            db.add(order)
            await db.flush()
        except IntegrityError:
            await db.rollback()
            order = await db.scalar(request)
            if order is None:
                raise HTTPException(409, "Vui lòng thử lại yêu cầu nạp tiền")
    if order.amount != data.amount:
        raise HTTPException(409, "Mã yêu cầu đã dùng với số tiền khác")
    return order


async def confirm_deposit(db: AsyncSession, code: str, data: DepositConfirmation) -> Deposit:
    # Claim before reading the wallet. Concurrent retries cannot both claim it.
    receipt = data.receipt.upper()
    try:
        order = await db.scalar(
            update(Deposit)
            .where(Deposit.code == code, Deposit.amount == data.amount,
                   Deposit.status == TransactionStatus.PENDING.value)
            .values(status=TransactionStatus.COMPLETED.value, receipt=receipt,
                    completed_at=utc_now())
            .returning(Deposit)
        )
    except IntegrityError:
        await db.rollback()
        raise HTTPException(409, "Mã giao dịch ngân hàng đã được sử dụng")
    if order is None:
        previous = await db.get(Deposit, code)
        if previous is None:
            raise HTTPException(404, "Không tìm thấy yêu cầu nạp tiền")
        if previous.amount != data.amount or previous.receipt != receipt:
            raise HTTPException(409, "Thông tin chuyển khoản không khớp")
        return previous
    await wallet_service.credit_deposit(db, order)
    return order
