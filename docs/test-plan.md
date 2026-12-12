# Test plan

From `backend`, run the complete suite against PostgreSQL 16 using the dedicated `vybe_test` database:

```powershell
uv run --locked pytest --junitxml=reports/pytest.xml --cov=app --cov-branch --cov-report=term-missing --cov-report=xml:reports/coverage.xml
uv run --locked ruff check .
uv run --locked ruff format --check .
uv run --locked alembic check
```

The fixtures verify the URL, the connected database identity, and PostgreSQL version before migrations or cleanup. They serialize suites against the same test database and clear the three application tables between tests. When `TEST_DATABASE_URL` is absent, PostgreSQL tests are skipped.

The API suite covers liveness, readiness, the test database guard, authentication, authorization, event discovery, booking ownership, and input boundaries. Booking contention tests use two independent PostgreSQL sessions and observe both waiting for locks via `pg_stat_activity`. Rollback tests inject a failure after SQLAlchemy flushes the changes in the transaction and check committed state from a separate connection.

From `frontend`, run `npm.cmd run test:coverage`, `npm.cmd run lint`, `npm.cmd run format:check`, `npm.cmd run typecheck`, and `npm.cmd run build`. The React tests cover navigation, login, registration, event filtering, booking, cancellation, and the protected admin form. The browser run also exercised FastAPI and PostgreSQL through the same-origin Vite proxy.
