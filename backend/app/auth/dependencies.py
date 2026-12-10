from typing import Annotated

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jwt import InvalidTokenError
from sqlalchemy.orm import Session

from app.auth.models import User
from app.auth.tokens import SigningKeyUnavailable, read_subject
from app.database import application_engine

bearer = HTTPBearer(auto_error=False)


def unauthorized(detail: str = "Authentication required") -> HTTPException:
    return HTTPException(401, detail, headers={"WWW-Authenticate": "Bearer"})


def current_user(
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)],
) -> User:
    if credentials is None:
        raise unauthorized()
    try:
        user_id = read_subject(credentials.credentials)
    except SigningKeyUnavailable:
        raise HTTPException(503, "Authentication unavailable") from None
    except (InvalidTokenError, ValueError):
        raise unauthorized() from None
    # Use a separate read session so mutations can open their own transaction.
    with Session(application_engine()) as session:
        user = session.get(User, user_id)
        if user is None:
            raise unauthorized()
        return user


CurrentUser = Annotated[User, Depends(current_user)]


def require_admin(user: CurrentUser) -> User:
    if user.role != "admin":
        raise HTTPException(403, "Administrator access required")
    return user


AdminUser = Annotated[User, Depends(require_admin)]
