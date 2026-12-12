# Phase 0 traceability

| Requirement | Location | Evidence |
| --- | --- | --- |
| Python 3.12 and repeatable backend dependencies | `backend/.python-version`, `backend/pyproject.toml`, `backend/uv.lock` | Python 3.12.16 with uv 0.13.14. Locked sync and lock check succeeded. |
| React, strict TypeScript, and Tailwind | `frontend/package.json`, `frontend/package-lock.json`, `frontend/tsconfig.json`, `frontend/vite.config.ts` | Lockfile installed on Windows with Node 22.18.0 and npm 10.9.3. |
| Health response | `backend/tests/test_health.py` | RED. Route returned HTTP 404. |
| Accessible VYBE heading | `frontend/src/App.test.tsx` | RED. Rendered output had no matching accessible heading. |
| Isolated PostgreSQL databases | `compose.yaml`, `backend/db/init.sql`, `.env.example` | Compose configuration parsed. The Linux engine was unreachable, so live database and Alembic connectivity remain unverified. |
| Original AI session record | `prompts/README.md` | Archive location initialized. Original export or approved share link pending. |

## RED evidence

From `backend`, `uv run --locked pytest --color=no` exited **1**. Pytest collected one test.

```text
E       AssertionError: {"detail":"Not Found"}
E       assert 404 == 200
E        +  where 404 = <Response [404 Not Found]>.status_code
tests\test_health.py:17: AssertionError
```

From `frontend`, `npm.cmd run test` exited **1**. Vitest collected one test.

```text
FAIL  src/App.test.tsx > renders the VYBE heading
TestingLibraryElementError: Unable to find an accessible element with the role "heading" and name "VYBE"
```

Both test failures concern the specified behavior. Review is required before implementing either behavior. Coverage reports are scheduled for GREEN verification.

## Other checks

- `uv lock --check`, `uv run --locked ruff check .`, and `uv run --locked ruff format --check .` exited 0. `uv run --locked alembic heads` exited 0 with no revision heads.
- `npm.cmd ci --engine-strict`, `npm.cmd ls --depth=0`, `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run format:check`, and `npm.cmd run build` exited 0. The dependency install reported zero npm audit findings. The first format check identified `tsconfig.json`, which Prettier formatted before the successful rerun.
- npm 10.9.3 reported an internal `edgesOut` error during lockfile generation with Vitest 4.1.12. The final lock refresh used `npm.cmd update undici --package-lock-only --legacy-peer-deps --engine-strict --prefer-online`. The locked install succeeded with normal peer handling.
- `docker compose config --quiet` exited 0 with a process-only placeholder supplied for interpolation. `docker info --format '{{.OSType}}'` exited 1 because the Docker Desktop Linux engine pipe was unavailable.

## GREEN evidence

The backend and frontend smoke suites passed one test each with coverage enabled. Ruff, ESLint, Prettier, strict TypeScript compilation, and the Vite production build passed. Docker became available and the two local databases were reachable on PostgreSQL 16.16.

## Backend milestone verification

PostgreSQL 16.16 was healthy in Docker Compose. The `vybe_dev` and `vybe_test` databases both reported Alembic revision `0001`. `alembic check` found no new upgrade operations.

| Scope | RED checkpoint | Final result |
| --- | --- | --- |
| Database | 2 failed, exit 1. Readiness returned 404 and the test schema was empty. | Readiness, initial schema, and unsafe database target cases passed. |
| Authentication | 9 failed, exit 1. Auth routes were absent. | Registration, login, JWT rejection, password redaction, and CLI tests passed. |
| Events | 7 failed, exit 1. Event routes were absent. | Discovery, admin authorization, inventory updates, and soft deletion tests passed. |
| Bookings | 13 failed, exit 1. Booking routes were absent and the flush hook was not reached. | Ownership, eligibility, strict quantities, price snapshots, concurrency, and rollback tests passed. |
| Started-event regression | 1 failed and 1 passed, exit 1. A started event could be rescheduled. | Rescheduling a started event returned 409, and cancellation rollback passed. |

The final full backend run passed **40 tests**. Coverage XML recorded **96.28% line coverage** and **82.81% branch coverage**. JUnit and coverage XML are generated under `backend/reports/`. Ruff lint and format checks passed.

Both concurrent booking requests were observed waiting in PostgreSQL. The results were 201 and 409, leaving one seat available and three confirmed on a four-seat event. Both concurrent cancellation requests were also observed waiting. They returned 200 and 409, leaving all four seats available and zero confirmed. Injected failures after both SQL writes proved that booking and cancellation each roll back inventory and booking state together.

## Frontend verification

The frontend RED run produced seven failures on missing routes and interactions. The backend RED run produced two failures on missing event details and booking history data. The final frontend run passed seven tests with 78.06% line coverage and 67.15% branch coverage. The backend passed 42 tests against PostgreSQL 16.16.

A local Chrome run used React, FastAPI, and an isolated `vybe_preview` PostgreSQL database. It verified mobile navigation, registration and login, combined discovery filters, a direct event refresh, booking, cancellation and restored seats, logout, the admin role guard, and admin create, edit, add-seats and delete. Test accounts and sample events were provisioned for that database. Screenshots were written to ignored `frontend/reports/screenshots/`.

Chrome verified no page overflow and keyboard skip-link focus at widths of 320, 390, 768, and 1440 pixels. The backend coverage report recorded 96.42% lines and 83.82% branches.
