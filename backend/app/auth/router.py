from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth.dependencies import CurrentUser, unauthorized
from app.auth.schemas import AccessToken, Login, Registration, UserResponse
from app.auth.service import authenticate, create_user
from app.auth.tokens import SigningKeyUnavailable, issue_token
from app.database import get_session

router = APIRouter(prefix="/api/auth", tags=["authentication"])
DatabaseSession = Annotated[Session, Depends(get_session)]


@router.post("/register", response_model=UserResponse, status_code=201)
def register(data: Registration, session: DatabaseSession) -> UserResponse:
    user = create_user(
        session, data.email, data.password.get_secret_value(), role="user"
    )
    if user is None:
        raise HTTPException(409, "Email already registered")
    return UserResponse.model_validate(user)


@router.post("/login")
def login(data: Login, session: DatabaseSession) -> AccessToken:
    user = authenticate(session, data.email, data.password.get_secret_value())
    if user is None:
        raise unauthorized("Invalid credentials")
    try:
        return AccessToken(access_token=issue_token(user.id))
    except SigningKeyUnavailable:
        raise HTTPException(503, "Authentication unavailable") from None


@router.get("/me")
def me(user: CurrentUser) -> UserResponse:
    return UserResponse.model_validate(user)
