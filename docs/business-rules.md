# Business rules

The following rules govern future application phases.

- For every active event, available seats plus confirmed tickets equals total capacity.
- Booking and cancellation update inventory atomically. Overbooking, negative inventory, duplicate cancellation, and partial changes are forbidden.
- Lock the event before a booking when both locks are required. Roll back the full operation on failure.
- Use database constraints to enforce stored integrity. Store money as Decimal and NUMERIC and timestamps in UTC with time-zone information.
- Enforce resource ownership and authorization on the server. Public registration cannot grant admin privileges.
