# VYBE — Engineering Guidelines

## Project Objective

VYBE is a full-stack Event Ticket Booking System developed
as a software engineering assessment.

Prioritize correctness, security, maintainability,
testability, and reproducibility over feature count.

## Technology Stack

- Backend: Python 3.12, FastAPI
- ORM: SQLAlchemy 2.0
- Validation: Pydantic
- Database: PostgreSQL 16
- Migrations: Alembic
- Cache: Redis 7 (optional infrastructure)
- Authentication: JWT and Argon2id
- Frontend: React, TypeScript, Vite, Tailwind CSS
- Testing: Pytest, HTTPX, Vitest, React Testing Library
- Infrastructure: Docker Compose
- CI: GitHub Actions
- Python dependency management: uv

## Architecture

Use a feature-based modular monolith with layered
responsibilities.

- Routers handle HTTP concerns.
- Services implement business rules.
- Repositories handle persistence.
- Schemas validate input and output.
- Models define database structure.
- Infrastructure modules implement external integrations.

Do not introduce microservices, Kafka, or unnecessary
abstractions without an approved architecture decision.

## Mandatory Development Workflow

1. Read the relevant requirements and architecture documents and inspect existing code.
2. Describe the feature changes briefly.
3. Write meaningful tests, execute them, and verify the expected failure.
4. Create a descriptive local RED commit.
5. Implement the minimum correct solution.
6. Run the feature tests and relevant regression and quality checks.
7. Create a descriptive local GREEN commit.
8. Refactor only when beneficial and commit the verified refactor separately.
9. Update documentation when behavior changes.

Work autonomously through RED, GREEN, and refactoring within the approved scope. Stop for major milestone reviews, significant architectural decisions, destructive operations, or genuine blockers.

Record actual test evidence. Local workflow commits are authorized. Do not push, force-push, rewrite history, or expose credentials.


## Coding Standards

- Follow SOLID, DRY, KISS, and YAGNI principles.
- Prefer composition over inheritance.
- Use explicit dependency injection where appropriate.
- Use descriptive names and focused functions.
- Use Python type hints and TypeScript strict mode.
- Avoid duplicated business logic.
- Avoid unnecessary generic frameworks.
- Do not use broad exception handlers to hide failures.
- Never silently ignore errors.
- Comments should explain why, not restate the code.
- Do not leave placeholder implementations in completed features.

## Database and Transaction Rules

PostgreSQL is the single source of truth.

- Use Alembic for all schema changes.
- Enforce integrity through database constraints.
- Use Decimal and NUMERIC for monetary values.
- Store timezone-aware timestamps in UTC.
- Services own transaction boundaries.
- Repositories must not independently commit transactions.
- All repositories within one transaction share a session.
- Use PostgreSQL row-level locking for inventory changes.
- Acquire event locks before booking locks.
- Keep transactions short.
- Roll back failed operations completely.
- Do not perform external network calls inside transactions.

For every active event:

available seats + confirmed tickets = total capacity

Never allow overbooking, negative inventory, duplicate
cancellation, or partial booking transactions.

## Security Rules

- Hash passwords using Argon2id.
- Never store or expose plaintext passwords.
- Validate JWT signatures and expiration.
- Public registration must never grant admin privileges.
- Enforce authorization on the backend.
- Validate resource ownership.
- Use parameterized database queries.
- Keep secrets in environment variables.
- Never commit credentials or real environment files.
- Return sanitized error responses.
- Never log passwords, tokens, or sensitive credentials.

## Redis Rules

Redis is an optimization, not a source of truth.

- Implement caching only after core functionality is tested.
- Never use cached inventory to authorize bookings.
- Invalidate affected cache entries after successful commits.
- Use bounded TTLs.
- Handle Redis outages gracefully.
- Cache failures must not invalidate successful bookings.

## Testing Standards

- Write behavior-focused tests.
- Cover successful, invalid, boundary, and failure scenarios.
- Test authorization and resource ownership.
- Verify database rollback behavior.
- Use real PostgreSQL for transaction and concurrency tests.
- Use independent connections for concurrent transactions.
- Keep tests isolated and deterministic.
- Do not weaken tests merely to make them pass.
- Generate actual test and coverage reports.

## Frontend Standards

- Use reusable, accessible components.
- Keep API access centralized.
- Separate server state from local UI state.
- Handle loading, empty, success, and error states.
- Disable duplicate submissions while requests are pending.
- Never rely solely on frontend validation or authorization.
- Refresh affected server state after successful mutations.

## Documentation

Maintain:

- README.md
- docs/architecture.md
- docs/business-rules.md
- docs/api.md
- docs/test-plan.md
- docs/adr/

Document important decisions, assumptions, limitations,
setup instructions, and verification evidence.

## AI Usage

Preserve every AI session in its original exported format
or through permitted public share links.

Do not summarize, rewrite, or fabricate AI chat history.

The human developer must review generated changes,
understand their behavior, and verify them through tests.

## Definition of Done

A feature is complete only when:

- Its requirements are implemented.
- Relevant tests pass.
- Error cases are handled.
- Security implications are reviewed.
- Code quality checks pass.
- Documentation reflects actual behavior.
- Changes have been reviewed by the human developer.
