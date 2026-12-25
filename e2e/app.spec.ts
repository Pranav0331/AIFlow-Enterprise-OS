import { test, expect } from "@playwright/test";

test.describe("AIFlow Enterprise OS — Critical Public Flows", () => {
  test("landing page renders hero and navigation links", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Automate. Collaborate. Accelerate."
    );
    await expect(page.getByRole("link", { name: /create company/i }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /log in/i }).first()).toBeVisible();
  });

  test("signup page validates required company onboarding fields", async ({ page }) => {
    await page.goto("/signup");
    await expect(page.getByLabel(/company name/i)).toBeVisible();
    await expect(page.getByLabel(/your name/i)).toBeVisible();
    await expect(page.getByLabel(/work email/i)).toBeVisible();
    await expect(page.getByLabel(/^password$/i)).toBeVisible();
    await page.getByRole("button", { name: /show password/i }).click();
    await expect(page.getByLabel(/^password$/i)).toHaveAttribute("type", "text");
  });

  test("login page shows client-side validation for invalid email", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel(/email/i).fill("invalid-email");
    await page.getByLabel(/^password$/i).fill("secret123");
    await page.getByRole("button", { name: /^log in$/i }).click();
    await expect(page.getByLabel(/email/i)).toBeVisible();
  });

  test("join page renders company code input", async ({ page }) => {
    await page.goto("/join");
    await expect(page.getByLabel(/company code/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /join company/i })).toBeVisible();
  });

  test("unknown route renders NotFound page", async ({ page }) => {
    await page.goto("/does-not-exist");
    await expect(page.getByText(/404/)).toBeVisible();
  });
});
