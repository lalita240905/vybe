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
- `PUT /api/events/{id}` requires an admin and replaces the event's descriptive fields, start time, code, and price before it starts. Inventory changes use the seat endpoint.
- `POST /api/events/{id}/add-seats` requires an admin and accepts a positive integer `quantity`. It increases total capacity and available seats together.
- `DELETE /api/events/{id}` requires an admin and returns 204 on soft deletion. Confirmed bookings prevent deletion and produce 409.

## Bookings

These endpoints require a bearer token.

- `POST /api/events/{id}/book` accepts `{"quantity": 2}` with a positive JSON integer. Returns 201 with the confirmed booking and the snapshotted `unit_price` and `total_price` as decimal strings. Past events or insufficient seats return 409.
- `GET /api/bookings/me` lists the caller's confirmed and cancelled bookings, newest first. Supports `limit` and `offset`.
- `POST /api/bookings/{id}/cancel` returns the updated booking. Another user's booking returns 404. Repeated cancellation and attempts after the event starts return 409.

## Frontend read endpoints

- `GET /api/events/{id}` returns event details for a non-deleted event, including past events. It returns 404 for deleted or unknown events.
- `GET /api/events/admin` requires an administrator and supports the discovery filters and pagination. It includes past, non-deleted events for inventory management.
- `GET /api/bookings/me` also returns `event_title` and `event_starts_at` for each owned booking. These fields remain available for cancelled bookings after the associated event is soft-deleted.
