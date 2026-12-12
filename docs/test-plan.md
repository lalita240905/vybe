# Test plan

From `backend`, run the complete suite against PostgreSQL 16 using the dedicated `vybe_test` database:

```powershell
uv run --locked pytest --junitxml=reports/pytest.xml --cov=app --cov-branch --cov-report=term-missing --cov-report=xml:reports/coverage.xml
uv run --locked ruff check .
uv run --locked ruff format --check .
uv run --locked alembic check
```

The fixtures verify the URL, the connected database identity, and PostgreSQL version before migrations or cleanup. They serialize suites against the same test database and clear the three application tables between tests. When `TEST_DATABASE_URL` is absent, PostgreSQL tests are skipped.

The API suite covers liveness, readiness, the test database guard, authentication, authorization, event discovery, booking ownership, and input boundaries. Contention tests use independent PostgreSQL sessions and observe both requests waiting for locks via `pg_stat_activity`. They cover competing bookings, duplicate cancellations, booking versus adding seats, and booking versus deleting an event. Each checks the committed inventory and booking totals. Rollback tests inject a failure after SQLAlchemy flushes the changes in the transaction and check committed state from a separate connection.

From `frontend`, run `npm.cmd run test:coverage`, `npm.cmd run lint`, `npm.cmd run format:check`, `npm.cmd run typecheck`, and `npm.cmd run build`. The React tests cover navigation, login, registration, event filtering, booking, cancellation, and the protected admin form. The React tests also cover loading, empty results, and a sanitized API error with retry.

## Browser integration

Start PostgreSQL using `docker compose up -d --wait db` from the repository root. Ensure `uv` is on PATH, backend dependencies are synced, and `TEST_DATABASE_URL` points to `vybe_test`. From `frontend`:

```powershell
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd run build
npm.cmd run test:e2e
```

Playwright starts the production build preview on port 5179 and a dedicated FastAPI process on port 8011. The backend verifies the PostgreSQL version and database name, takes the same advisory lock as Pytest, runs migrations, and resets and seeds only `vybe_test`. Run the suites sequentially when targeting the same database. The browser suite uses a seeded administrator and event and creates its customer through the registration page. Browser requests go through the same-origin Vite proxy to FastAPI. Chromium covers desktop customer and admin workflows and a 375px landing-page accessibility scan with axe.

The booking journey double-clicks the confirmation button and verifies that exactly one booking exists and inventory changes once. The browser checks for unexpected console errors across all journeys.

Playwright writes `frontend/reports/playwright.xml`. To create the frontend unit test JUnit report alongside coverage, run:

```powershell
npm.cmd run test:coverage -- --reporter=default --reporter=junit --outputFile.junit=reports/vitest.xml
```
