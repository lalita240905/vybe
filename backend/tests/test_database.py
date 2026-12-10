import asyncio

import pytest
from conftest import test_target as validate_test_target
from httpx import ASGITransport, AsyncClient, Response
from sqlalchemy import Engine, inspect

from app.main import app


def readiness() -> Response:
    async def request() -> Response:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://testserver"
        ) as client:
            return await client.get("/health/ready")

    return asyncio.run(request())


def test_readiness_reports_unavailable_database(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://127.0.0.1:1/vybe_dev")

    response = readiness()

    assert response.status_code == 503
    assert response.json() == {"status": "unavailable"}


@pytest.mark.parametrize(
    "url",
    [
        "",
        "postgresql+psycopg://localhost/vybe_dev",
        "postgresql+psycopg://localhost/vybe_test?dbname=vybe_dev",
        "sqlite:///vybe_test",
    ],
)
def test_destructive_fixture_rejects_unsafe_database_targets(url: str) -> None:
    with pytest.raises(ValueError):
        validate_test_target(url)


@pytest.mark.integration
def test_database_has_initial_schema_and_is_ready(database: Engine) -> None:
    schema = inspect(database)
    assert {"users", "events", "bookings"} <= set(schema.get_table_names())
    assert {fk["referred_table"] for fk in schema.get_foreign_keys("bookings")} == {
        "events",
        "users",
    }
    assert any(
        constraint["name"] == "ck_events_inventory"
        for constraint in schema.get_check_constraints("events")
    )

    response = readiness()

    assert response.status_code == 200
    assert response.json() == {"status": "ok"}
