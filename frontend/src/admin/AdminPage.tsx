import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Pencil, Plus, Ticket, Trash2 } from "lucide-react";
import { useState } from "react";
import { api, emptyFilters, pageSize } from "../api/client";
import type { Filters } from "../api/contracts";
import { useSession } from "../auth/sessionContext";
import { Availability } from "../events/EventCard";
import { EventFilters } from "../events/EventFilters";
import { dateTime, hasStarted, money } from "../shared/format";
import {
  Empty,
  errorMessage,
  Notice,
  Pagination,
  Skeleton,
} from "../shared/ui";
import { EventEditor, type AdminAction } from "./EventEditor";

const messages = {
  create: "Event created.",
  edit: "Event updated.",
  seats: "Seats added.",
  delete: "Event removed.",
};

export function AdminPage() {
  const { token, user } = useSession();
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [page, setPage] = useState(0);
  const [action, setAction] = useState<AdminAction | null>(null);
  const [message, setMessage] = useState("");
  const events = useQuery({
    queryKey: ["events", "admin", user?.id, filters, page],
    queryFn: ({ signal }) => api.events(filters, page, signal, token),
  });
  const rows = events.data ?? [];
  return (
    <main className="wrap page">
      <div className="dashboard-hero admin-hero">
        <div>
          <p className="eyebrow">
            <span aria-hidden="true">✦</span> EVENT ADMINISTRATION
          </p>
          <h1>Event inventory.</h1>
          <p>Manage listings, available seats and event details.</p>
        </div>
        <button
          className="button primary"
          onClick={() => setAction({ kind: "create" })}
        >
          <Plus size={19} /> Create event
        </button>
      </div>
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}
      <EventFilters
        initial={emptyFilters}
        onChange={(next) => {
          setFilters(next);
          setPage(0);
        }}
      />
      {events.isPending ? (
        <Skeleton />
      ) : events.isError ? (
        <Notice retry={() => void events.refetch()}>
          {errorMessage(events.error)}
        </Notice>
      ) : (
        <>
          <div className="admin-stats" aria-label="Inventory on this page">
            <div>
              <CalendarDays size={20} />
              <span>Events on this page</span>
              <strong>{rows.length}</strong>
            </div>
            <div>
              <Ticket size={20} />
              <span>Available seats on this page</span>
              <strong>
                {rows
                  .filter((event) => !hasStarted(event.starts_at))
                  .reduce((sum, event) => sum + event.available_seats, 0)
                  .toLocaleString()}
              </strong>
            </div>
          </div>
          {rows.length ? (
            <div
              className="table-wrap"
              tabIndex={0}
              role="region"
              aria-label="Event inventory table"
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col">Event</th>
                    <th scope="col">Date & venue</th>
                    <th scope="col">Inventory</th>
                    <th scope="col">Price</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((event) => {
                    const started = hasStarted(event.starts_at);
                    return (
                      <tr key={event.id}>
                        <th scope="row">
                          <strong>{event.title}</strong>
                          <small>
                            {event.code} · {event.category}
                          </small>
                        </th>
                        <td>
                          {dateTime(event.starts_at)}
                          <small>{event.venue}</small>
                        </td>
                        <td>
                          <Availability event={event} />
                          <small>
                            {event.available_seats} of {event.total_capacity}{" "}
                            seats
                          </small>
                        </td>
                        <td>{money(event.price)}</td>
                        <td>
                          <div className="table-actions">
                            <button
                              className="icon-button"
                              disabled={started}
                              aria-label={"Edit " + event.title}
                              onClick={() => setAction({ kind: "edit", event })}
                            >
                              <Pencil size={17} />
                            </button>
                            <button
                              className="icon-button"
                              disabled={
                                started || event.total_capacity >= 2_147_483_647
                              }
                              aria-label={"Add seats to " + event.title}
                              onClick={() =>
                                setAction({ kind: "seats", event })
                              }
                            >
                              <Plus size={17} />
                            </button>
                            <button
                              className="icon-button"
                              aria-label={"Delete " + event.title}
                              onClick={() =>
                                setAction({ kind: "delete", event })
                              }
                            >
                              <Trash2 size={17} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty title="No matching events." />
          )}
        </>
      )}
      <Pagination
        page={page}
        next={events.data?.length === pageSize}
        onPage={setPage}
      />
      {action && (
        <EventEditor
          action={action}
          token={token}
          close={() => setAction(null)}
          onSuccess={(kind) => setMessage(messages[kind])}
        />
      )}
    </main>
  );
}
