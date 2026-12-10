# API

- `GET /health` returns HTTP 200 with `{"status":"ok"}` and reports process liveness.
- `GET /health/ready` checks the PostgreSQL connection and returns HTTP 200 with `{"status":"ok"}` or HTTP 503 with `{"status":"unavailable"}`.

## Authentication

- `POST /api/auth/register` accepts JSON `email` and `password` (12–128 characters). Returns 201 with `id`, normalized `email`, and `role`. Duplicate email returns 409. Extra fields, including `role`, return 422.
- `POST /api/auth/login` accepts JSON `email` and `password`. Returns `access_token` and `token_type` on success. Invalid credentials return 401.
- `GET /api/auth/me` returns the signed-in user's ID, email, and current role. Send the access token as `Authorization: Bearer <token>`. Tokens expire after 30 minutes.
