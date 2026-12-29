const crypto = require("node:crypto");
const { Connection, Delivery } = require("../models/github");
const Activity = require("../models/activityLogModel");
const Issue = require("../models/issueModel");

function validSignature(body, header, secret) {
    if (!Buffer.isBuffer(body) || !/^sha256=[a-f0-9]{64}$/.test(header || "")) return false;
    const expected = crypto.createHmac("sha256", secret).update(body).digest();
    return crypto.timingSafeEqual(expected, Buffer.from(header.slice(7), "hex"));
}

function keys(text) {
    return [...new Set(String(text || "").toUpperCase().match(/\bDEV-[1-9]\d{0,15}\b/g) || [])];
}

async function applyEvent(type, body, delivery, received) {
    const installationId = body.installation?.id;
    if (!Number.isSafeInteger(installationId)) return;
    if (type === "installation" && body.action === "deleted") {
        await Connection.deleteMany({ installationId });
        return;
    }
    if (type === "installation_repositories" && body.action === "removed") {
        const removed = body.repositories_removed.map(repo => repo.id).filter(Number.isSafeInteger);
        await Connection.deleteMany({ installationId, repositoryId: { $in: removed } });
        return;
    }
    const repositoryId = body.repository?.id;
    if (!Number.isSafeInteger(repositoryId)) return;
    const repo = await Connection.findOne({ installationId, repositoryId });
    if (!repo) return;
    if (type === "repository" && ["deleted", "transferred"].includes(body.action)) {
        await Connection.deleteOne({ _id: repo._id });
        return;
    }
    if (type === "repository" && body.action === "renamed" &&
        /^[a-z0-9-]{1,39}\/[\w.-]{1,100}$/i.test(body.repository.full_name)) {
        await Connection.updateOne({ _id: repo._id }, { $set: { fullName: body.repository.full_name } });
        return;
    }
    if (!["push", "pull_request", "status"].includes(type)) return;
    const { projectId, organisationId } = repo;
    const scope = { projectId, organisationId };
    const base = "https://github.com/" + repo.fullName;
    const actor = String(body.sender?.login || "GitHub").slice(0, 100);
    const rows = new Map();

    function add(issueId, kind, key, title, branch, status, url, eventAt = received) {
        const resource = kind + ":" + key;
        const github = { connectionId: repo._id, delivery, resource, title, branch, status, url, actor, eventAt };
        rows.set(issueId + "/" + resource, {
            ...scope, issueId, github, action: "github_" + kind,
            message: `${repo.fullName} · ${title} · ${status}`, newValue: status,
            createdAt: received, updatedAt: received
        });
    }

    function previous(resource) {
        return Activity.distinct("issueId", {
            ...scope, "github.connectionId": repo._id, "github.resource": resource
        });
    }

    async function lookup(ids) {
        if (!ids.length) return new Map();
        const issues = await Issue.find({ ...scope, issueKey: { $in: ids } }).select("issueKey").lean();
        return new Map(issues.map(issue => [issue.issueKey, issue._id]));
    }

    if (type === "status") {
        if (!/^[a-f0-9]{40,64}$/i.test(body.sha) ||
            !["pending", "success", "failure", "error"].includes(body.state)) return;
        const resource = "commit:" + body.sha;
        const commits = await Activity.find({ ...scope, "github.connectionId": repo._id,
            "github.resource": resource, "github.status": "pushed" }).select("issueId github");
        for (const { issueId, github } of commits) {
            add(issueId, "commit", body.sha, github.title, github.branch,
                body.state, base + "/commit/" + body.sha);
        }
    } else if (type === "push") {
        if (!body.ref?.startsWith("refs/heads/")) return;
        const branch = body.ref.slice(11);
        const commits = body.commits || [];
        const matches = await lookup([...new Set(commits.flatMap(commit => keys(commit.message)))]);
        const branchIssues = new Set();
        for (const commit of commits) {
            if (!/^[a-f0-9]{40,64}$/i.test(commit.id)) continue;
            for (const key of keys(commit.message)) {
                const id = matches.get(key);
                if (!id) continue;
                branchIssues.add(id);
                add(id, "commit", commit.id, commit.id.slice(0, 8) + " " +
                    commit.message.split("\n")[0].slice(0, 180), branch, "pushed", base + "/commit/" + commit.id);
            }
        }
        if (body.deleted || body.created) {
            for (const id of await previous("branch:" + branch)) branchIssues.add(id);
        }
        for (const id of branchIssues) {
            add(id, "branch", branch, branch, branch, body.deleted ? "deleted" : "active",
                base + "/tree/" + encodeURIComponent(branch));
        }
    } else {
        const pr = body.pull_request;
        if (!pr || !Number.isSafeInteger(pr.number) || !pr.head?.ref) return;
        const ids = await lookup(keys(pr.body));
        const linked = await previous("pull_request:" + pr.number);
        const status = pr.merged || pr.merged_at ? "merged" : pr.state === "closed" ? "closed" :
            pr.draft ? "draft" : "open";
        const changed = new Date(pr.updated_at);
        for (const id of [...ids.values(), ...linked]) {
            add(id, "pull_request", pr.number, "#" + pr.number + " " + String(pr.title).slice(0, 180),
                pr.head.ref, status, base + "/pull/" + pr.number, Number.isFinite(+changed) ? changed : received);
        }
    }
    if (!rows.size) return;
    // Append-only, retry-safe even after a partial bulk write on standalone MongoDB.
    await Activity.bulkWrite([...rows.values()].map(row => ({
        updateOne: {
            filter: { ...scope, "github.delivery": delivery, issueId: row.issueId, "github.resource": row.github.resource },
            update: { $setOnInsert: row }, upsert: true, timestamps: false
        }
    })));
}

async function webhook(req, res) {
    const secret = process.env.GITHUB_WEBHOOK_SECRET;
    if (!secret) return res.sendStatus(503);
    if (!validSignature(req.body, req.get("x-hub-signature-256"), secret)) return res.sendStatus(401);
    const id = req.get("x-github-delivery");
    const type = req.get("x-github-event");
    if (!type || !/^[a-z0-9-]{1,100}$/i.test(id || "")) return res.sendStatus(400);
    let body;
    try {
        body = JSON.parse(req.body.toString("utf8"));
    } catch {
        return res.sendStatus(400);
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) return res.sendStatus(400);
    const now = new Date();
    const lease = new Date(+now + 60000);
    try {
        await Delivery.findOneAndUpdate(
            { _id: id, done: false, lease: { $lte: now } },
            { $set: { lease, done: false } }, { upsert: true }
        );
    } catch (error) {
        if (error.code === 11000) return res.sendStatus(202);
        return res.sendStatus(503);
    }
    try {
        await applyEvent(type, body, id, now);
        await Delivery.updateOne({ _id: id, lease }, { $set: { done: true } });
        return res.sendStatus(200);
    } catch (error) {
        console.error("GitHub delivery failed", id, error.name);
        await Delivery.deleteOne({ _id: id, lease, done: false }).catch(() => {});
        return res.sendStatus(503);
    }
}

module.exports = webhook;
