from functools import cache
from secrets import token_urlsafe

from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError
from sqlalchemy.orm import Session

from app.auth.models import User
from app.auth.repository import find_by_email, insert_user

hasher = PasswordHasher()


@cache
def dummy_hash() -> str:
    return hasher.hash(token_urlsafe())


def create_user(
    session: Session, email: str, password: str, *, role: str
) -> User | None:
    password_hash = hasher.hash(password)
    with session.begin():
        return insert_user(session, email.lower(), password_hash, role)


def authenticate(session: Session, email: str, password: str) -> User | None:
    fallback_hash = dummy_hash()
    with session.begin():
        user = find_by_email(session, email.lower())
    try:
        hasher.verify(user.password_hash if user else fallback_hash, password)
    except (VerificationError, InvalidHashError):
        return None
    return user
