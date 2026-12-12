from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query

from app.auth.dependencies import CurrentUser
from app.bookings import service
from app.bookings.schemas import BookingCreate, BookingHistory, BookingResponse
from app.dependencies import DatabaseSession
from app.events.schemas import Page

router = APIRouter(prefix="/api", tags=["bookings"])


@router.post("/events/{event_id}/book", status_code=201)
def book_event(
    event_id: UUID, data: BookingCreate, session: DatabaseSession, user: CurrentUser
) -> BookingResponse:
    booking = service.book_event(session, event_id, user.id, data.quantity)
    return BookingResponse.model_validate(booking)


@router.get("/bookings/me")
def my_bookings(
    page: Annotated[Page, Query()], session: DatabaseSession, user: CurrentUser
) -> list[BookingHistory]:
    rows = service.list_bookings(session, user.id, limit=page.limit, offset=page.offset)
    return [
        BookingHistory(
            **BookingResponse.model_validate(booking).model_dump(),
            event_title=title,
            event_starts_at=starts_at,
        )
        for booking, title, starts_at in rows
    ]


@router.post("/bookings/{booking_id}/cancel")
def cancel_booking(
    booking_id: UUID, session: DatabaseSession, user: CurrentUser
) -> BookingResponse:
    booking = service.cancel_booking(session, booking_id, user.id)
    return BookingResponse.model_validate(booking)
