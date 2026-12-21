import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // Route the app's API prefix explicitly. Matching only a pathname suffix is
  // ambiguous with Vite's SPA fallback and can hide an unhandled request.
  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;

    if (path.endsWith("/identity/me")) {
      await route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
      return;
    }
    if (path.endsWith("/identity/refresh")) {
      await route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
      return;
    }
    if (path.endsWith("/onboarding/plans")) {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          items: [{
            id: "plan-starter",
            name: "Starter",
            description: "For growing field teams",
            currency: "INR",
            monthlyPrice: 1999,
            annualPrice: 19990,
            trialDays: 14,
          }],
        }),
      });
      return;
    }
    if (path.endsWith("/onboarding/companies")) {
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({ applicationId: "app-e2e-001" }),
      });
      return;
    }
    await route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ title: "Unmocked E2E API route", path }) });
  });
});

test("company can submit an application without collecting a password", async ({ page }) => {
  let submittedBody: Record<string, unknown> | undefined;
  await page.route("**/api/v1/onboarding/companies", async (route) => {
    submittedBody = route.request().postDataJSON() as Record<string, unknown>;
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify({ applicationId: "app-e2e-001" }),
    });
  });

  await page.goto("/");
  await page.getByRole("button", { name: "Register your company" }).click();

  await expect(page.getByRole("heading", { name: "Company details" })).toBeVisible();
  await page.getByLabel("Company legal name").fill("Example Field Services Pvt Ltd");
  await page.getByLabel("Industry").selectOption("Field services");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Choose a subscription" })).toBeVisible();
  await page.getByRole("radio", { name: /Starter/ }).check();
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Company owner" })).toBeVisible();
  await page.getByLabel("Owner full name").fill("Alex Morgan");
  await page.getByLabel("Work email").fill("alex@example.test");
  await page.getByLabel("Phone number").fill("+91 90000 00000");
  await page.getByRole("button", { name: "Continue" }).click();

  await expect(page.getByRole("heading", { name: "Review registration" })).toBeVisible();
  await page.getByRole("button", { name: "Submit registration" }).click();
  await expect(page.getByRole("heading", { name: "Verify your owner identity." })).toBeVisible();
  await expect(page.getByText("app-e2e-001")).toBeVisible();

  expect(submittedBody).toMatchObject({
    companyName: "Example Field Services Pvt Ltd",
    industry: "Field services",
    ownerEmail: "alex@example.test",
    planId: "plan-starter",
    billingCycle: "Monthly",
  });
  expect(submittedBody).not.toHaveProperty("password");
});

test("company onboarding exposes a recoverable plan-loading error", async ({ page }) => {
  await page.route("**/api/v1/onboarding/plans", (route) =>
    route.fulfill({ status: 503, contentType: "application/json", body: "{}" }),
  );

  await page.goto("/");
  await page.getByRole("button", { name: "Register your company" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Plans could not be loaded. Try again later.")).toBeVisible();
});
