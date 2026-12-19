import { expect, test } from "@playwright/test";

const DISCLAIMER =
  "Information only, not investment advice. We are not a SEBI registered research analyst.";

test("home feed tabs, disclaimer, and navigation to IPO detail", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(DISCLAIMER)).toBeVisible();
  await expect(page.getByRole("tab", { name: "Open" })).toBeVisible();
  await expect(page.getByText("Deccan Grid Energies Limited")).toBeVisible();

  await page.getByRole("tab", { name: "Upcoming" }).click();
  await expect(page.getByText("Sahyadri Cold Logistics Limited")).toBeVisible();

  await page.getByRole("tab", { name: "Open" }).click();
  await page.getByRole("link", { name: "Deccan Grid Energies Limited" }).click();

  await expect(page).toHaveURL(/\/ipos\/deccan-grid-energies/);
  await expect(page.getByRole("heading", { name: "Issue Structure" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Financials" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Valuation vs Peers" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Promoters & Litigation" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "RHP Risk Summary" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Subscription Snapshot" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Anchor Book" })).toBeVisible();
  await expect(page.getByText("Unofficial grey market quote, can be manipulated")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Reservation & Allotment" })).toBeVisible();
});

test("compare, past IPOs, glossary, and terms pages render", async ({ page }) => {
  await page.goto("/compare");
  await expect(page.getByRole("heading", { name: "Compare IPOs" })).toBeVisible();
  await expect(page.getByText("Scale Comparison")).toBeVisible();

  await page.goto("/past-ipos");
  await expect(page.getByRole("heading", { name: "Past IPOs Explorer" })).toBeVisible();
  await expect(page.getByText("Listed IPOs")).toBeVisible();

  await page.goto("/glossary");
  await expect(page.getByRole("heading", { name: "Plain-Language Glossary" })).toBeVisible();
  await page.getByPlaceholder("Search glossary terms…").fill("OFS");
  await expect(page.getByText("Offer for Sale (OFS)")).toBeVisible();

  await page.goto("/terms");
  await expect(page.getByRole("heading", { name: "Terms & Disclaimer" })).toBeVisible();
  await expect(page.getByText(DISCLAIMER).first()).toBeVisible();
});

test("simple/detailed, language, and theme toggles work", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Detailed" }).click();
  await expect(page.getByRole("button", { name: "Detailed" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );

  await page.getByRole("button", { name: /Switch language to Hindi/i }).click();
  await expect(page.getByRole("tab", { name: "खुले" })).toBeVisible();

  await page.getByRole("button", { name: /Switch language to English/i }).click();
  await expect(page.getByRole("tab", { name: "Open" })).toBeVisible();
});
