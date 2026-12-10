from collections.abc import Iterator
from functools import lru_cache

from sqlalchemy import create_engine
from sqlalchemy.engine import URL, Engine, make_url
from sqlalchemy.exc import ArgumentError
from sqlalchemy.orm import DeclarativeBase, Session

from app.config import Settings


class Base(DeclarativeBase):
    pass


def postgres_url(value: str) -> URL:
    try:
        url = make_url(value)
    except ArgumentError:
        raise ValueError("Expected a PostgreSQL URL using psycopg.") from None
    if url.drivername != "postgresql+psycopg" or not url.database:
        raise ValueError("Expected a PostgreSQL URL using psycopg and a database name.")
    return url


@lru_cache
def database_engine(url: URL) -> Engine:
    return create_engine(
        url,
        pool_pre_ping=True,
        hide_parameters=True,
        connect_args={"connect_timeout": 2, "options": "-c timezone=UTC"},
    )


def application_engine() -> Engine:
    url = Settings().database_url
    if url is None:
        raise ValueError("DATABASE_URL is required.")
    return database_engine(postgres_url(url.get_secret_value()))


def get_session() -> Iterator[Session]:
    with Session(application_engine(), expire_on_commit=False) as session:
        yield session
