const Issue = require("../models/issueModel");
const ActivityLog = require("../models/activityLogModel");
const ProjectMember = require("../models/projectMemberModel");
const User = require("../models/userModel");
const { flushEvents } = require("../utils/issueEvents");

const DAY_MS = 86400000;

function parseDay(value) {
    if (typeof value !== "string" || !/^\d{4}-\d\d-\d\d$/.test(value)) return null;
    const date = new Date(value + "T00:00:00Z");
    return Number.isFinite(+date) && date.toISOString().startsWith(value) ? date : null;
}

function buckets(field, unit) {
    const trunc = { date: field, unit, timezone: "UTC" };
    if (unit === "week") trunc.startOfWeek = "monday";
    return [{ $group: { _id: { $dateTrunc: trunc }, count: { $sum: 1 } } }];
}

function issuePipeline(scope, dates) {
    const counts = field => [{ $group: { _id: field, count: { $sum: 1 } } }];
    return [
        { $match: { ...scope, createdAt: dates } },
        { $project: { createdAt: 1, status: 1, priority: 1, assignedTo: 1 } },
        { $facet: {
            status: counts("$status"),
            priority: counts("$priority"),
            week: buckets("$createdAt", "week"),
            month: buckets("$createdAt", "month"),
            workload: [{ $group: {
                _id: "$assignedTo",
                assigned: { $sum: 1 },
                active: { $sum: { $cond: [{ $in: ["$status", ["open", "reopened", "in_progress"]] }, 1, 0] } },
                testing: { $sum: { $cond: [{ $eq: ["$status", "resolved"] }, 1, 0] } }
            } }]
        } }
    ];
}

function resolutionPipeline(scope, dates) {
    return [
        { $match: {
            ...scope, action: "issue_status_changed", createdAt: { $lt: dates.$lt },
            $or: [
                { newValue: "resolved" },
                // Earlier releases recorded the transition only in the message.
                { newValue: null, message: "Issue status changed to resolved" }
            ]
        } },
        // Apply the lower bound after grouping so a reopened issue cannot
        // acquire a second first resolution in a later reporting period.
        { $group: { _id: "$issueId", resolvedAt: { $min: "$createdAt" } } },
        { $match: { resolvedAt: dates } },
        { $lookup: {
            from: Issue.collection.name, localField: "_id", foreignField: "_id",
            pipeline: [{ $match: scope }, { $project: { createdAt: 1 } }], as: "issue"
        } },
        { $unwind: "$issue" },
        { $match: { $expr: { $gte: ["$resolvedAt", "$issue.createdAt"] } } },
        { $facet: {
            duration: [{ $group: {
                _id: null, averageMs: { $avg: { $subtract: ["$resolvedAt", "$issue.createdAt"] } },
                count: { $sum: 1 }
            } }],
            week: buckets("$resolvedAt", "week"),
            month: buckets("$resolvedAt", "month")
        } }
    ];
}

async function workload(scope, rows) {
    const members = await ProjectMember.distinct("userId", { ...scope, projectRole: "developer" });
    const developers = await User.find({
        organisationId: scope.organisationId, role: "developer",
        _id: { $in: members.concat(rows.map(row => row._id).filter(Boolean)) }
    }).select("name").lean();
    const totals = new Map(rows.map(row => [String(row._id), row]));
    const result = developers.map(user => ({
        assigned: 0, active: 0, testing: 0, ...totals.get(String(user._id)), _id: user._id, name: user.name
    }));
    // Preserve totals without exposing names or IDs from invalid references.
    const known = new Set(developers.map(user => String(user._id)));
    for (const row of rows) {
        if (!known.has(String(row._id))) {
            result.push({ ...row, _id: null, name: row._id ? "Former developer" : "Unassigned" });
        }
    }
    return result.sort((a, b) => b.active - a.active || b.assigned - a.assigned || a.name.localeCompare(b.name));
}

async function getAnalytics(req, res) {
    const { from, to } = req.query;
    const start = from === undefined ? new Date(0) : parseDay(from);
    const end = to === undefined ? new Date() : parseDay(to);
    if (!start || !end || start > end) {
        return res.status(400).json({ message: "Choose a valid date range in YYYY-MM-DD format." });
    }
    const dates = { $gte: start, $lt: new Date(+end + (to === undefined ? 1 : DAY_MS)) };
    const scope = { organisationId: req.user.organisationId, projectId: req.project._id };
    try {
        await flushEvents(scope, [Issue]);
        const [[issues], [resolved]] = await Promise.all([
            Issue.aggregate(issuePipeline(scope, dates)),
            ActivityLog.aggregate(resolutionPipeline(scope, dates)).allowDiskUse(true)
        ]);
        const distribution = (field, rows) => {
            const values = new Map(rows.map(row => [row._id, row.count]));
            return Object.fromEntries(Issue.schema.path(field).enumValues.map(key => [key, values.get(key) || 0]));
        };
        const status = distribution("status", issues.status);
        const total = Object.values(status).reduce((a, b) => a + b, 0);
        const trends = unit => {
            const periods = new Map();
            for (const [metric, rows] of [["created", issues[unit]], ["resolved", resolved[unit]]]) {
                for (const row of rows) {
                    const date = row._id.toISOString().slice(0, 10);
                    if (!periods.has(date)) periods.set(date, { date, created: 0, resolved: 0 });
                    periods.get(date)[metric] = row.count;
                }
            }
            return [...periods.values()].sort((a, b) => a.date.localeCompare(b.date));
        };
        return res.json({
            total, status, priority: distribution("priority", issues.priority),
            completion: total ? Math.round(status.closed / total * 100) : 0,
            averageResolutionMs: resolved.duration[0]?.averageMs ?? null,
            resolutionCount: resolved.duration[0]?.count ?? 0,
            weekly: trends("week"), monthly: trends("month"),
            workload: await workload(scope, issues.workload)
        });
    } catch (error) {
        console.error("Analytics query failed", error.name, error.code);
        return res.status(500).json({ message: "Unable to load project analytics." });
    }
}

module.exports = { getAnalytics };
