# ADR 0001 — Modular monolith and transactional inventory

Accepted for project design. Booking transactions are planned for a later phase.

Use one FastAPI modular monolith, with features organized by responsibility, and a separate React frontend. PostgreSQL is the single source of truth. Inventory mutations use service-owned transactions and PostgreSQL row locks, acquired in event-before-booking order. This supports atomic inventory changes within one database.

Local development and integration tests use distinct databases. Redis may be added as a cache after the core booking system is verified. Any cache uses bounded TTLs and post-commit invalidation, and PostgreSQL authorizes inventory mutations. Kafka is outside the current scope.
