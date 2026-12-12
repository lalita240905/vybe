from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, Response

from app.auth.dependencies import AdminUser
from app.dependencies import DatabaseSession
from app.events import service
from app.events.schemas import (
    AddSeats,
    EventCreate,
    EventFields,
    EventResponse,
    EventSearch,
    Page,
)

router = APIRouter(prefix="/api/events", tags=["events"])


@router.post("", status_code=201)
def create_event(
    data: EventCreate, session: DatabaseSession, _admin: AdminUser
) -> EventResponse:
    return EventResponse.model_validate(service.create_event(session, data))


@router.get("")
def list_events(
    page: Annotated[Page, Query()], session: DatabaseSession
) -> list[EventResponse]:
    criteria = EventSearch(**page.model_dump())
    return [
        EventResponse.model_validate(event)
        for event in service.list_upcoming(session, criteria)
    ]


@router.get("/search")
def search_events(
    criteria: Annotated[EventSearch, Query()], session: DatabaseSession
) -> list[EventResponse]:
    return [
        EventResponse.model_validate(event)
        for event in service.list_upcoming(session, criteria)
    ]


@router.get("/admin")
def admin_inventory(
    criteria: Annotated[EventSearch, Query()],
    session: DatabaseSession,
    _admin: AdminUser,
) -> list[EventResponse]:
    return [
        EventResponse.model_validate(event)
        for event in service.list_inventory(session, criteria)
    ]


@router.get("/{event_id}")
def event_details(event_id: UUID, session: DatabaseSession) -> EventResponse:
    return EventResponse.model_validate(service.event_details(session, event_id))


@router.put("/{event_id}")
def update_event(
    event_id: UUID, data: EventFields, session: DatabaseSession, _admin: AdminUser
) -> EventResponse:
    return EventResponse.model_validate(service.update_event(session, event_id, data))


@router.delete("/{event_id}", status_code=204)
def remove_event(
    event_id: UUID, session: DatabaseSession, _admin: AdminUser
) -> Response:
    service.delete_event(session, event_id)
    return Response(status_code=204)


@router.post("/{event_id}/add-seats")
def add_seats(
    event_id: UUID, data: AddSeats, session: DatabaseSession, _admin: AdminUser
) -> EventResponse:
    return EventResponse.model_validate(
        service.add_seats(session, event_id, data.quantity)
    )
