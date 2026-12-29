const assert = require("node:assert/strict");
const { createHash, createHmac, randomUUID } = require("node:crypto");
const { backfillIssueKeys } = require("../utils/issueKeys");
const Issue = require("../models/issueModel");
const { Connection } = require("../models/github");

module.exports = async function checkGithub({ request, base, path, staff, admin, outsider, issue }) {
    const config = {
        GITHUB_CLIENT_ID: "test-client", GITHUB_CLIENT_SECRET: randomUUID(),
        GITHUB_WEBHOOK_SECRET: randomUUID(), FRONTEND_URL: "http://localhost:5173"
    };
    Object.assign(process.env, config);
    const endpoint = path + "/github";
    const item = path + "/issues/" + issue._id;
    const fullName = "sample/repo";
    const authorize = (user, status = 200) => request("POST", endpoint + "/authorize", user.token, { fullName }, status);
    const complete = (state, user, status) => request("POST", endpoint + "/complete", user.token, { state, code: "test" }, status);
    const links = async () => (await request("GET", item + "/github", staff.developer.token)).links;
    await Connection.init();
    await authorize(staff.developer, 403);
    await authorize(outsider, 404);
    await request("GET", item + "/github", outsider.token, undefined, 404);
    const flow = await authorize(staff.manager);
    await complete(flow.state, admin, 400);
    const fetch = global.fetch;
    let permission = true;
    global.fetch = async (url, options) => {
        if (url.startsWith(base)) return fetch(url, options);
        if (url === "https://github.com/login/oauth/access_token") {
            const verifier = options.body.get("code_verifier");
            if (permission) assert.equal(createHash("sha256").update(verifier).digest("base64url"),
                new URL(flow.url).searchParams.get("code_challenge"));
            return Response.json({ access_token: "fixture-token" });
        }
        assert.equal(options.headers.Authorization, "Bearer fixture-token");
        if (url.includes("/user/installations?")) return Response.json({ installations: [{ id: 12, account: { login: "sample" } }] });
        assert.match(url, /user\/installations\/12\/repositories/);
        return Response.json({ repositories: [{ full_name: fullName, id: 34, permissions: { admin: permission } }] });
    };
    try {
        await complete(flow.state, staff.manager, 201);
        await complete(flow.state, staff.manager, 400);
        permission = false;
        await complete((await authorize(admin)).state, admin, 403);
    } finally {
        global.fetch = fetch;
    }
    const repos = await request("GET", endpoint, admin.token);
    assert.equal(repos.repositories.length, 1);
    assert.equal(repos.repositories[0].fullName, fullName);
    assert.match(issue.issueKey, /^DEV-\d+$/);
    const old = await Issue.create({
        organisationId: issue.organisationId, projectId: issue.projectId, title: "Legacy", createdBy: admin.user._id
    });
    await backfillIssueKeys();
    const legacy = await Issue.findById(old._id);
    await backfillIssueKeys();
    assert.equal(legacy.issueKey, (await Issue.findById(old._id)).issueKey);
    assert.equal(+legacy.updatedAt, +old.updatedAt);
    assert.notEqual(legacy.issueKey, issue.issueKey);
    const foreign = await Issue.create({
        organisationId: outsider.user.organisationId, projectId: issue.projectId, title: "Other",
        createdBy: outsider.user._id, issueKey: "DEV-9000000"
    });
    const send = async (type, event, delivery = randomUUID(), tamper = false) => {
        const body = JSON.stringify({ sender: { login: "octo" }, repository: { id: 34 }, installation: { id: 12 }, ...event }, null, 2);
        const signature = createHmac("sha256", config.GITHUB_WEBHOOK_SECRET).update(body).digest("hex");
        const response = await fetch(base + "/github/webhook", {
            method: "POST", body: body + (tamper ? " " : ""),
            headers: { "Content-Type": "application/json", "x-hub-signature-256": "sha256=" + signature,
                "x-github-delivery": delivery, "x-github-event": type }
        });
        return response.status;
    };
    const push = { ref: "refs/heads/fix/export", commits: [{
        id: "a".repeat(40), message: `Fix ${issue.issueKey.toLowerCase()} ${issue.issueKey} ${legacy.issueKey} ${foreign.issueKey}`
    }] };
    const delivery = randomUUID();
    assert.equal(await send("push", push, delivery, true), 401);
    assert.equal(await send("push", { ...push, installation: { id: 99 } }), 200);
    assert.equal((await links()).length, 0);
    const statuses = await Promise.all([send("push", push, delivery), send("push", push, delivery)]);
    assert.deepEqual(statuses.sort(), [200, 202]);
    assert.equal((await links()).length, 2);
    assert.equal(await require("../models/activityLogModel").countDocuments({ issueId: foreign._id }), 0);
    assert.equal(await require("../models/activityLogModel").countDocuments({ "github.delivery": delivery }), 4);
    assert.equal(await send("status", { sha: push.commits[0].id, state: "success" }), 200);
    const pr = { number: 5, title: "Export", body: "Closes " + issue.issueKey, state: "open",
        head: { ref: "fix/export" }, updated_at: "2026-01-01T00:00:00Z" };
    assert.equal(await send("pull_request", { pull_request: pr }), 200);
    assert.equal(await send("pull_request", { pull_request: { ...pr, body: "", merged: true, updated_at: "2026-01-03T00:00:00Z" } }), 200);
    await send("pull_request", { pull_request: pr });
    await send("push", { ...push, commits: [], deleted: true });
    assert.deepEqual((await links()).map(link => link.status).sort(), ["deleted", "merged", "success"]);
    const history = await request("GET", item + "/activity", admin.token);
    assert(history.activities.some(row => row.github?.actor === "octo"));
    await request("DELETE", endpoint + "/" + repos.repositories[0]._id, staff.tester.token, undefined, 403);
    await request("DELETE", endpoint + "/" + repos.repositories[0]._id, admin.token);
    assert.equal((await links()).length, 0);
    console.log("PASS GitHub OAuth, PKCE, access, backfill, HMAC, duplicate deliveries, links, history and disconnect");
};
