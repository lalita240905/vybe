from datetime import datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.bookings.models import Booking
from app.events.models import Event


def owned_event_id(session: Session, booking_id: UUID, user_id: UUID) -> UUID | None:
    return session.scalar(
        select(Booking.event_id).where(
            Booking.id == booking_id, Booking.user_id == user_id
        )
    )


def lock_owned_booking(
    session: Session, booking_id: UUID, user_id: UUID
) -> Booking | None:
    return session.scalar(
        select(Booking)
        .where(Booking.id == booking_id, Booking.user_id == user_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def find_user_bookings(
    session: Session, user_id: UUID, *, limit: int, offset: int
) -> list[tuple[Booking, str, datetime]]:
    return list(
        session.execute(
            select(Booking, Event.title, Event.starts_at)
            .join(Event, Event.id == Booking.event_id)
            .where(Booking.user_id == user_id)
            .order_by(Booking.created_at.desc(), Booking.id.desc())
            .limit(limit)
            .offset(offset)
        ).tuples()
    )
