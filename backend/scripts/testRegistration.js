// Run against a disposable local MongoDB. Never load the application's .env.
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const express = require("express");
const mongoose = require("mongoose");
const Organisation = require("../models/organisationModel");
const User = require("../models/userModel");
const { hashPassword, comparePassword } = require("../utils/password");

async function test() {
    const port = Number(process.env.TEST_MONGO_PORT);
    assert(Number.isInteger(port) && port > 0, "Set TEST_MONGO_PORT to a disposable local mongod port");
    process.env.JWT_SECRET = randomUUID();
    const db = "devtrack_test_" + randomUUID().replaceAll("-", "");
    await mongoose.connect("mongodb://127.0.0.1:" + port + "/" + db);
    const app = express();
    app.post("/api/github/webhook", express.raw({ type: "application/json" }), require("../controllers/githubWebhook"));
    app.use(express.json());
    for (const name of ["auth", "organisation", "user", "project", "notification"]) {
        app.use("/api/" + name + (name === "auth" ? "" : "s"), require("../routes/" + name + "Routes"));
    }
    const server = app.listen(0, "127.0.0.1");
    await new Promise(resolve => server.once("listening", resolve));
    const base = "http://127.0.0.1:" + server.address().port + "/api";
    async function request(method, path, token, body, status = 200) {
        const response = await fetch(base + path, {
            method, headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
            body: JSON.stringify(body)
        });
        const data = await response.json();
        assert.equal(response.status, status, method + " " + path + " " + data.message);
        return data;
    }

    try {
        const password = randomUUID();
        const signup = { organisationName: "Alpha", adminName: "Ada", email: "ADA@example.test",
            password, confirmPassword: password };
        const register = (changes, status) => request("POST", "/auth/register", null, { ...signup, ...changes }, status);
        const login = email => request("POST", "/auth/login", null, { email, password });
        const legacy = await Organisation.create({ name: "Legacy" });
        await User.create({ name: "Legacy", email: "old@example.test", password: await hashPassword(password),
            role: "admin", organisationId: legacy._id });
        assert.equal((await login("old@example.test")).user.organisationId, String(legacy._id));
        await register({ role: "admin" }, 400);
        await register({ confirmPassword: "different" }, 400);
        const insert = User.collection.insertOne;
        try {
            User.collection.insertOne = async () => { throw new Error("Simulated insert failure"); };
            await register({ organisationName: "Rollback" }, 500);
        } finally {
            User.collection.insertOne = insert;
        }
        assert.equal(await Organisation.exists({ name: "Rollback" }), null);
        console.log("PASS rollback after failed admin insert");
        await register({ organisationName: " legacy " }, 409);
        await register({}, 201);
        await register({ organisationName: "Other", email: "ada@example.test" }, 409);
        await register({ organisationName: " alpha ", email: "new@example.test" }, 409);
        await register({ organisationName: "Beta", email: "beta@example.test" }, 201);
        const saved = await User.findOne({ email: "ada@example.test" });
        assert(await comparePassword(password, saved.password));
        const a = await login("ada@example.test");
        const b = await login("beta@example.test");
        assert.equal(a.user.role, "admin");
        assert.notEqual(a.user.organisationId, b.user.organisationId);
        assert.equal((await request("GET", "/auth/me", a.token)).user.password, undefined);
        console.log("PASS registration, bcrypt, duplicate checks, legacy and new login");

        const employee = role => ({ name: role, role, password, email: role + "@example.test" });
        await request("POST", "/users", null, employee("developer"), 401);
        await request("POST", "/users", a.token, employee("admin"), 400);
        const staff = {};
        for (const role of ["manager", "developer", "tester"]) {
            await request("POST", "/users", a.token, { ...employee(role), organisationId: b.user.organisationId }, 201);
            staff[role] = await login(employee(role).email);
            assert.equal(staff[role].user.organisationId, a.user.organisationId);
            await request("POST", "/users", staff[role].token, employee("tester"), 403);
        }
        assert.equal((await request("GET", "/users", b.token)).users.length, 1);
        assert.deepEqual((await request("GET", "/organisations", b.token)).organisations.map(o => o._id), [b.user.organisationId]);
        await request("PATCH", "/organisations/" + a.user.organisationId, b.token, { name: "Wrong" }, 404);
        await request("PATCH", "/organisations/" + b.user.organisationId, b.token, { name: "Alpha" }, 409);
        console.log("PASS employee permissions, organisation isolation and rename checks");

        const project = { name: "Example", managerId: staff.manager.user._id };
        await request("POST", "/projects", b.token, project, 404);
        const path = "/projects/" + (await request("POST", "/projects", a.token, project, 201)).project._id;
        for (const role of ["developer", "tester"]) {
            await request("POST", path + "/members", a.token, { userId: staff[role].user._id }, 201);
        }
        const issue = (await request("POST", path + "/issues", staff.tester.token, { title: "Example" }, 201)).issue;
        const item = path + "/issues/" + issue._id;
        await request("PATCH", item + "/assign", staff.manager.token, { assignedTo: staff.developer.user._id });
        await request("POST", item + "/comments", staff.developer.token, { content: "Working" }, 201);
        for (const status of ["in_progress", "resolved", "closed"]) {
            const actor = status === "closed" ? staff.tester : staff.developer;
            await request("PATCH", item + "/status", actor.token, { status });
        }
        assert.equal((await request("GET", "/projects", b.token)).projects.length, 0);
        for (const url of [path, path + "/members", path + "/available-members", path + "/progress",
            path + "/activity", path + "/issues", item, item + "/comments", item + "/attachments"]) {
            await request("GET", url, b.token, undefined, 404);
        }
        await request("POST", item + "/comments", b.token, { content: "Wrong" }, 404);
        const notices = await request("GET", "/notifications", staff.developer.token);
        await request("PATCH", "/notifications/" + notices.notifications[0]._id + "/read", b.token, {}, 404);
        assert.equal((await request("GET", "/notifications", b.token)).notifications.length, 0);
        console.log("PASS project, issue lifecycle, comments, notifications and cross-organisation denial");

        await require("./checkIssueHistory")({
            request, base, path, admin: a, outsider: b, staff, password
        });

        await require("./checkAnalytics")({ request, admin: a, outsider: b, staff });

        await require("./checkGithub")({ request, base, path, staff, admin: a, outsider: b, issue });

        const race = ["First", "Second"].map(organisationName =>
            fetch(base + "/auth/register", { method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ...signup, organisationName, email: "race@example.test" }) }));
        assert.deepEqual((await Promise.all(race)).map(r => r.status).sort(), [201, 409]);
        assert.equal(await Organisation.countDocuments(), 4);
        await register({}, 429);
        console.log("PASS concurrent duplicate, cleanup and rate limiting");
    } finally {
        server.close();
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    }
}

test().catch(error => { console.error(error); process.exitCode = 1; });
