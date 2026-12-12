import type {
  Booking,
  BookingHistory,
  Credentials,
  EventFields,
  EventInput,
  Experience,
  Filters,
  User,
} from "./contracts";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(
  path: string,
  options: {
    method?: string;
    token?: string;
    body?: unknown;
    signal?: AbortSignal;
  } = {},
): Promise<T> {
  const { method, token, body, signal } = options;
  const headers = new Headers({ Accept: "application/json" });
  if (token) headers.set("Authorization", "Bearer " + token);
  if (body !== undefined) headers.set("Content-Type", "application/json");
  const response = await fetch(path, {
    method,
    headers,
    signal,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const detail = payload?.detail;
    const message =
      response.status >= 500
        ? "VYBE is temporarily unavailable. Please try again."
        : typeof detail === "string"
          ? detail
          : Array.isArray(detail)
            ? detail
                .map(
                  (item) =>
                    String(item.loc?.at(-1) ?? "Input").replaceAll("_", " ") +
                    ": " +
                    item.msg,
                )
                .join(". ")
            : "This request could not be completed.";
    throw new ApiError(response.status, message);
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export const emptyFilters: Filters = {
  q: "",
  venue: "",
  category: "",
  date_from: "",
  date_to: "",
  min_price: "",
  max_price: "",
};
export const pageSize = 9;
export const eventKeys = {
  all: ["events"] as const,
  detail: (id: string) => ["events", "detail", id] as const,
};
export const bookingKey = ["bookings"] as const;

export const api = {
  login: (body: Credentials) =>
    call<{ access_token: string }>("/api/auth/login", { method: "POST", body }),
  register: (body: Credentials) =>
    call<User>("/api/auth/register", { method: "POST", body }),
  me: (token: string, signal?: AbortSignal) =>
    call<User>("/api/auth/me", { token, signal }),
  events: (
    filters: Filters,
    page: number,
    signal?: AbortSignal,
    token?: string,
    limit = pageSize,
  ) => {
    const params = new URLSearchParams();
    for (const [key, input] of Object.entries(filters)) {
      if (!input.trim()) continue;
      const localTime = key === "date_from" ? "T00:00:00" : "T23:59:59.999";
      params.set(
        key,
        key.startsWith("date_")
          ? new Date(input + localTime).toISOString()
          : input.trim(),
      );
    }
    const path = token
      ? "/api/events/admin"
      : params.size
        ? "/api/events/search"
        : "/api/events";
    params.set("limit", String(limit));
    params.set("offset", String(page * limit));
    return call<Experience[]>(path + "?" + params, { token, signal });
  },
  event: (id: string, signal?: AbortSignal) =>
    call<Experience>("/api/events/" + encodeURIComponent(id), { signal }),
  book: (token: string, id: string, quantity: number) =>
    call<Booking>("/api/events/" + encodeURIComponent(id) + "/book", {
      token,
      method: "POST",
      body: { quantity },
    }),
  bookings: (token: string, page: number, signal?: AbortSignal) =>
    call<BookingHistory[]>(
      "/api/bookings/me?limit=" + pageSize + "&offset=" + page * pageSize,
      { token, signal },
    ),
  cancel: (token: string, id: string) =>
    call<Booking>("/api/bookings/" + encodeURIComponent(id) + "/cancel", {
      token,
      method: "POST",
    }),
  create: (token: string, body: EventInput) =>
    call<Experience>("/api/events", { token, method: "POST", body }),
  edit: (token: string, id: string, body: EventFields) =>
    call<Experience>("/api/events/" + encodeURIComponent(id), {
      token,
      method: "PUT",
      body,
    }),
  delete: (token: string, id: string) =>
    call<void>("/api/events/" + encodeURIComponent(id), {
      token,
      method: "DELETE",
    }),
  seats: (token: string, id: string, quantity: number) =>
    call<Experience>("/api/events/" + encodeURIComponent(id) + "/add-seats", {
      token,
      method: "POST",
      body: { quantity },
    }),
};
