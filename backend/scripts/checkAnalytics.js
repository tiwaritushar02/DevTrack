const assert = require("node:assert/strict");
const Issue = require("../models/issueModel");
const ActivityLog = require("../models/activityLogModel");

module.exports = async function checkAnalytics({ request, admin, outsider, staff }) {
    const { project } = await request("POST", "/projects", admin.token, {
        name: "Analytics", managerId: staff.manager.user._id
    }, 201);
    const path = "/projects/" + project._id;
    const report = (query = "", actor = admin, code = 200) =>
        request("GET", path + "/analytics" + query, actor.token, undefined, code);
    assert.equal((await report()).total, 0);
    await report("", outsider, 404);
    await report("", staff.tester, 404);
    await report("", staff.developer, 404);
    await report("?from=2025-02-29", admin, 400);
    await report("?from=2025-02-01&to=2025-01-01", admin, 400);
    await request("POST", path + "/members", admin.token, { userId: staff.developer.user._id }, 201);
    const scope = { projectId: project._id, organisationId: project.organisationId };
    const issues = await Issue.insertMany(["open", "in_progress", "resolved", "closed", "reopened"].map((status, i) => ({
        ...scope, createdBy: admin.user._id, status, title: status,
        priority: i === 0 ? "critical" : "medium",
        assignedTo: i === 0 ? null : staff.developer.user._id,
        createdAt: new Date(["2025-01-31T23:59:59.999Z", "2025-02-01", "2025-01-05", "2024-12-31", "2025-01-06"][i])
    })));
    const event = (index, date) => ({
        ...scope, issueId: issues[index]._id, createdAt: new Date(date), actorId: staff.developer.user._id,
        action: "issue_status_changed", message: "Issue status changed to resolved",
        newValue: index === 3 ? null : "resolved"
    });
    await ActivityLog.insertMany([
        event(2, "2025-01-05T12:00Z"), event(3, "2025-01-01"), event(4, "2025-01-07T12:00Z"),
        event(4, "2025-02-02"), { ...event(2, "2025-01-05"), organisationId: outsider.user.organisationId }
    ]);
    const result = await report("?from=2025-01-01&to=2025-01-31", staff.manager);
    assert.equal(result.total, 3);
    assert.equal(result.status.closed, 0);
    assert.equal(result.status.reopened, 1);
    assert.equal(result.priority.critical, 1);
    assert.equal(result.averageResolutionMs, 24 * 3600000);
    assert.equal(result.resolutionCount, 3);
    assert.deepEqual(result.monthly, [{ date: "2025-01-01", created: 3, resolved: 3 }]);
    assert.deepEqual(result.weekly[0], { date: "2024-12-30", created: 1, resolved: 2 });
    const all = await report("", staff.developer);
    assert.equal(all.completion, 20);
    assert.equal(all.total, 5);
    assert.deepEqual(all.status, { open: 1, in_progress: 1, resolved: 1, closed: 1, reopened: 1 });
    assert.equal(all.workload.find(row => row.name === "Unassigned").assigned, 1);
    const developer = all.workload.find(row => row._id === staff.developer.user._id);
    assert.equal(developer.assigned, 4);
    assert.equal(developer.active, 2);
    assert.equal(developer.testing, 1);
    const february = await report("?from=2025-02-01&to=2025-02-28");
    assert.equal(february.averageResolutionMs, null);
    assert.equal(february.total, 1);
    console.log("PASS project analytics, UTC boundaries, first resolutions, workload and access control");
};
