from datetime import UTC, datetime, timedelta
from uuid import uuid4

import jwt
import pytest
from sqlalchemy import text
from sqlalchemy.orm import Session

from conftest import ApiClient

pytestmark = pytest.mark.integration
EMAIL = "member@example.com"
PASSWORD = "a test-only password"


@pytest.fixture(autouse=True)
def signing_key(monkeypatch: pytest.MonkeyPatch) -> str:
    key = "test-only-signing-key-which-is-not-a-deployed-secret"
    monkeypatch.setenv("JWT_SECRET", key)
    return key


def test_public_registration_hashes_password_and_rejects_duplicates(
    client: ApiClient, session: Session
) -> None:
    data = {"email": EMAIL.upper(), "password": PASSWORD}
    response = client.request("POST", "/api/auth/register", json=data)
    assert response.status_code == 201, response.text
    assert response.json()["email"] == EMAIL
    assert response.json()["role"] == "user"
    assert "password_hash" not in response.json()
    stored = session.scalar(text("SELECT password_hash FROM users"))
    assert stored.startswith("$argon2id$")
    assert PASSWORD not in stored
    duplicate = client.request(
        "POST", "/api/auth/register", json={**data, "email": EMAIL}
    )
    assert duplicate.status_code == 409


def test_public_registration_cannot_assign_admin_role(client: ApiClient) -> None:
    response = client.request(
        "POST",
        "/api/auth/register",
        json={"email": EMAIL, "password": PASSWORD, "role": "admin"},
    )
    assert response.status_code == 422


def test_login_and_protected_identity(client: ApiClient) -> None:
    credentials = {"email": EMAIL, "password": PASSWORD}
    assert (
        client.request("POST", "/api/auth/register", json=credentials).status_code
        == 201
    )
    login = client.request("POST", "/api/auth/login", json=credentials)
    assert login.status_code == 200
    token = login.json()["access_token"]
    assert login.json()["token_type"] == "bearer"
    me = client.request(
        "GET", "/api/auth/me", headers={"Authorization": f"Bearer {token}"}
    )
    assert me.status_code == 200
    assert me.json()["email"] == EMAIL


@pytest.mark.parametrize("email", [EMAIL, "missing@example.com"])
def test_invalid_credentials_are_rejected(client: ApiClient, email: str) -> None:
    assert (
        client.request(
            "POST", "/api/auth/register", json={"email": EMAIL, "password": PASSWORD}
        ).status_code
        == 201
    )
    response = client.request(
        "POST", "/api/auth/login", json={"email": email, "password": "incorrect"}
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid credentials"


@pytest.mark.parametrize("kind", ["missing", "malformed", "expired", "wrong_signature"])
def test_protected_identity_rejects_invalid_tokens(
    client: ApiClient, signing_key: str, kind: str
) -> None:
    headers = {}
    if kind == "malformed":
        headers["Authorization"] = "Bearer garbage"
    if kind in {"expired", "wrong_signature"}:
        now = datetime.now(UTC)
        key = (
            signing_key
            if kind == "expired"
            else "an unrelated key not used by this service"
        )
        token = jwt.encode(
            {
                "sub": str(uuid4()),
                "iat": now - timedelta(minutes=10),
                "exp": now + timedelta(minutes=-1 if kind == "expired" else 1),
                "iss": "vybe",
                "aud": "vybe-api",
            },
            key,
            algorithm="HS256",
        )
        headers["Authorization"] = f"Bearer {token}"
    response = client.request("GET", "/api/auth/me", headers=headers)
    assert response.status_code == 401
    assert response.headers["www-authenticate"] == "Bearer"
