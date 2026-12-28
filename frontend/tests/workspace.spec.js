import { test, expect } from "@playwright/test";

test("Admin can navigate the workspace on desktop and mobile", async ({ page }) => {
    test.skip(!process.env.DEVTRACK_ADMIN_PASSWORD, "Requires a local admin test account");
    await page.goto("/login");
    await page.getByLabel("Email address").fill("admin@devtrack.test");
    await page.getByLabel("Password", { exact: true }).fill(process.env.DEVTRACK_ADMIN_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Total Employees")).toBeVisible();
    const workspace = page.getByRole("navigation", { name: "Workspace" });
    const checkWidth = async () => {
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    };
    await checkWidth();
    await page.setViewportSize({ width: 375, height: 812 });
    await checkWidth();
    await workspace.getByText("Employees").click();
    await expect(page.getByRole("table")).toBeVisible();
    await page.getByRole("button", { name: "Add Employee" }).click();
    await checkWidth();
    await workspace.getByText("Projects").click();
    await expect(page.getByText("Loading projects...")).toHaveCount(0);
    await page.getByRole("button", { name: "Create Project", exact: true }).first().click();
    await checkWidth();
    const search = page.getByRole("searchbox", { name: "Search projects" });
    await search.fill("no-match-98f5abc");
    await expect(page.getByRole("status")).toContainText("No matching projects");
    await search.clear();
    const issues = page.getByText("View Issues").first();
    if (await issues.isVisible()) {
        await issues.click();
        await expect(page.getByText("Issue Tracking")).toBeVisible();
        await checkWidth();
        await expect(page.getByText("Loading issues...")).toHaveCount(0);
        const details = page.getByText("View Details").first();
        if (await details.isVisible()) {
            await details.click();
            await expect(page.getByRole("heading", { name: /Comments/ })).toBeVisible();
            await checkWidth();
        }
        const tabs = page.getByRole("navigation", { name: "Project" });
        await tabs.getByText("Team").click();
        await expect(page.getByText("Team Management")).toBeVisible();
        await checkWidth();
        await tabs.getByText("Activity").click();
        await expect(page.getByText("Project Progress")).toBeVisible();
        await checkWidth();
    }
    await page.getByRole("link", { name: "Notifications" }).click();
    await expect(page.getByText("Loading notifications...")).toHaveCount(0);
    await expect(page.getByText("Failed to fetch")).toHaveCount(0);
    await checkWidth();
});
