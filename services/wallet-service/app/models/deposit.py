from datetime import datetime
from uuid import uuid4

from sqlalchemy import DateTime, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base
from app.models.transaction import TransactionStatus, utc_now


class Deposit(Base):
    __tablename__ = "deposits"
    __table_args__ = (UniqueConstraint("user_id", "request_id"),)

    code: Mapped[str] = mapped_column(
        String(18), primary_key=True, default=lambda: "TX" + uuid4().hex[:16].upper()
    )
    user_id: Mapped[int] = mapped_column(ForeignKey("wallets.user_id"), index=True)
    request_id: Mapped[str] = mapped_column(String(36))
    amount: Mapped[int]
    bank: Mapped[str]
    account: Mapped[str]
    beneficiary: Mapped[str]
    status: Mapped[str] = mapped_column(default=TransactionStatus.PENDING.value)
    receipt: Mapped[str | None] = mapped_column(String(100), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
