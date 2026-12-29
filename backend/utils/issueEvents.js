const mongoose = require("mongoose");
const Notification = require("../models/notificationModel");
const ActivityLog = require("../models/activityLogModel");
const Issue = require("../models/issueModel");
const Comment = require("../models/commentModel");
const Attachment = require("../models/attachmentModel");

// Persist the event in the same document write as the change, even on standalone
// MongoDB. A stable event ID makes retries safe after an interrupted delivery.
function eventFor(req, issueId, action, message, previousValue, newValue) {
    return {
        _id: new mongoose.Types.ObjectId(),
        organisationId: req.user.organisationId,
        projectId: req.project._id,
        issueId,
        actorId: req.user._id,
        action, message, previousValue, newValue,
        createdAt: new Date()
    };
}

async function deliver(Model, id, event) {
    const { organisationId, projectId } = event;
    try {
        await ActivityLog.create(event);
    } catch (error) {
        if (error.code !== 11000 || !await ActivityLog.exists({
            _id: event._id, organisationId, projectId, issueId: event.issueId
        })) throw error;
    }
    await Model.updateOne(
        { _id: id, organisationId, projectId },
        { $pull: { pendingEvents: { _id: event._id } } },
        { timestamps: false }
    );
}

async function publish(Model, id, event) {
    try {
        await deliver(Model, id, event);
    } catch {
        console.error("Audit event queued for retry", event._id);
    }
}

async function flushEvents(scope) {
    for (const Model of [Issue, Comment, Attachment]) {
        const { issueId, ...filter } = scope;
        if (issueId) filter[Model === Issue ? "_id" : "issueId"] = issueId;
        const rows = Model.find({ ...filter, "pendingEvents.0": { $exists: true } })
            .select("pendingEvents").lean().cursor();
        for await (const row of rows) {
            for (const event of row.pendingEvents) await deliver(Model, row._id, event);
        }
    }
}

async function createWithEvent(req, Model, fields, action, message, value) {
    const doc = new Model(fields);
    const issueId = Model === Issue ? doc._id : doc.issueId;
    const event = eventFor(req, issueId, action, message, null, value(doc));
    doc.pendingEvents = [event];
    await doc.save();
    await publish(Model, doc._id, event);
    return doc.toObject({ useProjection: true });
}

async function changeWithEvent(req, filter, changes, action, message, before, after) {
    const event = eventFor(req, filter._id, action, message, before, after);
    const issue = await Issue.findOneAndUpdate(filter, {
        $set: changes, $push: { pendingEvents: event }
    }, { returnDocument: "after", runValidators: true });
    if (issue) await publish(Issue, issue._id, event);
    return issue;
}

async function notify(req, issue, recipientId, message) {
    if (!recipientId || String(recipientId) === String(req.user._id)) return;
    try {
        await Notification.create({
            organisationId: req.user.organisationId, projectId: req.project._id,
            issueId: issue._id, recipientId, message
        });
    } catch {
        console.error("Issue notification write failed");
    }
}

module.exports = { createWithEvent, changeWithEvent, flushEvents, notify };
