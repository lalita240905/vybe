import asyncio
from collections.abc import Iterator
from pathlib import Path
from typing import Any

import pytest
from alembic import command
from alembic.config import Config
from httpx import ASGITransport, AsyncClient, Response
from sqlalchemy import text
from sqlalchemy.engine import URL, Connection, Engine
from sqlalchemy.orm import Session

from app.config import Settings
from app.database import database_engine, postgres_url
from app.main import app


def test_target(raw_url: str) -> URL:
    url = postgres_url(raw_url)
    if url.database != "vybe_test" or url.query:
        raise ValueError("Integration tests require a direct connection to vybe_test.")
    return url


def verify_target(connection: Connection) -> None:
    if connection.scalar(text("SELECT current_database()")) != "vybe_test":
        raise RuntimeError("Refusing to modify a database other than vybe_test.")
    if int(connection.scalar(text("SHOW server_version_num"))) // 10000 != 16:
        raise RuntimeError("Integration tests require PostgreSQL 16.")


@pytest.fixture(scope="session")
def test_engine() -> Iterator[Engine]:
    configured_url = Settings().test_database_url
    if configured_url is None:
        pytest.skip("Set TEST_DATABASE_URL to run PostgreSQL integration tests.")
    engine = database_engine(test_target(configured_url.get_secret_value()))
    config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
    # Serialize test suites that target the same dedicated database.
    with engine.connect() as connection:
        with connection.begin():
            verify_target(connection)
            connection.execute(text("SELECT pg_advisory_lock(763942105)"))
        try:
            with connection.begin():
                config.attributes["connection"] = connection
                command.upgrade(config, "head")
            yield engine
        finally:
            connection.execute(text("SELECT pg_advisory_unlock(763942105)"))


def clear_test_rows(engine: Engine) -> None:
    with engine.begin() as connection:
        verify_target(connection)
        connection.execute(
            text("TRUNCATE public.bookings, public.events, public.users")
        )


@pytest.fixture
def database(test_engine: Engine, monkeypatch: pytest.MonkeyPatch) -> Iterator[Engine]:
    monkeypatch.setenv(
        "DATABASE_URL", test_engine.url.render_as_string(hide_password=False)
    )
    clear_test_rows(test_engine)
    yield test_engine
    clear_test_rows(test_engine)


@pytest.fixture
def session(database: Engine) -> Iterator[Session]:
    with Session(database, expire_on_commit=False) as current_session:
        yield current_session


class ApiClient:
    def request(self, method: str, path: str, **kwargs: Any) -> Response:
        async def send() -> Response:
            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://testserver"
            ) as client:
                return await client.request(method, path, **kwargs)

        return asyncio.run(send())


@pytest.fixture
def client(database: Engine) -> ApiClient:
    return ApiClient()
