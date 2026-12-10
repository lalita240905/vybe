from alembic import context
from sqlalchemy.engine import Connection

from app.auth.models import User
from app.bookings.models import Booking
from app.database import Base, application_engine
from app.events.models import Event

# Import the mapped types so their tables are registered before autogeneration.
MODELS = (User, Event, Booking)
target_metadata = Base.metadata


def migrate(connection: Connection) -> None:
    context.configure(connection=connection, target_metadata=target_metadata)
    with context.begin_transaction():
        context.run_migrations()


def run_migrations() -> None:
    provided_connection = context.config.attributes.get("connection")
    if provided_connection is not None:
        migrate(provided_connection)
        return

    engine = application_engine()
    if context.is_offline_mode():
        context.configure(
            dialect_name=engine.dialect.name,
            target_metadata=target_metadata,
            literal_binds=True,
        )
        with context.begin_transaction():
            context.run_migrations()
        return

    with engine.connect() as connection:
        migrate(connection)


run_migrations()
