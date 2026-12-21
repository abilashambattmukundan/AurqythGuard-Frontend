import { expect, test } from "@playwright/test";

test("company can submit an application and safely retry a transient failure", async ({ page }) => {
  const submissionKeys: string[] = [];
  const submittedBodies: Array<Record<string, unknown>> = [];
  let submissionAttempts = 0;

  await page.route("**/identity/me**", (route) =>
    route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ title: "Unauthenticated" }) }),
  );
  await page.route("**/identity/refresh**", (route) =>
    route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ title: "No session" }) }),
  );
  await page.route("**/onboarding/plans**", (route) =>
    route.fulfill({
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
    }),
  );
  await page.route("**/onboarding/companies**", async (route) => {
    submissionAttempts += 1;
    submissionKeys.push(route.request().headers()["idempotency-key"] ?? "");
    submittedBodies.push(route.request().postDataJSON() as Record<string, unknown>);
    if (submissionAttempts === 1) {
      await route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ title: "Temporarily unavailable" }),
      });
      return;
    }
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
  await expect(page.getByRole("alert")).toContainText("We could not submit your registration", { timeout: 15000 });

  await page.getByRole("button", { name: "Submit registration" }).click();
  await expect(page.getByRole("heading", { name: "Verify your owner identity." })).toBeVisible();
  await expect(page.getByText("app-e2e-001")).toBeVisible();

  expect(submissionAttempts).toBe(2);
  expect(submissionKeys[0]).toBeTruthy();
  expect(submissionKeys[1]).toBe(submissionKeys[0]);
  expect(submittedBodies[0]).not.toHaveProperty("password");
  expect(submittedBodies[1]).not.toHaveProperty("password");
  expect(submittedBodies[1]).toMatchObject({
    companyName: "Example Field Services Pvt Ltd",
    industry: "Field services",
    ownerEmail: "alex@example.test",
    planId: "plan-starter",
    billingCycle: "Monthly",
  });
});

test("company onboarding exposes a recoverable plan-loading error", async ({ page }) => {
  await page.route("**/identity/me**", (route) =>
    route.fulfill({ status: 401, contentType: "application/json", body: "{}" }),
  );
  await page.route("**/identity/refresh**", (route) =>
    route.fulfill({ status: 401, contentType: "application/json", body: "{}" }),
  );
  await page.route("**/onboarding/plans**", (route) =>
    route.fulfill({ status: 503, contentType: "application/json", body: "{}" }),
  );

  await page.goto("/");
  await page.getByRole("button", { name: "Register your company" }).click();
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page.getByText("Plans could not be loaded. Try again later.")).toBeVisible({ timeout: 15000 });
});
