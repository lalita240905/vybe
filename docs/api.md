# API

- `GET /health` returns HTTP 200 with `{"status":"ok"}` and reports process liveness.
- `GET /health/ready` checks the PostgreSQL connection and returns HTTP 200 with `{"status":"ok"}` or HTTP 503 with `{"status":"unavailable"}`.

## Authentication

- `POST /api/auth/register` accepts JSON `email` and `password` (12–128 characters). Returns 201 with `id`, normalized `email`, and `role`. Duplicate email returns 409. Extra fields, including `role`, return 422.
- `POST /api/auth/login` accepts JSON `email` and `password`. Returns `access_token` and `token_type` on success. Invalid credentials return 401.
- `GET /api/auth/me` returns the signed-in user's ID, email, and current role. Send the access token as `Authorization: Bearer <token>`. Tokens expire after 30 minutes.

## Events

- `GET /api/events` lists upcoming, non-deleted events by start time. Use `limit` (1–100, default 20) and `offset` (default 0).
- `GET /api/events/search` supports the same pagination and combines `q` (title, description, or code), `venue`, `category`, `date_from`, `date_to`, `min_price`, and `max_price`. Date and price bounds are inclusive. Dates include a UTC offset.
- `POST /api/events` requires an admin and accepts `code`, `title`, `description`, `venue`, `category`, `starts_at`, `price`, and `total_capacity`. Returns 201 with the event and initialized inventory. Codes are unique, including after soft deletion.
- `PUT /api/events/{id}` requires an admin and replaces the event's descriptive fields, start time, code, and price. Inventory changes use the seat endpoint.
- `POST /api/events/{id}/add-seats` requires an admin and accepts a positive integer `quantity`. It increases total capacity and available seats together.
- `DELETE /api/events/{id}` requires an admin and returns 204 on soft deletion. Confirmed bookings prevent deletion and produce 409.
