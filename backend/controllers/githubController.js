const mongoose = require("mongoose");
const { Connection, Flow } = require("../models/github");
const Activity = require("../models/activityLogModel");
const Issue = require("../models/issueModel");
const app = require("../utils/githubApp");

const scope = req => ({ organisationId: req.user.organisationId, projectId: req.project._id });
const identity = req => ({ ...scope(req), userId: req.user._id });
const fields = "_id fullName";

async function list(req, res) {
    const repositories = await Connection.find(scope(req)).select(fields);
    res.json({ repositories, configured: app.configured() });
}

async function connect(req, res) {
    if (!app.configured()) return res.status(503).json({ message: "GitHub App is not configured." });
    if (req.project.status === "archived") return res.status(400).json({ message: "Project is archived." });
    const { fullName, code, state } = req.body || {};
    if (req.params.step === "authorize") {
        if (typeof fullName !== "string" || !/^[a-z0-9-]{1,39}\/[\w.-]{1,100}$/i.test(fullName)) {
            return res.status(400).json({ message: "Enter a repository as owner/repository." });
        }
        return res.json(await app.authorize(identity(req), fullName));
    }
    if (req.params.step !== "complete" || typeof code !== "string" || !code || code.length > 512 ||
        typeof state !== "string" || state.length !== 43) {
        return res.status(400).json({ message: "Invalid GitHub callback." });
    }
    const flow = await Flow.findOneAndDelete({
        ...identity(req), _id: app.digest(state), expires: { $gt: new Date() }
    });
    if (!flow) return res.status(400).json({ message: "Authorization expired. Start again." });
    const repo = await app.verifyRepository(flow, code);
    if (!repo) return res.status(403).json({
        message: "Install the GitHub App for this repository and authorize with a repository admin account."
    });
    const connection = await Connection.create({ ...scope(req), connectedBy: req.user._id, ...repo });
    res.status(201).json({ fullName: connection.fullName });
}

async function disconnect(req, res) {
    if (!mongoose.isObjectIdOrHexString(req.params.id) ||
        !await Connection.findOneAndDelete({ ...scope(req), _id: req.params.id })) {
        return res.status(404).json({ message: "Repository not found." });
    }
    res.json({ message: "Repository disconnected." });
}

async function links(req, res) {
    const { issueId } = req.params;
    if (!mongoose.isObjectIdOrHexString(issueId) || !await Issue.exists({ ...scope(req), _id: issueId })) {
        return res.status(404).json({ message: "Issue not found." });
    }
    const repos = await Connection.find(scope(req)).select(fields).lean();
    if (!repos.length) return res.json({ links: [] });
    const rows = await Activity.aggregate([
        { $match: { ...scope(req), issueId: new mongoose.Types.ObjectId(issueId),
            "github.connectionId": { $in: repos.map(repo => repo._id) } } },
        { $sort: { "github.eventAt": -1, createdAt: -1, _id: -1 } },
        { $group: { _id: { repo: "$github.connectionId", key: "$github.resource" },
            link: { $first: "$github" } } },
        { $sort: { "link.eventAt": -1 } }
    ]);
    const names = new Map(repos.map(repo => [String(repo._id), repo.fullName]));
    res.json({ links: rows.map(({ link }) => {
        const repository = names.get(String(link.connectionId));
        const url = link.url.replace(/^https:\/\/github\.com\/[^/]+\/[^/]+/, "https://github.com/" + repository);
        return { ...link, repository, url };
    }) });
}

module.exports = { list, connect, disconnect, links };
