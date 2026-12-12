import { ArrowUpRight, CalendarDays, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import type { Experience } from "../api/contracts";
import { dateTime, hasStarted, money } from "../shared/format";
import { eventImage, photo } from "../shared/media";

export function Availability({ event }: { event: Experience }) {
  const started = hasStarted(event.starts_at);
  const label = started
    ? "Started"
    : !event.available_seats
      ? "Sold out"
      : event.available_seats <= 5
        ? event.available_seats + " seats left"
        : "Seats available";
  return (
    <span
      className={
        "availability " +
        (started || !event.available_seats
          ? "closed"
          : event.available_seats <= 5
            ? "limited"
            : "")
      }
    >
      <span aria-hidden="true" /> {label}
    </span>
  );
}
export function EventCard({ event }: { event: Experience }) {
  const unavailable = !event.available_seats || hasStarted(event.starts_at);
  return (
    <article className="event-card">
      <div className="event-photo">
        <img src={photo(eventImage(event.category))} alt="" loading="lazy" />
        <span>{event.category}</span>
      </div>
      <div className="event-content">
        <Availability event={event} />
        <h3>
          <Link to={"/events/" + event.id}>{event.title}</Link>
        </h3>
        <div className="event-meta">
          <span>
            <CalendarDays size={16} />
            {dateTime(event.starts_at)}
          </span>
          <span>
            <MapPin size={16} />
            {event.venue}
          </span>
        </div>
        <div className="event-bottom">
          <strong>{money(event.price)}</strong>
          <Link
            className="button outline small"
            aria-label={
              (unavailable ? "View details for " : "Book tickets for ") +
              event.title
            }
            to={"/events/" + event.id}
          >
            {unavailable ? "View details" : "Book tickets"}{" "}
            <ArrowUpRight size={15} />
          </Link>
        </div>
      </div>
    </article>
  );
}
