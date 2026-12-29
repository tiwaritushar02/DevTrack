const mongoose = require("mongoose");

const activityLogSchema = new mongoose.Schema({

    organisationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Organisation",
        required: true
    },

    projectId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Project",
        required: true
    },

    issueId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Issue", required: true
    },

    actorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required() { return !this.github; }
    },

    action: {
        type: String,
        enum: [
            "issue_created",
            "issue_assigned",
            "issue_status_changed",
            "issue_reassigned",
            "issue_priority_changed",
            "comment_added",
            "attachment_added",
            "github_commit", "github_branch", "github_pull_request"
        ],
        required: true
    },

    github: {
        type: new mongoose.Schema({
            connectionId: mongoose.Schema.Types.ObjectId,
            delivery: String, resource: String, actor: String,
            branch: String, status: String, title: String, url: String, eventAt: Date
        }, { _id: false }),
        default: undefined
    },
    previousValue: { type: mongoose.Schema.Types.Mixed, default: null },
    newValue: { type: mongoose.Schema.Types.Mixed, default: null },

    message: {
        type: String,
        required: true
    }

}, { timestamps: true });

activityLogSchema.index({
    organisationId: 1,
    projectId: 1,
    createdAt: -1
});

activityLogSchema.index({
    organisationId: 1, projectId: 1, issueId: 1, createdAt: -1, _id: -1
});

activityLogSchema.index({ organisationId: 1, projectId: 1, action: 1, createdAt: 1, issueId: 1 });

activityLogSchema.index(
    { "github.delivery": 1, issueId: 1, "github.resource": 1 },
    { unique: true, partialFilterExpression: { "github.delivery": { $exists: true } } }
);
activityLogSchema.index(
    { "github.connectionId": 1, "github.resource": 1, issueId: 1 },
    { partialFilterExpression: { "github.connectionId": { $exists: true } } }
);

module.exports = mongoose.model(
    "ActivityLog", activityLogSchema
);
