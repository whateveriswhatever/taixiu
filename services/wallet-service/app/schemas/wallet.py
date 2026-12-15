from uuid import UUID
from datetime import datetime
from decimal import Decimal
from enum import Enum
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field


class SettleResult(str, Enum):
    WIN = "WIN"        # Thắng cược
    LOSE = "LOSE"      # Thua cược
    REFUND = "REFUND"  # Hoàn trả cược


class WalletResponse(BaseModel):
    id: int
    user_id: int
    balance: Decimal
    locked_balance: Decimal
    total_balance: Decimal
    currency: str
    is_active: bool
    created_at: datetime
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


class DepositRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")
    amount: int = Field(strict=True, ge=10000, le=50000000)
    request_id: UUID


class DepositConfirmation(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    amount: int = Field(strict=True, ge=10000, le=50000000)
    receipt: str = Field(min_length=1, max_length=100, pattern=r"^[A-Za-z0-9_.:/-]+$")


class DepositResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    code: str
    amount: int
    bank: str
    account: str
    beneficiary: str
    status: str
    created_at: datetime
    completed_at: datetime | None


class DepositStatus(DepositResponse):
    balance: Decimal


class SePayTransfer(BaseModel):
    id: int = Field(strict=True, gt=0, le=2**63 - 1)
    gateway: str
    accountNumber: str
    content: str
    transferType: str
    transferAmount: int = Field(strict=True, ge=10000, le=50000000)


class WithdrawRequest(BaseModel):
    amount: Decimal = Field(..., gt=0, description="Số tiền rút (phải lớn hơn 0)")
    reference_id: Optional[str] = Field(None, description="Mã giao dịch rút đối chiếu")
    description: Optional[str] = Field("Rút tiền từ ví", description="Mô tả giao dịch")


class HoldBetRequest(BaseModel):
    user_id: int = Field(..., description="ID người chơi đặt cược")
    amount: Decimal = Field(..., gt=0, description="Số tiền cược cần tạm giữ")
    reference_id: str = Field(..., description="Khóa định danh cược (ví dụ: round_100_bet_12)")
    description: Optional[str] = Field("Tạm giữ tiền cược Tài Xỉu", description="Mô tả")


class SettleBetRequest(BaseModel):
    user_id: int = Field(..., description="ID người chơi")
    reference_id: str = Field(..., description="Khóa định danh giao dịch cược gốc")
    result: SettleResult = Field(..., description="Kết quả phiên cược: WIN, LOSE, REFUND")
    hold_amount: Decimal = Field(..., gt=0, description="Số tiền đã tạm giữ trước đó")
    payout_amount: Decimal = Field(
        default=Decimal("0.00"), ge=0, description="Tổng số tiền nhận về khi thắng (gốc + lãi)"
    )
    description: Optional[str] = Field("Quyết toán kết quả cược Tài Xỉu", description="Mô tả")


class TransactionResponse(BaseModel):
    id: int
    wallet_id: int
    user_id: int
    amount: Decimal
    balance_before: Decimal
    balance_after: Decimal
    locked_before: Decimal
    locked_after: Decimal
    type: str
    status: str
    reference_id: Optional[str] = None
    description: str
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

