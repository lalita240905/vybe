# Architecture

## Phase 0 scaffold

FastAPI and React have independent entry points and locked dependencies. Compose defines local PostgreSQL 16 with separate development and test databases. Alembic is configured with zero application revisions. Live database verification is pending Docker engine access.

## Proposed application

The backend is a feature-based modular monolith. Each feature introduces routers for HTTP, services for business rules, repositories for persistence, schemas for validation, and models for database structure as needed. Infrastructure modules house external integrations. React will centralize API access and keep server state separate from UI state.

PostgreSQL is the single source of truth. A service owns each transaction, and all repositories in it share one session. Inventory changes will acquire PostgreSQL row locks in event-before-booking order and commit inventory and booking changes together. Keep transactions short and perform external calls outside them.

Redis is deferred until core booking is implemented and tested. Kafka is outside current scope. See [ADR 0001](adr/0001-modular-monolith.md).
