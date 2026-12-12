from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy.orm import Session

from app.bookings.models import Booking
from app.bookings.repository import (
    find_user_bookings,
    lock_owned_booking,
    owned_event_id,
)
from app.errors import Conflict, ResourceNotFound
from app.events.service import require_future, require_locked_event


def book_event(
    session: Session, event_id: UUID, user_id: UUID, quantity: int
) -> Booking:
    with session.begin():
        event = require_locked_event(session, event_id)
        require_future(event.starts_at)
        if event.available_seats < quantity:
            raise Conflict("Insufficient available seats")
        event.available_seats -= quantity
        booking = Booking(
            event_id=event.id,
            user_id=user_id,
            quantity=quantity,
            unit_price=event.price,
        )
        session.add(booking)
    return booking


def list_bookings(
    session: Session, user_id: UUID, *, limit: int, offset: int
) -> list[tuple[Booking, str, datetime]]:
    with session.begin():
        return find_user_bookings(session, user_id, limit=limit, offset=offset)


def cancel_booking(session: Session, booking_id: UUID, user_id: UUID) -> Booking:
    with session.begin():
        # Resolve the event without locking the booking. All inventory writers lock the event first.
        event_id = owned_event_id(session, booking_id, user_id)
        if event_id is None:
            raise ResourceNotFound("Booking not found")
        event = require_locked_event(session, event_id)
        booking = lock_owned_booking(session, booking_id, user_id)
        if booking is None:
            raise ResourceNotFound("Booking not found")
        if booking.cancelled_at is not None:
            raise Conflict("Booking already cancelled")
        now = datetime.now(UTC)
        if event.starts_at <= now:
            raise Conflict("Cancellation is closed after the event starts")
        booking.cancelled_at = now
        event.available_seats += booking.quantity
    return booking
