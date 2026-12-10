import argparse
from getpass import GetPassWarning, getpass
from warnings import catch_warnings, simplefilter

from pydantic import ValidationError
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.auth.schemas import Registration
from app.auth.service import create_user
from app.database import application_engine


def main() -> int:
    parser = argparse.ArgumentParser(description="Provision a new VYBE administrator.")
    parser.add_argument("email")
    args = parser.parse_args()
    try:
        with catch_warnings():
            # Fail closed when the terminal cannot hide input.
            simplefilter("error", GetPassWarning)
            password = getpass("Admin password: ")
            confirmation = getpass("Confirm admin password: ")
    except (GetPassWarning, EOFError):
        parser.error("A terminal with hidden password input is required.")

    if password != confirmation:
        parser.error("Passwords do not match.")
    try:
        data = Registration(email=args.email, password=password)
    except ValidationError:
        parser.error("Use a valid email and a password between 12 and 128 characters.")

    try:
        with Session(application_engine(), expire_on_commit=False) as session:
            user = create_user(
                session, data.email, data.password.get_secret_value(), role="admin"
            )
    except (SQLAlchemyError, ValueError):
        parser.error("Could not connect to the configured database.")
    if user is None:
        parser.error(
            "Email already registered. Existing accounts cannot be promoted by this command."
        )
    print("Administrator created.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
