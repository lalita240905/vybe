from datetime import UTC, datetime, timedelta
from decimal import Decimal
from uuid import UUID

import pytest
from conftest import ApiClient
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth.models import User
from app.auth.tokens import issue_token
from app.bookings.models import Booking
from app.events.models import Event

pytestmark = pytest.mark.integration


@pytest.fixture
def actors(
    session: Session, monkeypatch: pytest.MonkeyPatch
) -> dict[str, dict[str, str]]:
    monkeypatch.setenv(
        "JWT_SECRET", "test-only-signing-key-which-is-not-a-deployed-secret"
    )
    headers = {}
    with session.begin():
        for role in ("admin", "user"):
            identity = User(
                email=f"{role}@example.com", role=role, password_hash="unused"
            )
            session.add(identity)
            session.flush()
            headers[role] = {"Authorization": f"Bearer {issue_token(identity.id)}"}
    return headers


def event_data(**changes: str | int) -> dict[str, str | int]:
    return {
        "code": "NIGHT-1",
        "title": "City Jazz",
        "description": "Live quartet",
        "venue": "Central Hall",
        "category": "Music",
        "starts_at": (datetime.now(UTC) + timedelta(days=7)).isoformat(),
        "price": "25.50",
        "total_capacity": 10,
        **changes,
    }


def test_admin_can_create_update_add_seats_and_soft_delete(
    client: ApiClient, actors: dict[str, dict[str, str]]
) -> None:
    admin = actors["admin"]
    data = event_data()
    created = client.request("POST", "/api/events", json=data, headers=admin)
    assert created.status_code == 201, created.text
    event = created.json()
    assert event["available_seats"] == event["total_capacity"] == 10
    path = f"/api/events/{event['id']}"

    fields = {name: value for name, value in data.items() if name != "total_capacity"}
    updated = client.request(
        "PUT", path, json={**fields, "price": "30.00"}, headers=admin
    )
    assert updated.status_code == 200
    assert updated.json()["available_seats"] == 10
    assert Decimal(updated.json()["price"]) == Decimal("30.00")

    increased = client.request(
        "POST", f"{path}/add-seats", json={"quantity": 3}, headers=admin
    )
    assert increased.status_code == 200
    assert (
        increased.json()["available_seats"] == increased.json()["total_capacity"] == 13
    )

    deletion = client.request("DELETE", path, headers=admin)
    assert deletion.status_code == 204
    assert client.request("GET", "/api/events").json() == []
    reused = client.request("POST", "/api/events", json=data, headers=admin)
    assert reused.status_code == 409


@pytest.mark.parametrize(
    ("method", "suffix"),
    [("POST", ""), ("PUT", "/{id}"), ("DELETE", "/{id}"), ("POST", "/{id}/add-seats")],
)
def test_event_mutations_require_admin(
    client: ApiClient, actors: dict[str, dict[str, str]], method: str, suffix: str
) -> None:
    path = "/api/events" + suffix.format(id="00000000-0000-0000-0000-000000000001")
    assert client.request(method, path, json={}).status_code == 401
    assert (
        client.request(method, path, json={}, headers=actors["user"]).status_code == 403
    )


def test_event_discovery_combines_filters_and_excludes_past(
    client: ApiClient, session: Session, actors: dict[str, dict[str, str]]
) -> None:
    admin = actors["admin"]
    now = datetime.now(UTC)
    with session.begin():
        session.add(
            Event(
                code="YESTERDAY",
                title="City Jazz",
                description="Live quartet",
                venue="Central Hall",
                category="Music",
                starts_at=now - timedelta(days=1),
                price=Decimal("25.50"),
                total_capacity=10,
                available_seats=10,
            )
        )
    for event in (event_data(), event_data(code="NIGHT-2", price="850.00")):
        assert (
            client.request("POST", "/api/events", json=event, headers=admin).status_code
            == 201
        )
    listed = client.request("GET", "/api/events")
    assert listed.status_code == 200
    assert {event["code"] for event in listed.json()} == {"NIGHT-1", "NIGHT-2"}

    response = client.request(
        "GET",
        "/api/events/search",
        params={
            "q": "jazz",
            "venue": "central",
            "category": "music",
            "date_from": (now + timedelta(days=6)).isoformat(),
            "date_to": (now + timedelta(days=8)).isoformat(),
            "min_price": "25.50",
            "max_price": "25.50",
        },
    )
    assert response.status_code == 200
    assert [event["code"] for event in response.json()] == ["NIGHT-1"]
    assert (
        client.request(
            "GET", "/api/events/search", params={"min_price": 20, "max_price": 10}
        ).status_code
        == 422
    )


def test_event_with_confirmed_booking_cannot_be_deleted(
    client: ApiClient, session: Session, actors: dict[str, dict[str, str]]
) -> None:
    response = client.request(
        "POST", "/api/events", json=event_data(), headers=actors["admin"]
    )
    assert response.status_code == 201
    event_id = UUID(response.json()["id"])
    with session.begin():
        event = session.get(Event, event_id)
        user_id = session.scalar(select(User.id).where(User.role == "user"))
        event.available_seats -= 1
        session.add(
            Booking(
                event_id=event_id, user_id=user_id, quantity=1, unit_price=event.price
            )
        )

    denied = client.request(
        "DELETE", f"/api/events/{event_id}", headers=actors["admin"]
    )
    assert denied.status_code == 409
    assert client.request("GET", "/api/events").json()[0]["available_seats"] == 9


def test_started_event_cannot_be_rescheduled(
    client: ApiClient, session: Session, actors: dict[str, dict[str, str]]
) -> None:
    data = event_data()
    response = client.request("POST", "/api/events", json=data, headers=actors["admin"])
    assert response.status_code == 201
    event_id = UUID(response.json()["id"])
    with session.begin():
        session.get(Event, event_id).starts_at = datetime.now(UTC) - timedelta(
            minutes=1
        )

    fields = {name: value for name, value in data.items() if name != "total_capacity"}
    updated = client.request(
        "PUT", f"/api/events/{event_id}", json=fields, headers=actors["admin"]
    )
    assert updated.status_code == 409
