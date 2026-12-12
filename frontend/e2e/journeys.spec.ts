import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const password = "browser-test-password";
const jazz = "Browser Jazz Night";

async function credentials(page: Page, email: string, value = password) {
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(value);
}

function browserErrors(page: Page, expectRejectedLogin = false) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    if (
      expectRejectedLogin &&
      message.location().url.endsWith("/api/auth/login") &&
      message.text().includes("401")
    )
      return;
    errors.push(message.text());
  });
  return errors;
}

test("customer registers, filters events, books, and cancels", async ({
  page,
}) => {
  const errors = browserErrors(page, true);
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Less scrolling/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Find your VYBE" }).click();
  await credentials(page, "browser-customer@example.com");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("status")).toContainText("Account created");
  await credentials(page, "browser-customer@example.com", "wrong-password");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(/invalid/i);
  await credentials(page, "browser-customer@example.com");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/home$/);
  await page.goto("/my-bookings");
  await expect(page.getByText("No bookings on this page.")).toBeVisible();
  await page.getByRole("link", { name: "Discover events" }).click();
  await page.getByLabel("Event name").fill("Jazz");
  await page.getByLabel("Venue").fill("Test Hall");
  await page.getByLabel("Category").selectOption("Music");
  await page.getByRole("button", { name: "Search events" }).click();
  await page.getByRole("link", { name: jazz, exact: true }).click();
  const detail = page.url();
  await expect(page.getByText("4 seats left")).toBeVisible();
  await page.getByLabel("Ticket quantity").fill("2");
  await page.getByRole("button", { name: "Review booking" }).click();
  await expect(page.getByRole("dialog")).toContainText("24.70");
  await page.getByRole("button", { name: "Confirm booking" }).dblclick();
  await expect(page.getByText("Booking confirmed.")).toBeVisible();
  await expect(page.getByText("2 seats left")).toBeVisible();
  await page.getByRole("link", { name: "View my bookings" }).click();
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await page.getByRole("button", { name: "Confirm cancellation" }).click();
  await expect(page.getByText("Seats released")).toBeVisible();
  await page.goto(detail);
  await expect(page.getByText("4 seats left")).toBeVisible();
  await page.goto("/admin");
  await expect(page.getByText("Admin access required")).toBeVisible();
  expect(errors).toEqual([]);
});

test("administrator edits without shifting the start time and manages inventory", async ({
  page,
}) => {
  const errors = browserErrors(page);
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login$/);
  await credentials(page, "browser-admin@example.com");
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  await expect(page).toHaveURL(/\/admin$/);
  const listing = await page.request.get("/api/events");
  expect(listing.ok()).toBeTruthy();
  const events = await listing.json();
  const original = events.find(
    (item: { title: string }) => item.title === jazz,
  );
  expect(original).toBeDefined();
  await page.getByRole("button", { name: "Edit " + jazz }).click();
  await page.getByLabel("Description").fill("Updated in the browser.");
  await page.getByRole("button", { name: "Save event" }).click();
  await expect(page.getByRole("status")).toContainText("Event updated.");
  const updated = await page.request.get("/api/events/" + original.id);
  expect((await updated.json()).starts_at).toBe(original.starts_at);

  await page.getByRole("button", { name: "Create event" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Event code").fill("BROWSER-ADMIN");
  await dialog.getByLabel("Event name").fill("Browser Admin Event");
  await dialog.getByLabel("Description").fill("Created from the admin form.");
  await dialog.getByLabel("Venue").fill("Test Hall");
  await dialog.getByLabel("Category").fill("Comedy");
  const future = new Date(Date.now() + 60 * 86_400_000)
    .toISOString()
    .slice(0, 10);
  await dialog.getByLabel("Start date and time").fill(future + "T15:00");
  await dialog.getByLabel("Price").fill("24.50");
  await dialog.getByLabel("Total capacity").fill("8");
  await dialog.getByRole("button", { name: "Save event" }).click();
  await expect(page.getByRole("status")).toContainText("Event created.");
  await page
    .getByRole("button", { name: "Add seats to Browser Admin Event" })
    .click();
  await dialog.getByLabel("Seats to add").fill("3");
  await dialog.getByRole("button", { name: "Add seats", exact: true }).click();
  await expect(page.getByText("11 of 11 seats")).toBeVisible();
  await page
    .getByRole("button", { name: "Delete Browser Admin Event" })
    .click();
  await dialog.getByRole("button", { name: "Confirm deletion" }).click();
  await expect(page.getByRole("status")).toContainText("Event removed.");
  await expect(
    page.getByRole("row", { name: /Browser Admin Event/ }),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("mobile landing has working navigation, images, and accessible controls", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const errors = browserErrors(page);
  const badResponses: string[] = [];
  page.on("response", (response) => {
    if (response.status() >= 400) badResponses.push(response.url());
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(
    page.getByRole("link", { name: "Log in", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Close menu" }).click();
  await expect(
    page.getByRole("link", { name: jazz, exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await expect
    .poll(() =>
      page
        .locator('img[fetchpriority="high"]')
        .evaluateAll((images) =>
          images.every((image) => (image as HTMLImageElement).naturalWidth > 0),
        ),
    )
    .toBe(true);
  const accessibility = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(accessibility.violations).toEqual([]);
  expect(badResponses).toEqual([]);
  expect(errors).toEqual([]);
});
