from datetime import UTC, datetime
from uuid import UUID

from psycopg.errors import UniqueViolation
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.errors import Conflict, ResourceNotFound
from app.events.models import Event
from app.events.repository import find_events, has_confirmed_bookings, lock_event
from app.events.schemas import MAX_SEATS, EventCreate, EventFields, EventSearch


def list_upcoming(session: Session, criteria: EventSearch) -> list[Event]:
    with session.begin():
        return find_events(session, criteria, now=datetime.now(UTC))


def require_future(starts_at: datetime) -> None:
    if starts_at <= datetime.now(UTC):
        raise Conflict("Event start must be in the future")


def require_locked_event(session: Session, event_id: UUID) -> Event:
    event = lock_event(session, event_id)
    if event is None:
        raise ResourceNotFound("Event not found")
    return event


def is_duplicate_code(error: IntegrityError) -> bool:
    return (
        isinstance(error.orig, UniqueViolation)
        and error.orig.diag.constraint_name == "events_code_key"
    )


def create_event(session: Session, data: EventCreate) -> Event:
    event = Event(**data.model_dump(), available_seats=data.total_capacity)
    try:
        with session.begin():
            require_future(data.starts_at)
            session.add(event)
    except IntegrityError as error:
        if not is_duplicate_code(error):
            raise
        raise Conflict("Event code already exists") from None
    return event


def update_event(session: Session, event_id: UUID, data: EventFields) -> Event:
    try:
        with session.begin():
            event = require_locked_event(session, event_id)
            require_future(event.starts_at)
            require_future(data.starts_at)
            for field, value in data.model_dump().items():
                setattr(event, field, value)
    except IntegrityError as error:
        if not is_duplicate_code(error):
            raise
        raise Conflict("Event code already exists") from None
    return event


def delete_event(session: Session, event_id: UUID) -> None:
    with session.begin():
        event = require_locked_event(session, event_id)
        if has_confirmed_bookings(session, event_id):
            raise Conflict("Event has confirmed bookings")
        event.deleted_at = datetime.now(UTC)


def add_seats(session: Session, event_id: UUID, quantity: int) -> Event:
    with session.begin():
        event = require_locked_event(session, event_id)
        require_future(event.starts_at)
        if event.total_capacity + quantity > MAX_SEATS:
            raise Conflict("Event capacity exceeds the supported limit")
        event.total_capacity += quantity
        event.available_seats += quantity
    return event


def event_details(session: Session, event_id: UUID) -> Event:
    with session.begin():
        event = session.get(Event, event_id)
        if event is None or event.deleted_at is not None:
            raise ResourceNotFound("Event not found")
        return event


def list_inventory(session: Session, criteria: EventSearch) -> list[Event]:
    with session.begin():
        return find_events(session, criteria, now=None)
