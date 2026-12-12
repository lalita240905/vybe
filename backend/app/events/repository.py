from datetime import datetime
from uuid import UUID

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.bookings.models import Booking
from app.events.models import Event
from app.events.schemas import EventSearch


def lock_event(session: Session, event_id: UUID) -> Event | None:
    return session.scalar(
        select(Event)
        .where(Event.id == event_id, Event.deleted_at.is_(None))
        .with_for_update()
        .execution_options(populate_existing=True)
    )


def has_confirmed_bookings(session: Session, event_id: UUID) -> bool:
    return bool(
        session.scalar(
            select(
                select(Booking.id)
                .where(Booking.event_id == event_id, Booking.cancelled_at.is_(None))
                .exists()
            )
        )
    )


def find_events(
    session: Session, criteria: EventSearch, *, now: datetime | None
) -> list[Event]:
    query = select(Event).where(Event.deleted_at.is_(None))
    if now is not None:
        query = query.where(Event.starts_at > now)
    if criteria.q is not None:
        query = query.where(
            or_(
                Event.title.icontains(criteria.q, autoescape=True),
                Event.description.icontains(criteria.q, autoescape=True),
                Event.code.icontains(criteria.q, autoescape=True),
            )
        )
    if criteria.venue is not None:
        query = query.where(Event.venue.icontains(criteria.venue, autoescape=True))
    if criteria.category is not None:
        query = query.where(
            Event.category.icontains(criteria.category, autoescape=True)
        )
    if criteria.date_from is not None:
        query = query.where(Event.starts_at >= criteria.date_from)
    if criteria.date_to is not None:
        query = query.where(Event.starts_at <= criteria.date_to)
    if criteria.min_price is not None:
        query = query.where(Event.price >= criteria.min_price)
    if criteria.max_price is not None:
        query = query.where(Event.price <= criteria.max_price)
    return list(
        session.scalars(
            query.order_by(Event.starts_at, Event.id)
            .limit(criteria.limit)
            .offset(criteria.offset)
        )
    )
