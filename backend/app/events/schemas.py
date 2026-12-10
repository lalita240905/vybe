from datetime import datetime
from decimal import Decimal
from typing import Annotated, Self
from uuid import UUID

from pydantic import (
    AwareDatetime,
    BaseModel,
    ConfigDict,
    Field,
    StringConstraints,
    model_validator,
)

MAX_SEATS = 2_147_483_647
SeatQuantity = Annotated[int, Field(strict=True, ge=1, le=MAX_SEATS)]
Price = Annotated[Decimal, Field(ge=0, max_digits=12, decimal_places=2)]
Code = Annotated[
    str,
    StringConstraints(
        strip_whitespace=True,
        to_upper=True,
        pattern=r"^[a-zA-Z0-9][a-zA-Z0-9_-]{0,31}$",
    ),
]
Label = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)
]
Category = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)
]
Description = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=4000)
]
SearchTerm = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=160)
]


class EventFields(BaseModel):
    model_config = ConfigDict(extra="forbid")

    code: Code
    title: Label
    description: Description
    venue: Label
    category: Category
    starts_at: AwareDatetime
    price: Price


class EventCreate(EventFields):
    total_capacity: SeatQuantity


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    code: str
    title: str
    description: str
    venue: str
    category: str
    starts_at: datetime
    price: Decimal
    total_capacity: int
    available_seats: int
    created_at: datetime


class AddSeats(BaseModel):
    model_config = ConfigDict(extra="forbid")

    quantity: SeatQuantity


class Page(BaseModel):
    model_config = ConfigDict(extra="forbid")

    limit: Annotated[int, Field(ge=1, le=100)] = 20
    offset: Annotated[int, Field(ge=0, le=MAX_SEATS)] = 0


class EventSearch(Page):
    q: SearchTerm | None = None
    venue: SearchTerm | None = None
    category: SearchTerm | None = None
    date_from: AwareDatetime | None = None
    date_to: AwareDatetime | None = None
    min_price: Price | None = None
    max_price: Price | None = None

    @model_validator(mode="after")
    def validate_ranges(self) -> Self:
        if (
            self.date_from is not None
            and self.date_to is not None
            and self.date_from > self.date_to
        ):
            raise ValueError("date_from must be at or before date_to")
        if (
            self.min_price is not None
            and self.max_price is not None
            and self.min_price > self.max_price
        ):
            raise ValueError("min_price must be at or below max_price")
        return self
