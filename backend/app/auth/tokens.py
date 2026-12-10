from datetime import UTC, datetime, timedelta
from uuid import UUID

import jwt

from app.config import Settings

ISSUER = "vybe"
AUDIENCE = "vybe-api"
ALGORITHM = "HS256"
TOKEN_LIFETIME = timedelta(minutes=30)


class SigningKeyUnavailable(ValueError):
    pass


def signing_key() -> str:
    secret = Settings().jwt_secret
    if secret is None or len(secret.get_secret_value().encode("utf-8")) < 32:
        raise SigningKeyUnavailable("Configure a JWT signing key of at least 32 bytes.")
    return secret.get_secret_value()


def issue_token(user_id: UUID) -> str:
    now = datetime.now(UTC)
    return jwt.encode(
        {
            "sub": str(user_id),
            "iat": now,
            "exp": now + TOKEN_LIFETIME,
            "iss": ISSUER,
            "aud": AUDIENCE,
        },
        signing_key(),
        algorithm=ALGORITHM,
    )


def read_subject(token: str) -> UUID:
    claims = jwt.decode(
        token,
        signing_key(),
        algorithms=[ALGORITHM],
        issuer=ISSUER,
        audience=AUDIENCE,
        options={"require": ["sub", "iat", "exp", "iss", "aud"]},
    )
    return UUID(claims["sub"])
