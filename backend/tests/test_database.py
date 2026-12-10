import asyncio
import os

import pytest
from httpx import ASGITransport, AsyncClient, Response
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import make_url

from app.main import app


def readiness() -> Response:
    async def request() -> Response:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://testserver"
        ) as client:
            return await client.get("/health/ready")

    return asyncio.run(request())


def test_readiness_reports_unavailable_database(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("DATABASE_URL", "postgresql+psycopg://127.0.0.1:1/vybe_dev")

    response = readiness()

    assert response.status_code == 503
    assert response.json() == {"status": "unavailable"}


@pytest.mark.integration
def test_database_has_initial_schema_and_is_ready(monkeypatch: pytest.MonkeyPatch) -> None:
    raw_url = os.getenv("TEST_DATABASE_URL")
    if not raw_url:
        pytest.skip("TEST_DATABASE_URL is required for PostgreSQL integration tests")
    url = make_url(raw_url)
    assert url.drivername == "postgresql+psycopg" and url.database == "vybe_test"
    engine = create_engine(url, hide_parameters=True)
    try:
        with engine.connect() as connection:
            assert connection.scalar(text("SELECT current_database()")) == "vybe_test"
            assert int(connection.scalar(text("SHOW server_version_num"))) // 10000 == 16
            assert {"users", "events", "bookings"} <= set(inspect(connection).get_table_names())
    finally:
        engine.dispose()

    monkeypatch.setenv("DATABASE_URL", raw_url)
    assert readiness().json() == {"status": "ok"}
