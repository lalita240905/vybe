import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowUpRight, CalendarDays, Ticket } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { api, bookingKey, eventKeys, pageSize } from "../api/client";
import type { BookingHistory } from "../api/contracts";
import { useSession } from "../auth/sessionContext";
import { dateTime, hasStarted, money } from "../shared/format";
import {
  Empty,
  errorMessage,
  Modal,
  Notice,
  Pagination,
  Skeleton,
} from "../shared/ui";

export function BookingsPage() {
  const { token, user } = useSession();
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<BookingHistory | null>(null);
  const [message, setMessage] = useState("");
  const cache = useQueryClient();
  const query = useQuery({
    queryKey: [...bookingKey, user?.id, page],
    queryFn: ({ signal }) => api.bookings(token, page, signal),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => api.cancel(token, id),
    onSuccess: () => {
      setSelected(null);
      setMessage("Booking cancelled. Your seats have been released.");
      void cache.invalidateQueries({ queryKey: bookingKey });
      void cache.invalidateQueries({ queryKey: eventKeys.all });
    },
  });
  return (
    <main className="wrap page">
      <div className="dashboard-hero tone-blue">
        <div>
          <p className="eyebrow">
            <span aria-hidden="true">✦</span> YOUR TICKETS
          </p>
          <h1>My bookings.</h1>
          <p>Everything you’ve booked, all in one place.</p>
        </div>
        <Ticket aria-hidden="true" />
      </div>
      {message && (
        <p className="success" role="status">
          {message}
        </p>
      )}
      {query.isPending ? (
        <Skeleton />
      ) : query.isError ? (
        <Notice retry={() => void query.refetch()}>
          {errorMessage(query.error)}
        </Notice>
      ) : query.data.length ? (
        <div className="bookings-list">
          {query.data.map((booking) => {
            const eligible =
              booking.status === "confirmed" &&
              !hasStarted(booking.event_starts_at);
            return (
              <article key={booking.id} className="ticket-card">
                <div className="ticket-main">
                  <span
                    className={
                      "pill " +
                      (booking.status === "cancelled"
                        ? "tone-lavender"
                        : "tone-blue")
                    }
                  >
                    {booking.status === "cancelled" ? "Cancelled" : "Confirmed"}
                  </span>
                  <h2>{booking.event_title}</h2>
                  <p className="event-meta">
                    <CalendarDays size={17} />{" "}
                    {dateTime(booking.event_starts_at)}
                  </p>
                  <dl>
                    <div>
                      <dt>Booking reference</dt>
                      <dd className="reference">{booking.id}</dd>
                    </div>
                    <div>
                      <dt>Booked on</dt>
                      <dd>{dateTime(booking.created_at)}</dd>
                    </div>
                  </dl>
                </div>
                <div className="ticket-stub">
                  <div className="ticket-total">
                    <Ticket size={22} />
                    <strong>
                      {booking.quantity}{" "}
                      {booking.quantity === 1 ? "ticket" : "tickets"}
                    </strong>
                    <span>{money(booking.total_price)}</span>
                  </div>
                  {eligible ? (
                    <button
                      className="button outline small"
                      onClick={() => {
                        cancel.reset();
                        setSelected(booking);
                      }}
                    >
                      Cancel booking
                    </button>
                  ) : (
                    <small>
                      {booking.status === "cancelled"
                        ? "Seats released"
                        : "Cancellation closed"}
                    </small>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <Empty title="No bookings on this page.">
          <Link className="button primary" to="/home">
            Discover events <ArrowUpRight size={17} />
          </Link>
        </Empty>
      )}
      <Pagination
        page={page}
        next={query.data?.length === pageSize}
        onPage={setPage}
      />
      {selected && (
        <Modal
          title="Cancel this booking?"
          close={() => setSelected(null)}
          busy={cancel.isPending}
        >
          <p>
            Your tickets for <strong>{selected.event_title}</strong> will be
            released.
          </p>
          {cancel.isError && <Notice>{errorMessage(cancel.error)}</Notice>}
          <div className="dialog-actions">
            <button
              className="button outline"
              disabled={cancel.isPending}
              onClick={() => setSelected(null)}
            >
              Keep booking
            </button>
            <button
              className="button danger"
              disabled={
                cancel.isPending || hasStarted(selected.event_starts_at)
              }
              onClick={() => cancel.mutate(selected.id)}
            >
              {cancel.isPending ? "Cancelling…" : "Confirm cancellation"}
            </button>
          </div>
        </Modal>
      )}
    </main>
  );
}
