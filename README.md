# VYBE

VYBE is an event ticket booking system. Phase 0 is at the test-first RED checkpoint. The FastAPI and React shells load, and the intended health response and accessible heading are specified by the two smoke tests.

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

The two test commands are expected to exit 1 at this checkpoint. The frontend uses Tailwind CSS 4.3.5 through the `@tailwindcss/vite` plugin and `@import "tailwindcss"` in `src/index.css`. The matching plugin is also locked to 4.3.5.

## Local PostgreSQL

With Docker Desktop running in Linux container mode, copy `.env.example` to ignored `.env` and set `POSTGRES_PASSWORD` locally. Set the password in both URL placeholders using URL encoding. If port 5432 is occupied, change `POSTGRES_PORT` and both URL ports together.

```powershell
docker compose config --quiet
docker compose up -d --wait db
docker compose exec -T db psql -U vybe -d vybe_dev -Atc 'SHOW server_version'
docker compose exec -T db psql -U vybe -d vybe_test -Atc 'SELECT current_database()'
```

The commands assume the default role `vybe`. PostgreSQL initializes `vybe_dev` and `vybe_test` on first startup with a fresh data volume. Compose reads the root `.env` for interpolation. Alembic reads `DATABASE_URL` from the shell environment, so supply it explicitly before running `uv run --locked alembic current` from `backend`. Application integration tests must use `TEST_DATABASE_URL` and must never perform destructive operations against the development database. Add a fail-closed test database guard before introducing those tests.

## Project documentation

See the [architecture](docs/architecture.md), [business rules](docs/business-rules.md), [API contract](docs/api.md), [test plan](docs/test-plan.md), [traceability](docs/traceability.md), and [architecture decision record](docs/adr/0001-modular-monolith.md).
