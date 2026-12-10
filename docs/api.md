# API

- `GET /health` returns HTTP 200 with `{"status":"ok"}` and reports process liveness.
- `GET /health/ready` checks the PostgreSQL connection and returns HTTP 200 with `{"status":"ok"}` or HTTP 503 with `{"status":"unavailable"}`.
