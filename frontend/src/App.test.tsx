import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import App from "./App";

const show = {
  id: "event-1",
  code: "JAZZ",
  title: "City Jazz",
  description: "A live quartet.",
  category: "Music",
  venue: "Central Hall",
  starts_at: "2099-03-01T18:00:00Z",
  price: "25.50",
  total_capacity: 8,
  available_seats: 4,
};
const booking = {
  id: "booking-1",
  event_id: show.id,
  event_title: show.title,
  event_starts_at: show.starts_at,
  quantity: 2,
  total_price: "51.00",
  unit_price: "25.50",
  status: "confirmed",
  created_at: "2026-01-01T00:00:00Z",
  cancelled_at: null,
};

let role = "user";

// jsdom does not implement the native dialog methods used by real browsers.
if (!HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close = function () {
    this.removeAttribute("open");
  };
}

const request = vi.fn(
  async (input: RequestInfo | URL, options?: RequestInit) => {
    const url = new URL(String(input), "http://localhost");
    let data: unknown = [show];
    if (url.pathname === "/api/auth/login")
      data = { access_token: "test-token", token_type: "bearer" };
    if (url.pathname === "/api/auth/me")
      data = { id: "user-1", email: "member@example.com", role };
    if (url.pathname === "/api/events/event-1") data = show;
    if (url.pathname.endsWith("/book")) data = booking;
    if (url.pathname === "/api/bookings/me") data = [booking];
    if (url.pathname.endsWith("/cancel"))
      data = { ...booking, status: "cancelled" };
    if (url.pathname === "/api/events" && options?.method === "POST")
      data = show;
    return Response.json(data);
  },
);

