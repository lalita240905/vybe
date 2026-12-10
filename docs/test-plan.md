# Test plan

## Phase 0

- Pytest and HTTPX send `GET /health` to the FastAPI app and check HTTP 200 with JSON `{"status":"ok"}`.
- Vitest, jsdom, and React Testing Library render the React app and look for an accessible heading named VYBE.
- The [traceability record](traceability.md) records RED evidence. Review that evidence before implementing either behavior.
- After GREEN, run Ruff lint and format checks, ESLint, Prettier, strict TypeScript checks, the Vite production build, and both smoke tests with coverage. Generate JUnit and coverage artifacts from those runs.

## Future database tests

Use PostgreSQL 16 and independent connections for concurrent transactions. Exercise inventory boundaries, rollback, and simultaneous booking or cancellation. Integration tests must never perform destructive operations against the development database. Before adding those tests, implement a fail-closed guard that validates the target connection uses `vybe_test`, and test the guard against missing configuration and a development database URL.
