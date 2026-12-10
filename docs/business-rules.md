# Business rules

- For each active event, available seats plus the quantities of confirmed bookings equals total capacity.
- An event's capacity is initialized at creation. Adding seats increases capacity and availability by the same quantity. Editing event details does not change either count.
- Booking requires a future, active event and enough available seats, and records the event's price at purchase. Ticket quantities must be positive JSON integers.
- Booking and cancellation update inventory atomically. Cancellation is available only to the owner and before the event starts. A booking can be cancelled once.
- Event deletion is soft and is rejected while confirmed bookings exist. Event codes remain unique across active and deleted events.
- Booking changes lock the event row first and the booking row second when both are needed. The service rolls back the full operation on failure.
- Public registration creates users. Administrators are provisioned through the local CLI and authorize event mutations through server-side role checks.