beforeEach(() => {
  vi.stubGlobal("fetch", request);
  request.mockClear();
  sessionStorage.clear();
  role = "user";
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function open(path: string, authenticated = false) {
  if (authenticated) sessionStorage.setItem("vybe.accessToken", "test-token");
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

test("landing page presents the welcome message and routes the registration CTA", async () => {
  open("/");
  expect(
    screen.getByRole("heading", { name: /less scrolling.*more living/i }),
  ).toBeTruthy();
  fireEvent.click(screen.getByRole("link", { name: "Find your VYBE" }));
  expect(
    await screen.findByRole("heading", { name: /join vybe/i }),
  ).toBeTruthy();
});

test("a signed-out visitor is redirected and can sign in to discover events", async () => {
  open("/home");
  fireEvent.change(await screen.findByLabelText("Email address"), {
    target: { value: "member@example.com" },
  });
  fireEvent.change(screen.getByLabelText("Password", { selector: "input" }), {
    target: { value: "test-only password" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Log in" }));
  expect(
    await screen.findByRole("heading", { name: "City Jazz" }),
  ).toBeTruthy();
  expect(
    request.mock.calls.some(([url]) => String(url).includes("/api/auth/me")),
  ).toBe(true);
});

test("registration calls the backend and redirects to login", async () => {
  open("/register");
  fireEvent.change(screen.getByLabelText("Email address"), {
    target: { value: "member@example.com" },
  });
  fireEvent.change(screen.getByLabelText("Password", { selector: "input" }), {
    target: { value: "test-only password" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Create account" }));
  expect(await screen.findByText(/account created/i)).toBeTruthy();
  expect(
    request.mock.calls.some(([url]) => String(url).endsWith("/register")),
  ).toBe(true);
});

test("event filters are sent to backend search and can be cleared", async () => {
  open("/home", true);
  fireEvent.change(await screen.findByLabelText("Event name"), {
    target: { value: "Jazz" },
  });
  fireEvent.change(screen.getByLabelText("Venue"), {
    target: { value: "Central Hall" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Search events" }));
  await waitFor(() =>
    expect(
      request.mock.calls.some(([url]) =>
        String(url).includes("q=Jazz&venue=Central+Hall"),
      ),
    ).toBe(true),
  );
  fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
  expect((screen.getByLabelText("Event name") as HTMLInputElement).value).toBe(
    "",
  );
});

test("direct event navigation loads the event and books the confirmed quantity", async () => {
  open("/events/event-1", true);
  expect(
    await screen.findByRole("heading", { name: "City Jazz" }),
  ).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Ticket quantity"), {
    target: { value: "2" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Review booking" }));
  fireEvent.click(
    await screen.findByRole("button", { name: "Confirm booking" }),
  );
  expect(await screen.findByText(/booking confirmed/i)).toBeTruthy();
  expect(
    request.mock.calls.find(([url]) => String(url).endsWith("/book"))?.[1]
      ?.body,
  ).toBe('{"quantity":2}');
});

test("cancels an owned booking only after confirmation", async () => {
  open("/my-bookings", true);
  fireEvent.click(
    await screen.findByRole("button", { name: "Cancel booking" }),
  );
  expect(
    request.mock.calls.some(([url]) => String(url).endsWith("/cancel")),
  ).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Confirm cancellation" }));
  await waitFor(() =>
    expect(
      request.mock.calls.some(([url]) => String(url).endsWith("/cancel")),
    ).toBe(true),
  );
});

test("admin routes reject regular users and allow event creation for administrators", async () => {
  open("/admin", true);
  expect(
    await screen.findByRole("heading", { name: /admin access required/i }),
  ).toBeTruthy();
  cleanup();
  role = "admin";
  open("/admin", true);
  fireEvent.click(await screen.findByRole("button", { name: "Create event" }));
  const dialog = within(
    await screen.findByRole("dialog", { name: "Create event" }),
  );
  const fields = {
    "Event code": "LATE",
    "Event name": "Late Show",
    Description: "Live music",
    Venue: "Hall",
    Category: "Music",
    "Start date and time": "2099-03-01T18:00",
    Price: "12",
    "Total capacity": "8",
  };
  for (const [label, value] of Object.entries(fields))
    fireEvent.change(dialog.getByLabelText(label), { target: { value } });
  fireEvent.click(dialog.getByRole("button", { name: "Save event" }));
  await waitFor(() =>
    expect(
      request.mock.calls.some(
        ([url, args]) =>
          String(url) === "/api/events" && args?.method === "POST",
      ),
    ).toBe(true),
  );
});

test("landing announces loading, sanitizes an API error, and retries to an empty state", async () => {
  let resolveResponse!: (response: Response) => void;
  const response = new Promise<Response>((resolve) => {
    resolveResponse = resolve;
  });
  request.mockImplementationOnce(() => response);
  open("/");
  expect(screen.getByRole("status", { name: "Loading" })).toBeTruthy();
  resolveResponse(
    Response.json({ detail: "private server detail" }, { status: 503 }),
  );
  expect((await screen.findByRole("alert")).textContent).toContain(
    "VYBE is temporarily unavailable.",
  );
  expect(screen.queryByText("private server detail")).toBeNull();
  request.mockResolvedValueOnce(Response.json([]));
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText(/no upcoming experiences yet/i)).toBeTruthy();
});

test("editing event details preserves the original start instant", async () => {
  role = "admin";
  request.mockImplementationOnce(async () =>
    Response.json({ id: "user-1", email: "member@example.com", role }),
  );
  const startsAt = "2099-03-01T18:00:37.123456Z";
  request.mockResolvedValueOnce(
    Response.json([{ ...show, starts_at: startsAt }]),
  );
  open("/admin", true);
  fireEvent.click(
    await screen.findByRole("button", { name: "Edit City Jazz" }),
  );
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.change(dialog.getByLabelText("Description"), {
    target: { value: "Updated description." },
  });
  fireEvent.click(dialog.getByRole("button", { name: "Save event" }));
  await waitFor(() => {
    const update = request.mock.calls.find(
      ([, options]) => options?.method === "PUT",
    );
    expect(JSON.parse(String(update?.[1]?.body)).starts_at).toBe(startsAt);
  });
});
