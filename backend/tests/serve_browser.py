"""Launch a browser-test API only after taking the PostgreSQL test suite lock."""

import os
import secrets
from datetime import UTC, datetime, timedelta
from decimal import Decimal
from pathlib import Path

import uvicorn
from alembic import command
from alembic.config import Config
from conftest import clear_test_rows, test_target, verify_target
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.auth.models import User
from app.auth.service import hasher
from app.config import Settings
from app.database import database_engine
from app.events.models import Event


def main() -> None:
    configured = Settings().test_database_url
    if configured is None:
        raise RuntimeError("Set TEST_DATABASE_URL to run the browser suite.")
    engine = database_engine(test_target(configured.get_secret_value()))
    with engine.connect() as lease:
        with lease.begin():
            verify_target(lease)
            if not lease.scalar(text("SELECT pg_try_advisory_lock(763942105)")):
                raise RuntimeError("Another test suite is using vybe_test.")
            config = Config(str(Path(__file__).resolve().parents[1] / "alembic.ini"))
            config.attributes["connection"] = lease
            command.upgrade(config, "head")

        os.environ["DATABASE_URL"] = engine.url.render_as_string(hide_password=False)
        os.environ["JWT_SECRET"] = secrets.token_urlsafe(48)
        clear_test_rows(engine)
        try:
            with Session(engine) as session, session.begin():
                session.add(
                    User(
                        email="browser-admin@example.com",
                        role="admin",
                        password_hash=hasher.hash("browser-test-password"),
                    )
                )
                session.add(
                    Event(
                        code="BROWSER-MUSIC",
                        title="Browser Jazz Night",
                        description="A live browser verification fixture.",
                        category="Music",
                        venue="Test Hall",
                        starts_at=(datetime.now(UTC) + timedelta(days=30)).replace(
                            second=37, microsecond=123456
                        ),
                        price=Decimal("12.35"),
                        total_capacity=4,
                        available_seats=4,
                    )
                )
            uvicorn.run("app.main:app", host="127.0.0.1", port=8011)
        finally:
            clear_test_rows(engine)


if __name__ == "__main__":
    main()
