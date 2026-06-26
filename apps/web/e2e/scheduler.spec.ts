import { expect, test } from "@playwright/test";

test("schedules a message and cancels it from the queue", async ({ page }) => {
  const body = `Playwright check ${Date.now()}`;

  await page.goto("/");
  await page.getByPlaceholder("+1 (555) 000-0000").fill("+1 (555) 222-0148");
  await page.getByPlaceholder("Enter your message here...").fill(body);
  await page.getByRole("button", { name: "Schedule Message" }).click();

  const card = page.locator("article", { hasText: body });
  await expect(card).toBeVisible();
  await expect(card.getByText("Queued")).toBeVisible();

  await card.hover();
  await card.getByRole("button", { name: "Cancel message" }).click();
  await expect(card).toHaveCount(0);
});

test("dashboard renders stats and the message table", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("Total", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Send next now" })).toBeVisible();
});
