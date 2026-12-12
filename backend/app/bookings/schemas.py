from datetime import datetime
from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, computed_field

from app.events.schemas import SeatQuantity


class BookingCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    quantity: SeatQuantity


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    event_id: UUID
    quantity: int
    unit_price: Decimal
    created_at: datetime
    cancelled_at: datetime | None

    @computed_field
    @property
    def total_price(self) -> Decimal:
        return self.unit_price * self.quantity

    @computed_field
    @property
    def status(self) -> Literal["confirmed", "cancelled"]:
        return "cancelled" if self.cancelled_at is not None else "confirmed"


class BookingHistory(BookingResponse):
    event_title: str
    event_starts_at: datetime
