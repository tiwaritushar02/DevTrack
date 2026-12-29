const assert = require("node:assert/strict");
const sharp = require("sharp");
const ActivityLog = require("../models/activityLogModel");
const Issue = require("../models/issueModel");
const Attachment = require("../models/attachmentModel");
const Comment = require("../models/commentModel");

module.exports = async function checkIssueHistory({ request, base, path, admin, outsider, staff, password }) {
    const { manager, developer, tester } = staff;
    const second = (await request("POST", "/users", admin.token, {
        name: "Second", email: "second@example.test", password, role: "developer"
    }, 201)).user;
    const issue = (await request("POST", path + "/issues", tester.token, { title: "History" }, 201)).issue;
    assert.equal(issue.pendingEvents, undefined);
    const item = path + "/issues/" + issue._id;
    const history = item + "/activity";
    const read = (query = "") => request("GET", history + query, developer.token);
    const patch = (field, actor, data, status = 200) => request("PATCH", item + "/" + field, actor.token, data, status);
    const login = await request("POST", "/auth/login", null, { email: second.email, password });
    await request("GET", history, login.token, undefined, 404);
    await request("POST", path + "/members", admin.token, { userId: second._id }, 201);
    await patch("assign", admin, { assignedTo: second._id });
    await patch("assign", manager, { assignedTo: developer.user._id });
    await patch("assign", manager, { assignedTo: developer.user._id });
    await patch("priority", developer, { priority: "high" }, 403);
    await patch("priority", outsider, { priority: "high" }, 404);
    await patch("priority", manager, { priority: "invalid" }, 400);
    await patch("priority", manager, { priority: "high", actorId: outsider.user._id });
    await patch("priority", admin, { priority: "high" });
    await patch("status", developer, { status: "in_progress" });
    await request("POST", item + "/comments", tester.token, { content: "Checking" }, 201);
    const form = new FormData();
    const image = await sharp({ create: { width: 4, height: 4, channels: 3, background: "green" } }).png().toBuffer();
    form.append("screenshot", new Blob([image], { type: "image/png" }), "proof.png");
    const upload = await fetch(base + item + "/attachments", {
        method: "POST", headers: { Authorization: "Bearer " + developer.token }, body: form
    });
    assert.equal(upload.status, 201);
    for (const Model of [Issue, Comment, Attachment]) {
        assert.equal(await Model.countDocuments({ "pendingEvents.0": { $exists: true } }), 0);
    }
    const first = await read("?limit=4");
    const secondPage = await read("?limit=4&page=2");
    assert.equal(first.pagination.totalPages, 2);
    const rows = [...first.activities, ...secondPage.activities].reverse();
    assert.deepEqual(rows.map(row => row.action), ["issue_created", "issue_assigned", "issue_reassigned",
        "issue_priority_changed", "issue_status_changed", "comment_added", "attachment_added"]);
    for (const row of rows) {
        assert.equal(row.issueId, issue._id);
        assert.equal(row.organisationId, admin.user.organisationId);
        assert.equal(row.projectId, issue.projectId);
        assert.ok(row.actorId._id && Date.parse(row.createdAt));
    }
    assert.equal(rows[0].newValue.title, "History");
    assert.equal(rows[1].previousValue, null);
    assert.equal(rows[2].previousValue.userId, second._id);
    assert.equal(rows[2].newValue.userId, developer.user._id);
    assert.equal(rows[3].actorId._id, manager.user._id);
    assert.equal(rows[3].previousValue, "medium");
    assert.equal(rows[3].newValue, "high");
    assert.equal(rows[4].previousValue, "open");
    assert.equal(rows[4].newValue, "in_progress");
    assert.equal(rows[5].newValue.content, "Checking");
    assert.equal(rows[6].newValue.name, "proof.png");
    assert.equal(rows[6].newValue.data, undefined);
    await request("GET", history, outsider.token, undefined, 404);
    await request("GET", history + "?limit=51", admin.token, undefined, 400);
    for (const method of ["POST", "PATCH", "DELETE"]) {
        const url = base + history + (method === "POST" ? "" : "/" + rows[0]._id);
        const response = await fetch(url, { method, headers: { Authorization: "Bearer " + admin.token } });
        assert.equal(response.status, 404);
    }
    console.log("PASS audit types, snapshots, pagination, no-op suppression, isolation and read-only API");

    const insert = ActivityLog.collection.insertOne;
    try {
        ActivityLog.collection.insertOne = async () => { throw new Error("Simulated audit outage"); };
        await patch("priority", admin, { priority: "critical" });
    } finally {
        ActivityLog.collection.insertOne = insert;
    }
    assert.equal(await Issue.countDocuments({ _id: issue._id, "pendingEvents.0": { $exists: true } }), 1);
    const recovered = await read();
    assert.equal(recovered.activities[0].newValue, "critical");
    assert.equal((await read()).pagination.total, 8);
    assert.equal(await Issue.countDocuments({ _id: issue._id, "pendingEvents.0": { $exists: true } }), 0);
    const cleanup = Issue.updateOne;
    try {
        Issue.updateOne = async () => { throw new Error("Simulated interruption after audit insert"); };
        await patch("priority", admin, { priority: "low" });
    } finally {
        Issue.updateOne = cleanup;
    }
    const projectHistory = await request("GET", path + "/activity", admin.token);
    assert.equal(projectHistory.activities.filter(row => row.issueId === issue._id).length, 9);
    assert.equal((await read()).pagination.total, 9);
    assert.equal(await Issue.countDocuments({ _id: issue._id, "pendingEvents.0": { $exists: true } }), 0);
    console.log("PASS queued audit recovery and duplicate prevention after interrupted cleanup");
};
