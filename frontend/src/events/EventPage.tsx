import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  MapPin,
  Ticket,
} from "lucide-react";
import { useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, ApiError, bookingKey, eventKeys } from "../api/client";
import type { Experience } from "../api/contracts";
import { useSession } from "../auth/sessionContext";
import { dateTime, hasStarted, integer, money, total } from "../shared/format";
import { eventImage, photo } from "../shared/media";
import { Empty, errorMessage, Modal, Notice, Skeleton } from "../shared/ui";
import { Availability } from "./EventCard";

export function EventPage() {
  const { id = "" } = useParams();
  const { user } = useSession();
  const event = useQuery({
    queryKey: eventKeys.detail(id),
    queryFn: ({ signal }) => api.event(id, signal),
    staleTime: 0,
  });
  const back = (
    <Link className="quiet-link" to={user ? "/home" : "/#discover"}>
      <ArrowLeft size={18} /> Back to discover
    </Link>
  );
  return (
    <main className="wrap page">
      {back}
      {event.isPending ? (
        <Skeleton count={1} />
      ) : event.isError ? (
        event.error instanceof ApiError && event.error.status === 404 ? (
          <Empty title="This experience is unavailable." />
        ) : (
          <Notice retry={() => void event.refetch()}>
            {errorMessage(event.error)}
          </Notice>
        )
      ) : (
        <EventDetail key={id} event={event.data} />
      )}
    </main>
  );
}

function EventDetail({ event }: { event: Experience }) {
  const [quantity, setQuantity] = useState("1");
  const [review, setReview] = useState(false);
  const [reference, setReference] = useState("");
  const submitted = useRef(false);
  const cache = useQueryClient();
  const session = useSession();
  const num = integer(quantity, event.available_seats);
  const closed = hasStarted(event.starts_at) || !event.available_seats;
  const purchase = useMutation({
    mutationFn: (count: number) => api.book(session.token, event.id, count),
    onSuccess: (booking) => {
      setReview(false);
      setReference(booking.id);
      void cache.invalidateQueries({ queryKey: eventKeys.all });
      void cache.invalidateQueries({ queryKey: bookingKey });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409)
        void cache.invalidateQueries({ queryKey: eventKeys.all });
    },
  });
  return (
    <div className="details-grid">
      <article className="experience-details">
        <div className="details-photo">
          <img src={photo(eventImage(event.category))} alt="" />
          <span className="pill">{event.category}</span>
        </div>
        <h1>{event.title}</h1>
        <div className="event-meta">
          <span>
            <CalendarDays size={19} />
            {dateTime(event.starts_at)}
          </span>
          <span>
            <MapPin size={19} />
            {event.venue}
          </span>
        </div>
        <h2>About this experience</h2>
        <p className="description">{event.description}</p>
      </article>
      <aside className="booking-panel">
        <span className="step-icon tone-lavender">
          <Ticket size={26} />
        </span>
        <h2>Get your tickets</h2>
        <Availability event={event} />
        <div className="price-line">
          <strong>{money(event.price)}</strong>
          <span>per ticket</span>
        </div>
        {reference && (
          <div className="success" role="status">
            <Check size={18} />
            <div>
              <strong>Booking confirmed.</strong>
              <p>Reference {reference}</p>
              {purchase.data && (
                <p>Confirmed total {money(purchase.data.total_price)}</p>
              )}
              <Link to="/my-bookings">View my bookings</Link>
            </div>
          </div>
        )}
        {closed ? (
          <p>
            {hasStarted(event.starts_at)
              ? "This event has already started."
              : "There are no tickets left for this event."}
          </p>
        ) : session.user ? (
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              if (
                num !== null &&
                !purchase.isPending &&
                !hasStarted(event.starts_at)
              ) {
                purchase.reset();
                submitted.current = false;
                setReview(true);
              }
            }}
          >
            <label>
              Ticket quantity
              <input
                type="number"
                inputMode="numeric"
                value={quantity}
                min={1}
                max={event.available_seats}
                step={1}
                required
                onChange={(e) => setQuantity(e.target.value)}
              />
            </label>
            <div className="price-total">
              <span>Estimated total</span>
              <strong>{num === null ? "—" : total(event.price, num)}</strong>
            </div>
            <button className="button primary" disabled={num === null}>
              Review booking <ArrowRight size={17} />
            </button>
          </form>
        ) : (
          <Link
            className="button primary"
            to="/login"
            state={{ from: "/events/" + event.id }}
          >
            Log in to book <ArrowRight size={17} />
          </Link>
        )}
        {!review && purchase.isError && (
          <Notice>{errorMessage(purchase.error)}</Notice>
        )}
      </aside>
      {review && (
        <Modal
          title="Confirm your booking"
          close={() => setReview(false)}
          busy={purchase.isPending}
        >
          <p>
            {num ?? quantity} {num === 1 ? "ticket" : "tickets"} for{" "}
            <strong>{event.title}</strong>.
          </p>
          <p>
            Estimated total{" "}
            <strong>{num === null ? "—" : total(event.price, num)}</strong>
          </p>
          {purchase.isError && <Notice>{errorMessage(purchase.error)}</Notice>}
          <div className="dialog-actions">
            <button
              className="button outline"
              onClick={() => setReview(false)}
              disabled={purchase.isPending}
            >
              Go back
            </button>
            <button
              className="button primary"
              disabled={
                purchase.isPending || closed || num === null || purchase.isError
              }
              onClick={() => {
                if (
                  submitted.current ||
                  num === null ||
                  hasStarted(event.starts_at)
                )
                  return;
                // The second click can arrive before the pending state renders.
                submitted.current = true;
                purchase.mutate(num);
              }}
            >
              {purchase.isPending ? "Booking…" : "Confirm booking"}
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
