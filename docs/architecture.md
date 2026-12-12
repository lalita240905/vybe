# Architecture

FastAPI is a feature-based modular monolith. The `auth`, `events`, and `bookings` packages contain HTTP routes, validation, service rules, persistence queries, and mapped models. Application and integration tests use separate PostgreSQL 16 databases. React ships separately with Vite. React Router controls page access and navigation, TanStack Query manages server state, and a typed HTTP client sends bearer tokens to protected endpoints.

PostgreSQL is the single source of truth. A service owns each transaction, and all repositories participating in it share one session. Authentication performs identity reads in a separate short-lived session. Event mutations and bookings take an event row lock. Cancellation resolves the owned booking's event ID, locks the event row, and then locks and rereads the booking. Each inventory change and its booking state change commit together.

Alembic revision `0001` defines `users`, `events`, and `bookings` with UUID identifiers, timezone-aware timestamps, foreign keys, and inventory and price constraints.

Redis is deferred. Kafka is outside current scope. See [ADR 0001](adr/0001-modular-monolith.md).
