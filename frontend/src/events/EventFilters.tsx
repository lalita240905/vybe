import { Search, SlidersHorizontal } from "lucide-react";
import { useState, type FormEvent } from "react";
import { emptyFilters } from "../api/client";
import type { Filters } from "../api/contracts";
import { categories } from "../shared/media";

export function EventFilters({
  initial,
  onChange,
}: {
  initial: Filters;
  onChange: (values: Filters) => void;
}) {
  const [fields, setFields] = useState(initial);
  const [expanded, setExpanded] = useState(false);
  function update(name: keyof Filters, value: string) {
    setFields({ ...fields, [name]: value });
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    onChange(fields);
  }
  return (
    <form className="filters" onSubmit={submit}>
      <div className="filters-main">
        <label>
          Event name
          <input
            placeholder="Search experiences"
            value={fields.q}
            onChange={(event) => update("q", event.target.value)}
          />
        </label>
        <label>
          Venue
          <input
            placeholder="Any venue"
            value={fields.venue}
            onChange={(event) => update("venue", event.target.value)}
          />
        </label>
        <label>
          Category
          <select
            value={fields.category}
            onChange={(event) => update("category", event.target.value)}
          >
            <option value="">All categories</option>
            {categories.map((category) => (
              <option key={category.filter} value={category.filter}>
                {category.name}
              </option>
            ))}
          </select>
        </label>
        <button className="button primary" type="submit">
          <Search size={17} /> Search events
        </button>
      </div>
      <div className="filter-actions">
        <button
          type="button"
          className="text-button"
          aria-expanded={expanded}
          aria-controls="extra-filters"
          onClick={() => setExpanded(!expanded)}
        >
          <SlidersHorizontal size={16} /> Date and price
        </button>
        <button
          type="button"
          className="text-button"
          onClick={() => {
            setFields(emptyFilters);
            onChange(emptyFilters);
          }}
        >
          Clear filters
        </button>
      </div>
      <div className="filters-extra" id="extra-filters" hidden={!expanded}>
        <label>
          From date
          <input
            type="date"
            value={fields.date_from}
            max={fields.date_to || undefined}
            onChange={(event) => update("date_from", event.target.value)}
          />
        </label>
        <label>
          To date
          <input
            type="date"
            value={fields.date_to}
            min={fields.date_from || undefined}
            onChange={(event) => update("date_to", event.target.value)}
          />
        </label>
        <label>
          Minimum price
          <input
            type="number"
            min="0"
            max={fields.max_price || undefined}
            step=".01"
            value={fields.min_price}
            onChange={(event) => update("min_price", event.target.value)}
          />
        </label>
        <label>
          Maximum price
          <input
            type="number"
            min={fields.min_price || "0"}
            step=".01"
            value={fields.max_price}
            onChange={(event) => update("max_price", event.target.value)}
          />
        </label>
      </div>
    </form>
  );
}
