import { expect, test } from "@playwright/test";

async function openCompanyOnboarding(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.getByRole("button", { name: "Register your company" }).click();
  await expect(page.getByRole("heading", { name: "Company details" })).toBeVisible();
}

test("company can submit an application without collecting a password", async ({ page }) => {
  let submittedBody: Record<string, unknown> | undefined;
  let submissionAttempts = 0;
  const apiRequests: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/api/v1/")) apiRequests.push(`${request.method()} ${new URL(request.url()).pathname}`);
  });

  await page.route("**/api/v1/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    console.log("ONBOARDING API MOCK:", route.request().method(), pathname);
    if (pathname.endsWith("/identity/me") || pathname.endsWith("/identity/refresh")) {
      await route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
      return;
    }
    if (pathname.endsWith("/onboarding/plans")) {
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ items: [{ id: "plan-starter", name: "Starter", description: "For growing field teams", currency: "INR", monthlyPrice: 1999, annualPrice: 19990, trialDays: 14 }] }) });
      return;
    }
    if (pathname.endsWith("/onboarding/companies")) {
      submissionAttempts += 1;
      submittedBody = route.request().postDataJSON() as Record<string, unknown>;
      console.log("ONBOARDING SUBMISSION BODY:", JSON.stringify(submittedBody));
      await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ applicationId: "app-e2e-001" }) });
      return;
    }
    await route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ title: "Unexpected API request", path: pathname }) });
  });

  await openCompanyOnboarding(page);
  await page.getByLabel("Company legal name").fill("Example Field Services Pvt Ltd");
  await page.getByLabel("Industry").selectOption("Field services");
  await page.locator(".onboarding-actions button.auth-submit").click();

  await expect(page.getByRole("heading", { name: "Choose a subscription" })).toBeVisible();
  await expect(page.getByRole("radio", { name: /Starter/ })).toBeVisible();
  await page.getByRole("radio", { name: /Starter/ }).check();
  await page.locator(".onboarding-actions button.auth-submit").click();

  await expect(page.getByRole("heading", { name: "Company owner" })).toBeVisible();
  await page.getByLabel("Owner full name").fill("Alex Morgan");
  await page.getByLabel("Work email").fill("alex@example.test");
  await page.getByLabel("Phone number").fill("+91 90000 00000");
  await page.locator(".onboarding-actions button.auth-submit").click();
  await expect(page.getByRole("heading", { name: "Review registration" })).toBeVisible();
  expect(submissionAttempts).toBe(0);

  await page.locator(".onboarding-actions button[type='submit']").click();
  await expect.poll(() => submissionAttempts, { timeout: 5000 }).toBe(1);
  await expect(page.getByRole("heading", { name: "Verify your owner identity." })).toBeVisible();
  await expect(page.getByText("app-e2e-001")).toBeVisible();

  expect(apiRequests).toContain("POST /api/v1/onboarding/companies");
  expect(submittedBody).toMatchObject({ companyName: "Example Field Services Pvt Ltd", industry: "Field services", ownerEmail: "alex@example.test", planId: "plan-starter", billingCycle: "Monthly" });
  expect(submittedBody).not.toHaveProperty("password");
});

test("company onboarding exposes a recoverable plan-loading error", async ({ page }) => {
  await page.route("**/api/v1/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.endsWith("/identity/me") || pathname.endsWith("/identity/refresh")) {
      await route.fulfill({ status: 401, contentType: "application/json", body: "{}" });
      return;
    }
    if (pathname.endsWith("/onboarding/plans")) {
      await route.fulfill({ status: 503, contentType: "application/json", body: "{}" });
      return;
    }
    await route.fulfill({ status: 404, contentType: "application/json", body: "{}" });
  });

  await openCompanyOnboarding(page);
  await page.getByLabel("Company legal name").fill("Example Field Services Pvt Ltd");
  await page.getByLabel("Industry").selectOption("Field services");
  await page.locator(".onboarding-actions button.auth-submit").click();
  await expect(page.getByRole("heading", { name: "Choose a subscription" })).toBeVisible();
  await expect(page.getByText("Plans could not be loaded. Try again later.")).toBeVisible();
});
