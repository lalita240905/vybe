# API

## Planned Phase 0 liveness route

`GET /health` will return HTTP 200 with JSON `{"status":"ok"}`. This route will describe process liveness. The route is currently absent, and the RED test exercises the existing FastAPI 404 response.
