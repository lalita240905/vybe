from collections.abc import Callable
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from queue import Empty, Queue
from time import monotonic, sleep
from uuid import UUID

import pytest
from conftest import ApiClient
from httpx import Response
from sqlalchemy import Engine, event, select, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.auth.models import User
from app.auth.tokens import issue_token
from app.bookings.models import Booking
from app.events.models import Event

pytestmark = pytest.mark.integration


@dataclass
class Scene:
    event_id: UUID
    owner: dict[str, str]
    other: dict[str, str]

    @property
    def book_path(self) -> str:
        return f"/api/events/{self.event_id}/book"


@pytest.fixture
def scene(session: Session, monkeypatch: pytest.MonkeyPatch) -> Scene:
    monkeypatch.setenv(
        "JWT_SECRET", "test-only-signing-key-which-is-not-a-deployed-secret"
    )
    with session.begin():
        users = [
            User(email=f"{name}@example.com", role="user", password_hash="unused")
            for name in ("owner", "other")
        ]
        show = Event(
            code="BOOK-01",
            title="Show",
            description="Live show",
            venue="Hall",
            category="Music",
            starts_at=datetime.now(UTC) + timedelta(days=1),
            price=Decimal("15.50"),
            total_capacity=4,
            available_seats=4,
        )
        session.add_all([*users, show])
        session.flush()
        headers = [
            {"Authorization": f"Bearer {issue_token(user.id)}"} for user in users
        ]
        return Scene(show.id, *headers)


def book(client: ApiClient, scene: Scene, quantity: object = 1) -> Response:
    return client.request(
        "POST", scene.book_path, json={"quantity": quantity}, headers=scene.owner
    )


def inventory(engine: Engine, event_id: UUID) -> tuple[int, int, int]:
    with engine.connect() as connection:
        row = connection.execute(
            text(
                """
                SELECT available_seats, total_capacity,
                       (SELECT coalesce(sum(quantity), 0) FROM bookings
                        WHERE event_id = events.id AND cancelled_at IS NULL)
                FROM events WHERE id = :id
                """
            ),
            {"id": event_id},
        ).one()
        return row[0], row[1], row[2]


def test_booking_snapshots_price_and_cancellation_restores_seats(
    client: ApiClient, scene: Scene, database: Engine, session: Session
) -> None:
    created = book(client, scene, quantity=2)
    assert created.status_code == 201, created.text
    booking = created.json()
    assert booking["status"] == "confirmed"
    assert booking["quantity"] == 2
    assert Decimal(booking["unit_price"]) == Decimal("15.50")
    assert Decimal(booking["total_price"]) == Decimal("31.00")
    assert inventory(database, scene.event_id) == (2, 4, 2)

    with session.begin():
        session.get(Event, scene.event_id).price = Decimal("20.00")
    mine = client.request("GET", "/api/bookings/me", headers=scene.owner)
    assert mine.status_code == 200
    assert mine.json()[0]["unit_price"] == booking["unit_price"]
    assert client.request("GET", "/api/bookings/me", headers=scene.other).json() == []

    path = f"/api/bookings/{booking['id']}/cancel"
    assert client.request("POST", path, headers=scene.other).status_code == 404
    assert inventory(database, scene.event_id) == (2, 4, 2)
    cancelled = client.request("POST", path, headers=scene.owner)
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"
    assert cancelled.json()["cancelled_at"] is not None
    assert client.request("POST", path, headers=scene.owner).status_code == 409
    assert inventory(database, scene.event_id) == (4, 4, 0)


@pytest.mark.parametrize("quantity", [0, -1, True, 1.0, "1", 2_147_483_648])
def test_booking_rejects_non_positive_or_non_integer_quantities(
    client: ApiClient, scene: Scene, database: Engine, quantity: object
) -> None:
    response = book(client, scene, quantity)
    assert response.status_code == 422
    assert inventory(database, scene.event_id) == (4, 4, 0)


