const mongoose = require("mongoose");

const issueSchema = new mongoose.Schema({
    issueKey: { type: String, unique: true, sparse: true },
    pendingEvents: { type: [mongoose.Schema.Types.Mixed], default: undefined, select: false },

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

    title: {
        type: String,
        required: true,
        trim: true
    },

    description: {
        type: String,
        default: ""
    },

    issueType: {
        type: String,
        enum: ["bug", "task", "improvement"],
        default: "bug"
    },

    priority: {
        type: String,
        enum: ["low", "medium", "high", "critical"],
        default: "medium"
    },

    status: {
        type: String,
        enum: [
            "open",
            "in_progress",
            "resolved",
            "closed",
            "reopened"
        ],
        default: "open"
    },

    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    assignedTo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    }

}, { timestamps: true });

issueSchema.index({
    organisationId: 1,
    projectId: 1,
    status: 1
});

issueSchema.index(
    { organisationId: 1, projectId: 1 },
    { name: "pending_audit_events", partialFilterExpression: { "pendingEvents.0": { $exists: true } } }
);

issueSchema.index({ organisationId: 1, projectId: 1, createdAt: 1 });

module.exports = mongoose.model("Issue", issueSchema);