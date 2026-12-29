import { test, expect } from "@playwright/test";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { io } from "socket.io-client";

const backend = createRequire(new URL("../../backend/package.json", import.meta.url));
const port = Number(process.env.TEST_MONGO_PORT);

test("private live inbox, offline delivery, reconnect and read synchronisation", async ({ page, request }) => {
    test.skip(!port, "Set TEST_MONGO_PORT for a disposable local MongoDB");
    test.setTimeout(60000);
    const mongoose = backend("mongoose");
    const express = backend("express");
    const app = express();
    const server = createServer(app);
    const clients = [];
    const { createServer: vite } = await import("vite");
    process.env.JWT_SECRET = randomUUID();
    await mongoose.connect(`mongodb://127.0.0.1:${port}/inbox_test_${randomUUID()}`);
    let ui, sockets;
    try {
        await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
        const apiOrigin = "http://127.0.0.1:" + server.address().port;
        ui = await vite({
            server: { host: "127.0.0.1", port: 0, hmr: false },
            define: { "import.meta.env.VITE_API_URL": JSON.stringify(apiOrigin + "/api") }
        });
        await ui.listen();
        const origin = "http://127.0.0.1:" + ui.httpServer.address().port;
        app.use(backend("cors")({ origin }));
        app.use(express.json());
        sockets = backend("./utils/socket").attachSocket(server, app, origin);
        for (const route of ["auth", "user", "project", "notification"]) {
            app.use("/api/" + route + (route === "auth" ? "" : "s"), backend("./routes/" + route + "Routes"));
        }
        async function api(path, token, data, method = "POST", expected = 201) {
            const response = await request.fetch(apiOrigin + "/api" + path, {
                method, data, headers: { Authorization: "Bearer " + token }
            });
            expect(response.status(), path).toBe(expected);
            return response.json();
        }
        async function connect(token, expected = "connect", from = origin) {
            const socket = io(apiOrigin, {
                auth: { token }, transports: ["websocket"], reconnection: false,
                extraHeaders: { Origin: from }, forceNew: true, autoConnect: false
            });
            clients.push(socket);
            const result = new Promise(resolve => {
                socket.once("connect", () => resolve("connect"));
                socket.once("connect_error", () => resolve("connect_error"));
            });
            socket.connect();
            expect(await result).toBe(expected);
            return socket;
        }
        const password = randomUUID();
        const login = email => api("/auth/login", null, { email, password }, "POST", 200);
        const inbox = token => api("/notifications", token, undefined, "GET", 200);
        async function workspace(name) {
            const email = name + "@example.test";
            await api("/auth/register", null, { organisationName: name, adminName: name, email, password, confirmPassword: password });
            return (await login(email)).token;
        }
        const admin = await workspace("Team");
        const foreign = await workspace("Other");
        const employee = async role => (await api("/users", admin, {
            name: role, role, email: role + "@example.test", password
        })).user;
        const dev = await employee("developer");
        const manager = await employee("manager");
        const tester = await employee("tester");
        const { token } = await login(dev.email);
        await connect(undefined, "connect_error");
        await connect("invalid", "connect_error");
        const expired = backend("jsonwebtoken").sign({ sub: dev._id }, process.env.JWT_SECRET, { expiresIn: -1 });
        await connect(expired, "connect_error");
        await connect(token, "connect_error", "https://untrusted.invalid");
        const outsider = await connect(foreign);
        let leaks = 0;
        outsider.on("notifications:changed", () => leaks++);
        const project = (await api("/projects", admin, { name: "Release", managerId: manager._id })).project;
        const path = "/projects/" + project._id;
        await api(path + "/members", admin, { userId: dev._id });
        await api(path + "/members", admin, { userId: tester._id });
        expect((await inbox(token)).unreadCount).toBe(1);
        await page.addInitScript(value => sessionStorage.setItem("devtrack_token", value), token);
        await page.goto(origin + "/notifications");
        const badge = page.locator(".dt-bell span");
        await expect(badge).toHaveText("1");
        await expect(page.getByText(/You were added/)).toBeVisible();
        await expect.poll(() => sockets.sockets.sockets.size).toBe(2);
        const issue = (await api(path + "/issues", admin, { title: "Export" })).issue;
        const item = path + "/issues/" + issue._id;
        await api(item + "/assign", admin, { assignedTo: dev._id }, "PATCH", 200);
        await expect(badge).toHaveText("2");
        const testerToken = (await login(tester.email)).token;
        const unrelated = await connect(testerToken);
        let unrelatedEvents = 0;
        unrelated.on("notifications:changed", () => unrelatedEvents++);
        const session = await connect(token);
        let updates = 0;
        session.on("notifications:changed", () => updates++);
        await api(item + "/comments", admin, { content: "Please check" });
        await expect(badge).toHaveText("3");
        expect(updates).toBe(1);
        const latest = (await inbox(token)).notifications[0];
        await api("/notifications/" + latest._id + "/read", foreign, {}, "PATCH", 404);
        await api("/notifications/" + latest._id + "/read", testerToken, {}, "PATCH", 404);
        await page.getByRole("button", { name: "Mark as Read", exact: true }).first().click();
        await expect(badge).toHaveText("2");
        expect(updates).toBe(2);
        await page.getByText("Mark All as Read").click();
        await expect(badge).toHaveCount(0);
        expect((await inbox(token)).unreadCount).toBe(0);
        expect((await inbox((await login(manager.email)).token)).unreadCount).toBe(1);
        await api(item + "/status", token, { status: "in_progress" }, "PATCH", 200);
        expect((await inbox(admin)).notifications[0].message).toContain("in_progress");
        expect((await inbox(token)).unreadCount).toBe(0);

        // Drop the browser's transport, then write while its reconnect is pending.
        expect(unrelatedEvents).toBe(0);
        unrelated.disconnect();
        session.disconnect();
        await expect.poll(() => sockets.sockets.sockets.size).toBe(2);
        const browser = [...sockets.sockets.sockets.values()].find(s => s.id !== outsider.id);
        browser.conn.close();
        await api(item + "/comments", admin, { content: "During reconnect" });
        await expect(badge).toHaveText("1", { timeout: 10000 });
        await expect(page.locator(".notification")).toHaveCount(4);
        await api(path + "/members/" + tester._id, admin, undefined, "DELETE", 200);
        const testerInbox = await inbox(testerToken);
        expect(testerInbox.notifications[0].message).toContain("removed from");
        expect(testerInbox.notifications).toHaveLength(2);
        expect(leaks).toBe(0);
        expect((await inbox(foreign)).unreadCount).toBe(0);
        await backend("./models/userModel").updateOne({ _id: dev._id }, { $inc: { authVersion: 1 } });
        await connect(token, "connect_error");
        await api("/notifications", token, undefined, "GET", 401);
    } finally {
        for (const client of clients) client.disconnect();
        await page.close();
        await sockets?.close();
        server.close();
        await ui?.close();
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    }
});
