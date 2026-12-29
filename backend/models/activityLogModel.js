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
        required: true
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
            "attachment_added"
        ],
        required: true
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

module.exports = mongoose.model(
    "ActivityLog", activityLogSchema
);
