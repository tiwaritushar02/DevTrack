import { test, expect } from "@playwright/test";

test("Unauthenticated user cannot access dashboard", async ({ page }) => {

    await page.goto("/admin/dashboard");

    await expect(page).toHaveURL(/\/login\/?$/);

});


test("Invalid credentials are rejected", async ({ page }) => {

    await page.goto("/login");

    await page.locator('input[type="email"]')
        .fill("invalid@example.com");

    await page.locator('input[type="password"]')
        .fill("WrongPassword123");

    await page.getByRole("button", {
        name: "Sign in",
        exact: true
    }).click();

    await expect(
        page.getByText("Invalid credentials")
    ).toBeVisible();

});


test("Admin can login and restore session", async ({ page }) => {

    const password = process.env.DEVTRACK_ADMIN_PASSWORD;

    if (!password) {
        throw new Error("Set DEVTRACK_ADMIN_PASSWORD first");
    }

    await page.goto("/login");

    await page.locator('input[type="email"]')
        .fill("admin@devtrack.test");

    await page.locator('input[type="password"]')
        .fill(password);

    await page.getByRole("button", {
        name: "Sign in",
        exact: true
    }).click();

    await expect(page).toHaveURL(/\/admin\/dashboard\/?$/);

    await page.reload();

    await expect(page.getByRole("button", { name: "Logout" })).toBeVisible();
    await expect(page).toHaveURL(/\/admin\/dashboard\/?$/);

});


test("Signed-out users can open a reset link", async ({ page }) => {
    await page.goto("/reset-password#token=test-token");
    await expect(page.getByRole("heading", { name: "Reset Password", exact: true })).toBeVisible();
});

test("Forgot password page is accessible", async ({ page }) => {

    await page.goto("/login");

    await page.getByRole("link", {
        name: /forgot password/i
    }).click();

    await expect(page).toHaveURL(/\/forgot-password\/?$/);

    await expect(
        page.getByRole("heading", {
            name: "Forgot Password",
            exact: true
        })
    ).toBeVisible();

});