def test_booking_requires_authentication(client: ApiClient, scene: Scene) -> None:
    response = client.request("POST", scene.book_path, json={"quantity": 1})
    assert response.status_code == 401
    assert client.request("GET", "/api/bookings/me").status_code == 401


def test_booking_rejects_insufficient_inventory_and_ineligible_events(
    client: ApiClient, scene: Scene, database: Engine, session: Session
) -> None:
    assert book(client, scene, quantity=5).status_code == 409
    with session.begin():
        session.get(Event, scene.event_id).starts_at = datetime.now(UTC) - timedelta(
            minutes=1
        )
    assert book(client, scene).status_code == 409
    with session.begin():
        session.get(Event, scene.event_id).deleted_at = datetime.now(UTC)
    assert book(client, scene).status_code == 404
    assert inventory(database, scene.event_id) == (4, 4, 0)


def test_cancellation_rejected_after_event_starts(
    client: ApiClient, scene: Scene, database: Engine, session: Session
) -> None:
    created = book(client, scene)
    assert created.status_code == 201
    with session.begin():
        session.get(Event, scene.event_id).starts_at = datetime.now(UTC) - timedelta(
            minutes=1
        )
    response = client.request(
        "POST", f"/api/bookings/{created.json()['id']}/cancel", headers=scene.owner
    )
    assert response.status_code == 409
    assert inventory(database, scene.event_id) == (3, 4, 1)


@pytest.mark.parametrize("invalid_count", [-1, 5])
def test_postgres_rejects_out_of_bounds_inventory(
    scene: Scene, database: Engine, invalid_count: int
) -> None:
    with pytest.raises(IntegrityError) as error, database.begin() as connection:
        connection.execute(
            text("UPDATE events SET available_seats = :count WHERE id = :id"),
            {"count": invalid_count, "id": scene.event_id},
        )
    assert error.value.orig.diag.constraint_name == "ck_events_inventory"
    assert inventory(database, scene.event_id) == (4, 4, 0)


class InjectedFailure(RuntimeError):
    pass


def test_booking_rolls_back_both_writes_after_flush(
    client: ApiClient, scene: Scene, database: Engine
) -> None:
    def fail_after_flush(session: Session, _context: object) -> None:
        assert (
            session.scalar(
                select(Event.available_seats).where(Event.id == scene.event_id)
            )
            == 3
        )
        assert (
            session.scalar(
                select(Booking.quantity).where(Booking.event_id == scene.event_id)
            )
            == 1
        )
        raise InjectedFailure("after both writes")

    event.listen(Session, "after_flush_postexec", fail_after_flush)
    try:
        with pytest.raises(InjectedFailure, match="after both writes"):
            book(client, scene)
    finally:
        event.remove(Session, "after_flush_postexec", fail_after_flush)

    assert inventory(database, scene.event_id) == (4, 4, 0)
    with database.connect() as connection:
        assert (
            connection.scalar(
                select(Booking.id).where(Booking.event_id == scene.event_id)
            )
            is None
        )


def run_contended_requests(
    engine: Engine, event_id: UUID, *actions: Callable[[], Response]
) -> tuple[list[int], int]:
    pids: Queue[int] = Queue()

    def record_backend(
        connection, _cursor, statement, _parameters, _context, _many
    ) -> None:
        if "FROM events" in statement and "FOR UPDATE" in statement:
            pids.put(connection.connection.driver_connection.info.backend_pid)

    observed = 0
    with ThreadPoolExecutor(max_workers=2) as workers:
        with engine.begin() as blocker:
            blocker.execute(
                select(Event.id).where(Event.id == event_id).with_for_update()
            )
            event.listen(engine, "before_cursor_execute", record_backend)
            try:
                requests = [workers.submit(action) for action in actions]
                worker_pids: set[int] = set()
                deadline = monotonic() + 5
                with engine.connect().execution_options(
                    isolation_level="AUTOCOMMIT"
                ) as monitor:
                    while monotonic() < deadline and not all(
                        task.done() for task in requests
                    ):
                        try:
                            worker_pids.add(pids.get_nowait())
                        except Empty:
                            pass
                        if len(worker_pids) == 2:
                            observed = monitor.scalar(
                                text(
                                    "SELECT count(*) FROM pg_stat_activity "
                                    "WHERE pid IN (:first, :second) AND wait_event_type = 'Lock'"
                                ),
                                dict(
                                    zip(("first", "second"), worker_pids, strict=True)
                                ),
                            )
                            if observed == 2:
                                break
                        sleep(0.01)
            finally:
                event.remove(engine, "before_cursor_execute", record_backend)
        statuses = sorted(task.result(timeout=10).status_code for task in requests)
    return statuses, observed


