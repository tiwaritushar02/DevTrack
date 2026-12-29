import { test, expect } from "@playwright/test";
import { createRequire } from "node:module";
import { createHmac, randomUUID } from "node:crypto";

const backend = createRequire(new URL("../../backend/package.json", import.meta.url));
const port = Number(process.env.TEST_MONGO_PORT);

test("project board persists drops, rolls back failures and isolates organisations", async ({ page, request }) => {
    test.skip(!port, "Set TEST_MONGO_PORT to a disposable local mongod port");
    process.env.JWT_SECRET = randomUUID();
    const mongoose = backend("mongoose");
    const express = backend("express");
    const app = express();
    process.env.GITHUB_WEBHOOK_SECRET = randomUUID();
    app.post("/api/github/webhook", express.raw({ type: "application/json" }), backend("./controllers/githubWebhook"));
    app.use(express.json());
    for (const route of ["auth", "user", "project", "notification"]) {
        app.use("/api/" + route + (route === "auth" ? "" : "s"), backend("./routes/" + route + "Routes"));
    }
    await mongoose.connect(`mongodb://127.0.0.1:${port}/board_test_${randomUUID()}`);
    const server = app.listen(0, "127.0.0.1");
    await new Promise(resolve => server.once("listening", resolve));
    const origin = "http://127.0.0.1:" + server.address().port;
    async function api(path, token, data, method = "POST", expected = 201) {
        const res = await request.fetch(origin + "/api" + path, {
            method, data, headers: { Authorization: "Bearer " + token }
        });
        expect(res.status(), path).toBe(expected);
        return res.json();
    }
    try {
        const password = randomUUID();
        const login = async email => (await api("/auth/login", null, { email, password }, "POST", 200)).token;
        async function register(organisationName) {
            const email = organisationName + "@example.test";
            await api("/auth/register", null, { organisationName, adminName: "Admin", email, password, confirmPassword: password });
            return login(email);
        }
        const admin = await register("Primary");
        const outsider = await register("Other");
        const employee = async (name, role) => (await api("/users", admin, {
            name, role, email: name + "@example.test", password
        })).user;
        const manager = await employee("Sam", "manager");
        const dev = await employee("Morgan", "developer");
        const other = await employee("Alex", "developer");
        const tester = await employee("Riley", "tester");
        const token = await login(dev.email);
        const path = "/projects/" + (await api("/projects", admin, { name: "Test", managerId: manager._id })).project._id;
        for (const user of [dev, other, tester]) await api(path + "/members", admin, { userId: user._id });
        const issue = (await api(path + "/issues", admin, { title: "Fix export", priority: "high" })).issue;
        const item = path + "/issues/" + issue._id;
        await api(item + "/assign", admin, { assignedTo: dev._id }, "PATCH", 200);
        const patch = (actor, status, code) => api(item + "/status", actor, { status }, "PATCH", code);
        await api(path + "/issues?view=board", outsider, undefined, "GET", 404);
        const foreignEmail = "foreign@example.test";
        await api("/users", outsider, { name: "Taylor", role: "developer", email: foreignEmail, password });
        await patch(await login(foreignEmail), "in_progress", 404);
        await patch(outsider, "in_progress", 403);
        await patch(admin, "in_progress", 403);
        await patch(await login(other.email), "in_progress", 403);
        await patch(token, "closed", 400);
        await patch(await login(tester.email), "closed", 400);

        await page.routeWebSocket("**/socket.io/**", ws => ws.close());
        await page.addInitScript(value => sessionStorage.setItem("devtrack_token", value), token);
        let fail = false;
        const conflict = Promise.withResolvers();
        await page.route("**/api/**", async route => {
            const url = new URL(route.request().url());
            if (fail && url.pathname.endsWith("/status")) {
                await conflict.promise;
                await route.fulfill({ status: 409, json: { message: "Simulated conflict" } });
                return;
            }
            const response = await route.fetch({ url: origin + url.pathname + url.search });
            await route.fulfill({ response });
        });
        await page.setViewportSize({ width: 1600, height: 920 });
        await page.goto(path + "/board");
        const column = id => page.locator(`[data-status="${id}"]`);
        const card = page.locator(".kb-column article");
        await expect(card).toContainText("Morgan");
        await expect(card).toContainText("high");
        await expect(card).toContainText("bug");
        async function drag(status) {
            const source = await card.locator("header").boundingBox();
            const target = await column(status).boundingBox();
            await page.mouse.move(source.x + 12, source.y + 6);
            await page.mouse.down();
            await page.mouse.move(source.x + 24, source.y + 6);
            await page.mouse.move(target.x + 50, target.y + 80, { steps: 15 });
            await page.mouse.up();
        }
        await drag("closed");
        await expect(page.getByRole("alert")).toContainText("Cannot move");
        await expect(column("open")).toContainText("Fix export");
        await drag("in_progress");
        await expect(column("in_progress")).toContainText("Fix export");
        await expect(card.locator("select")).toBeVisible();
        await page.reload();
        await expect(column("in_progress")).toContainText("Fix export");
        fail = true;
        await drag("resolved");
        await expect(column("resolved")).toContainText("Saving");
        conflict.resolve();
        await expect(page.getByRole("alert")).toContainText("Simulated conflict");
        await expect(column("in_progress")).toContainText("Fix export");
        await page.getByRole("link", { name: "Issues", exact: true }).click();
        await expect(page.getByText("Fix export", { exact: true })).toBeVisible();
        await page.goto(item);
        const history = page.getByRole("region", { name: "Issue activity" });
        await expect(history).toContainText("Status changed from open to in progress");
        await expect(history).toContainText("Assigned to Morgan");
        for (let i = 0; i < 7; i++) await api(item + "/comments", token, { content: "Note " + i });
        await page.getByPlaceholder("Write a comment...").fill("Latest note");
        await page.getByRole("button", { name: "Add Comment" }).click();
        await expect(history).toContainText("Latest note");
        await history.getByRole("button", { name: "Older" }).click();
        await expect(history).toContainText("Created “Fix export”");
        await history.getByRole("button", { name: "Newer" }).click();
        await expect(history).toContainText("Latest note");
        let failReport = true;
        await page.route("**/api/projects/*/analytics*", async route => {
            if (failReport) {
                return route.fulfill({ status: 500, json: { message: "Report unavailable" } });
            }
            return route.fallback();
        });
        await backend("./models/github").Connection.create({
            projectId: issue.projectId, organisationId: issue.organisationId, connectedBy: manager._id,
            installationId: 123, repositoryId: 456, fullName: "demo/test"
        });
        const payload = JSON.stringify({ installation: { id: 123 }, repository: { id: 456 },
            ref: "refs/heads/export", commits: [{ id: "b".repeat(40), message: "Fix " + issue.issueKey }] });
        const signature = createHmac("sha256", process.env.GITHUB_WEBHOOK_SECRET).update(payload).digest("hex");
        const delivered = await request.post(origin + "/api/github/webhook", { data: payload, headers: {
            "Content-Type": "application/json", "X-GitHub-Delivery": randomUUID(),
            "X-GitHub-Event": "push", "X-Hub-Signature-256": "sha256=" + signature
        } });
        expect(delivered.status()).toBe(200);
        await page.getByText("Refresh links").click();
        const github = page.getByRole("region", { name: "GitHub development" });
        await expect(github).toContainText("Fix " + issue.issueKey);
        await expect(github.getByRole("link", { name: "export", exact: true })).toBeVisible();
        await page.getByRole("link", { name: "Analytics" }).click();
        await expect(page.getByRole("alert")).toContainText("Report unavailable");
        failReport = false;
        await page.getByRole("button", { name: "Retry" }).click();
        await expect(page.locator(".pa-stats")).toContainText("In progress");
        await expect(page.locator(".pa-table")).toContainText("Morgan");
        await expect(page.locator(".pa .recharts-wrapper")).toHaveCount(3);
        await page.getByRole("button", { name: "Monthly" }).click();
        await expect(page.getByRole("button", { name: "Monthly" })).toHaveAttribute("aria-pressed", "true");
        await page.setViewportSize({ width: 375, height: 812 });
        await expect.poll(() => page.locator(".pa .recharts-surface").first()
            .evaluate(svg => svg.getBoundingClientRect().width)).toBeLessThan(345);
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
        await page.getByLabel("To", { exact: true }).fill("2000-01-01");
        await page.getByRole("button", { name: "Apply" }).click();
        await expect(page.getByText(/No issues created or resolved/)).toBeVisible();
        await page.getByRole("button", { name: "All time" }).click();
        await expect(page.locator(".pa-table")).toContainText("Morgan");
        const another = (await api("/projects", admin, { name: "Second project", managerId: manager._id })).project;
        await api("/projects/" + another._id + "/members", admin, { userId: dev._id });
        await page.reload();
        await page.getByRole("combobox", { name: "Project" }).selectOption(another._id);
        await expect(page.getByText(/No issues created or resolved/)).toBeVisible();
        await page.getByRole("combobox", { name: "Project" }).selectOption(path.split("/").pop());
        await expect(page.locator(".pa-table")).toContainText("Morgan");
    } finally {
        server.close();
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    }
});
