import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type FormEvent } from "react";
import { api, ApiError, bookingKey, eventKeys } from "../api/client";
import type { EventFields, Experience } from "../api/contracts";
import { integer } from "../shared/format";
import { errorMessage, Modal, Notice } from "../shared/ui";

export type AdminAction =
  { kind: "create" } | { kind: "edit" | "seats" | "delete"; event: Experience };
const maxSeats = 2_147_483_647;
const titles = {
  create: "Create event",
  edit: "Edit event",
  seats: "Add seats",
  delete: "Delete event",
};

function localDateTime(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
}

export function EventEditor({
  action,
  token,
  close,
  onSuccess,
}: {
  action: AdminAction;
  token: string;
  close: () => void;
  onSuccess: (kind: AdminAction["kind"]) => void;
}) {
  const cache = useQueryClient();
  const event = "event" in action ? action.event : undefined;
  const mutation = useMutation({
    mutationFn: async (fields?: FormData) => {
      if (action.kind === "delete") {
        await api.delete(token, action.event.id);
        return;
      }
      if (!fields) throw new Error("Missing form fields");
      function read(name: string) {
        return String(fields?.get(name) ?? "").trim();
      }
      if (action.kind === "seats") {
        const quantity = integer(
          read("quantity"),
          maxSeats - action.event.total_capacity,
        );
        if (quantity === null)
          throw new ApiError(422, "Enter a positive whole number of seats.");
        await api.seats(token, action.event.id, quantity);
        return;
      }
      const start = read("start");
      const originalStart = event?.starts_at;
      const data: EventFields = {
        code: read("code"),
        title: read("title"),
        description: read("description"),
        venue: read("venue"),
        category: read("category"),
        starts_at:
          originalStart && start === localDateTime(originalStart)
            ? originalStart
            : new Date(start).toISOString(),
        price: read("price"),
      };
      if (action.kind === "edit") {
        await api.edit(token, action.event.id, data);
        return;
      }
      await api.create(token, {
        ...data,
        total_capacity: Number(read("capacity")),
      });
    },
    onSuccess: () => {
      void cache.invalidateQueries({ queryKey: eventKeys.all });
      void cache.invalidateQueries({ queryKey: bookingKey });
      onSuccess(action.kind);
      close();
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!mutation.isPending) mutation.mutate(new FormData(event.currentTarget));
  }
  return (
    <Modal title={titles[action.kind]} close={close} busy={mutation.isPending}>
      {mutation.isError && <Notice>{errorMessage(mutation.error)}</Notice>}
      {action.kind === "delete" ? (
        <>
          <p>
            Remove <strong>{action.event.title}</strong> from discovery? Events
            with confirmed bookings cannot be deleted.
          </p>
          <div className="dialog-actions">
            <button
              className="button outline"
              disabled={mutation.isPending}
              onClick={close}
            >
              Keep event
            </button>
            <button
              className="button danger"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(undefined)}
            >
              {mutation.isPending ? "Deleting…" : "Confirm deletion"}
            </button>
          </div>
        </>
      ) : (
        <form onSubmit={submit} className="form-stack">
          {action.kind === "seats" ? (
            <>
              <p>
                Add to the capacity and availability for{" "}
                <strong>{action.event.title}</strong>.
              </p>
              <label>
                Seats to add
                <input
                  type="number"
                  name="quantity"
                  min={1}
                  max={maxSeats - action.event.total_capacity}
                  step={1}
                  required
                />
              </label>
            </>
          ) : (
            <>
              <div className="form-row">
                <label>
                  Event code
                  <input
                    name="code"
                    defaultValue={event?.code}
                    maxLength={32}
                    required
                    pattern="[A-Za-z0-9][A-Za-z0-9_\u002D]{0,31}"
                  />
                </label>
                <label>
                  Event name
                  <input
                    name="title"
                    defaultValue={event?.title}
                    maxLength={160}
                    required
                  />
                </label>
              </div>
              <label>
                Description
                <textarea
                  name="description"
                  defaultValue={event?.description}
                  maxLength={4000}
                  rows={3}
                  required
                />
              </label>
              <div className="form-row">
                <label>
                  Venue
                  <input
                    name="venue"
                    defaultValue={event?.venue}
                    maxLength={160}
                    required
                  />
                </label>
                <label>
                  Category
                  <input
                    name="category"
                    defaultValue={event?.category}
                    maxLength={80}
                    required
                  />
                </label>
              </div>
              <div className="form-row">
                <label>
                  Start date and time
                  <input
                    type="datetime-local"
                    name="start"
                    defaultValue={
                      event ? localDateTime(event.starts_at) : undefined
                    }
                    required
                  />
                </label>
                <label>
                  Price
                  <input
                    name="price"
                    type="number"
                    min={0}
                    max="9999999999.99"
                    step=".01"
                    defaultValue={event?.price}
                    required
                  />
                </label>
              </div>
              {action.kind === "create" && (
                <label>
                  Total capacity
                  <input
                    name="capacity"
                    type="number"
                    min={1}
                    max={maxSeats}
                    step={1}
                    required
                  />
                </label>
              )}
            </>
          )}
          <div className="dialog-actions">
            <button
              type="button"
              className="button outline"
              disabled={mutation.isPending}
              onClick={close}
            >
              Cancel
            </button>
            <button className="button primary" disabled={mutation.isPending}>
              {mutation.isPending
                ? "Saving…"
                : action.kind === "seats"
                  ? "Add seats"
                  : "Save event"}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