def test_concurrent_booking_serializes_inventory(
    client: ApiClient, scene: Scene, database: Engine
) -> None:
    statuses, observed = run_contended_requests(
        database, scene.event_id, *([lambda: book(client, scene, quantity=3)] * 2)
    )
    assert statuses == [201, 409]
    assert observed == 2
    assert inventory(database, scene.event_id) == (1, 4, 3)


def test_concurrent_cancellation_restores_seats_exactly_once(
    client: ApiClient, scene: Scene, database: Engine
) -> None:
    created = book(client, scene, quantity=3)
    assert created.status_code == 201
    path = f"/api/bookings/{created.json()['id']}/cancel"
    statuses, observed = run_contended_requests(
        database,
        scene.event_id,
        *([lambda: client.request("POST", path, headers=scene.owner)] * 2),
    )
    assert statuses == [200, 409]
    assert observed == 2
    assert inventory(database, scene.event_id) == (4, 4, 0)


def test_cancellation_rolls_back_inventory_and_status(
    client: ApiClient, scene: Scene, database: Engine
) -> None:
    created = book(client, scene, quantity=2)
    assert created.status_code == 201
    booking_id = UUID(created.json()["id"])

    def fail_after_flush(session: Session, _context: object) -> None:
        assert (
            session.scalar(
                select(Event.available_seats).where(Event.id == scene.event_id)
            )
            == 4
        )
        assert (
            session.scalar(select(Booking.cancelled_at).where(Booking.id == booking_id))
            is not None
        )
        raise InjectedFailure("after cancellation writes")

    event.listen(Session, "after_flush_postexec", fail_after_flush)
    try:
        with pytest.raises(InjectedFailure, match="after cancellation writes"):
            client.request(
                "POST", f"/api/bookings/{booking_id}/cancel", headers=scene.owner
            )
    finally:
        event.remove(Session, "after_flush_postexec", fail_after_flush)

    assert inventory(database, scene.event_id) == (2, 4, 2)


@pytest.mark.parametrize("operation", ["add-seats", "delete"])
def test_booking_contends_with_admin_inventory_change(
    client: ApiClient, scene: Scene, database: Engine, session: Session, operation: str
) -> None:
    with session.begin():
        admin = User(email="admin@example.com", role="admin", password_hash="unused")
        session.add(admin)
        session.flush()
        headers = {"Authorization": f"Bearer {issue_token(admin.id)}"}

    path = f"/api/events/{scene.event_id}"

    def change_inventory() -> Response:
        if operation == "add-seats":
            return client.request(
                "POST", f"{path}/add-seats", headers=headers, json={"quantity": 2}
            )
        return client.request("DELETE", path, headers=headers)

    statuses, observed = run_contended_requests(
        database,
        scene.event_id,
        lambda: book(client, scene, quantity=3),
        change_inventory,
    )
    assert observed == 2
    available, capacity, confirmed = inventory(database, scene.event_id)
    assert available + confirmed == capacity
    if operation == "add-seats":
        assert statuses == [200, 201]
        assert (available, capacity, confirmed) == (3, 6, 3)
    elif statuses == [201, 409]:
        assert (available, capacity, confirmed) == (1, 4, 3)
        assert client.request("GET", path).status_code == 200
    else:
        assert statuses == [204, 404]
        assert (available, capacity, confirmed) == (4, 4, 0)
        assert client.request("GET", path).status_code == 404
