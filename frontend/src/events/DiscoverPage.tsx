import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api, emptyFilters, pageSize } from "../api/client";
import {
  Empty,
  errorMessage,
  Notice,
  Pagination,
  Skeleton,
} from "../shared/ui";
import { EventCard } from "./EventCard";
import { EventFilters } from "./EventFilters";

export function DiscoverPage() {
  const [params] = useSearchParams();
  const initialCategory = params.get("category") ?? "";
  return <Discovery key={initialCategory} category={initialCategory} />;
}

function Discovery({ category }: { category: string }) {
  const [filters, setFilters] = useState({ ...emptyFilters, category });
  const [page, setPage] = useState(0);
  const events = useQuery({
    queryKey: ["events", "discover", filters, page],
    queryFn: ({ signal }) => api.events(filters, page, signal),
  });
  return (
    <main className="wrap page">
      <div className="dashboard-hero">
        <div>
          <p className="eyebrow">
            <span aria-hidden="true">✦</span> DISCOVER EXPERIENCES
          </p>
          <h1>What’s the plan?</h1>
          <p>Big nights, new hobbies, and everything in between.</p>
        </div>
        <span aria-hidden="true">✳</span>
      </div>
      <EventFilters
        initial={filters}
        onChange={(value) => {
          setFilters(value);
          setPage(0);
        }}
      />
      <div className="section-heading results-heading">
        <h2>Upcoming events</h2>
        {events.data && <span>{events.data.length} on this page</span>}
      </div>
      {events.isPending ? (
        <Skeleton />
      ) : events.isError ? (
        <Notice retry={() => void events.refetch()}>
          {errorMessage(events.error)}
        </Notice>
      ) : events.data.length ? (
        <div className="event-grid">
          {events.data.map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      ) : (
        <Empty title="No events found">
          <p>Try a different search or clear your filters.</p>
        </Empty>
      )}
      <Pagination
        page={page}
        next={events.data?.length === pageSize}
        onPage={setPage}
      />
    </main>
  );
}
