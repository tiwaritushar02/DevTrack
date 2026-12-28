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
        ref: "Issue"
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
            "issue_status_changed"
        ],
        required: true
    },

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

module.exports = mongoose.model(
    "ActivityLog", activityLogSchema
);
