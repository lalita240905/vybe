from datetime import UTC, datetime, timedelta
from decimal import Decimal

import pytest
from conftest import ApiClient
from sqlalchemy.orm import Session

from app.auth.models import User
from app.auth.tokens import issue_token
from app.bookings.models import Booking
from app.events.models import Event

pytestmark = pytest.mark.integration


def test_event_details_allow_direct_navigation_and_admin_inventory_includes_past(
    client: ApiClient, session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv(
        "JWT_SECRET", "test-signing-key-only-used-for-frontend-contract-tests"
    )
    with session.begin():
        admin = User(
            email="inventory@example.com", role="admin", password_hash="unused"
        )
        event = Event(
            code="PAST",
            title="Past show",
            description="A show",
            venue="Hall",
            category="Music",
            starts_at=datetime.now(UTC) - timedelta(days=1),
            price=Decimal("12.00"),
            total_capacity=2,
            available_seats=2,
        )
        session.add_all([admin, event])
    details = client.request("GET", f"/api/events/{event.id}")
    assert details.status_code == 200
    assert details.json()["title"] == "Past show"
    assert client.request("GET", "/api/events/admin").status_code == 401
    headers = {"Authorization": f"Bearer {issue_token(admin.id)}"}
    inventory = client.request("GET", "/api/events/admin", headers=headers)
    assert inventory.status_code == 200
    assert [item["code"] for item in inventory.json()] == ["PAST"]


def test_owned_booking_history_keeps_event_information_after_soft_deletion(
    client: ApiClient, session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv(
        "JWT_SECRET", "test-signing-key-only-used-for-frontend-contract-tests"
    )
    now = datetime.now(UTC)
    with session.begin():
        user = User(email="history@example.com", role="user", password_hash="unused")
        event = Event(
            code="DELETED",
            title="Archived show",
            description="A show",
            venue="Hall",
            category="Music",
            starts_at=now + timedelta(days=1),
            deleted_at=now,
            price=Decimal("12.00"),
            total_capacity=2,
            available_seats=2,
        )
        session.add_all([user, event])
        session.flush()
        session.add(
            Booking(
                event_id=event.id,
                user_id=user.id,
                quantity=1,
                unit_price=event.price,
                cancelled_at=now,
            )
        )
    response = client.request(
        "GET",
        "/api/bookings/me",
        headers={"Authorization": f"Bearer {issue_token(user.id)}"},
    )
    assert response.status_code == 200
    assert response.json()[0]["event_title"] == "Archived show"
    assert response.json()[0]["event_starts_at"]
    assert client.request("GET", f"/api/events/{event.id}").status_code == 404
