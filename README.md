# VYBE

VYBE is an event ticket booking system. The React frontend connects to FastAPI for event discovery, ticket bookings, and event administration.

## Windows setup

Use PowerShell, Node.js 22.18.0 and npm 10.9.3 (the versions used for this scaffold). Install uv at the user level with the [official Windows installer](https://docs.astral.sh/uv/getting-started/installation/), then open a new shell so it picks up the user PATH.

From the repository root:

```powershell
uv python install 3.12

Push-Location backend
uv sync --locked
uv run --locked python --version
uv run --locked pytest
Pop-Location

Push-Location frontend
npm.cmd ci
npm.cmd run test
Pop-Location
```

The frontend uses Tailwind CSS 4.3.5 through the `@tailwindcss/vite` plugin and `@import "tailwindcss"` in `src/index.css`. The matching plugin is also locked to 4.3.5.

## Local PostgreSQL

With Docker Desktop running in Linux container mode, copy `.env.example` to ignored `.env` and set `POSTGRES_PASSWORD` locally. Set the password in both URL placeholders using URL encoding. If port 5432 is occupied, change `POSTGRES_PORT` and both URL ports together.

```powershell
docker compose config --quiet
docker compose up -d --wait db
docker compose exec -T db psql -U vybe -d vybe_dev -Atc 'SHOW server_version'
docker compose exec -T db psql -U vybe -d vybe_test -Atc 'SELECT current_database()'
```

The commands assume the default role `vybe`. PostgreSQL initializes `vybe_dev` and `vybe_test` on first startup with a fresh data volume. Compose reads the root `.env` for interpolation. The app and Alembic load the root `.env` through Pydantic Settings. Process variables override that file. From `backend`, run `uv run --locked alembic upgrade head` for development and `uv run --locked pytest` for tests. The PostgreSQL integration fixtures validate `TEST_DATABASE_URL`, check the connected server and database identity, apply migrations there, and clear only the three application tables in `vybe_test`. With no test URL configured, integration tests are skipped.

## Project documentation

See the [architecture](docs/architecture.md), [business rules](docs/business-rules.md), [API contract](docs/api.md), [test plan](docs/test-plan.md), [traceability](docs/traceability.md), and [architecture decision record](docs/adr/0001-modular-monolith.md).

## Run the backend

Set an independently generated random `JWT_SECRET` of at least 32 bytes in the ignored root `.env` or process environment. From `backend`:

```powershell
uv run --locked alembic upgrade head
uv run --locked python -m app.auth.cli admin@example.com
uv run --locked uvicorn app.main:app --reload
```

The admin command prompts for a hidden password and creates a new account. API docs are available at `http://127.0.0.1:8000/docs`.

## Run the frontend

With PostgreSQL migrated and Uvicorn listening on port 8000, open a second PowerShell terminal and run:

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd run dev
```

Open `http://127.0.0.1:5173`. The Vite dev and preview servers forward `/api` to `http://127.0.0.1:8000`. Set `VYBE_API_TARGET` in the Vite process environment if the backend uses a different address. For deployment, route `/api/*` to FastAPI on the same origin and serve `index.html` for React routes. Set `VITE_CURRENCY_SYMBOL` before building to change the default `₹` display. The API uses decimal amounts in a single currency and does not encode a currency identifier.

The app stores the bearer token in browser session storage for that tab and verifies identity and role through `/api/auth/me`. Sign-out clears the token and query cache. [Visual asset sources and licenses](docs/frontend-assets.md).

The admin editor displays event start times in the browser’s local timezone. Saving other fields preserves the original start instant. The [test plan](docs/test-plan.md) covers the isolated browser suite and report commands.
