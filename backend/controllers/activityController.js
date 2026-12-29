const mongoose = require("mongoose");
const ActivityLog = require("../models/activityLogModel");
const Issue = require("../models/issueModel");
const { flushEvents } = require("../utils/issueEvents");

function activities(filter) {
    return ActivityLog.find(filter).populate({
        path: "actorId", select: "name role",
        match: { organisationId: filter.organisationId }
    }).sort({ createdAt: -1, _id: -1 });
}

async function getProjectActivity(req, res) {
    try {
        const scope = { organisationId: req.user.organisationId, projectId: req.project._id };
        await flushEvents(scope);
        return res.json({ activities: await activities(scope).limit(50) });
    } catch {
        return res.status(500).json({ message: "Error fetching activities" });
    }
}

async function getIssueActivity(req, res) {
    const { issueId } = req.params;
    const { page = "1", limit = "10" } = req.query;
    const valid = value => typeof value === "string" && /^[1-9]\d{0,5}$/.test(value);
    if (!mongoose.isObjectIdOrHexString(issueId) || !valid(page) || !valid(limit) || Number(limit) > 50) {
        return res.status(400).json({ message: "Invalid issue or pagination" });
    }
    try {
        const scope = { organisationId: req.user.organisationId, projectId: req.project._id };
        if (!await Issue.exists({ ...scope, _id: issueId })) {
            return res.status(404).json({ message: "Issue not found" });
        }
        const filter = { ...scope, issueId };
        await flushEvents(filter);
        const [rows, total] = await Promise.all([
            activities(filter).skip((Number(page) - 1) * Number(limit)).limit(Number(limit)),
            ActivityLog.countDocuments(filter)
        ]);
        return res.json({
            activities: rows,
            pagination: { currentPage: Number(page), total, totalPages: Math.ceil(total / Number(limit)) }
        });
    } catch {
        return res.status(500).json({ message: "Unable to load issue history" });
    }
}

module.exports = { getProjectActivity, getIssueActivity };
