const mongoose = require("mongoose");

const attachmentSchema = new mongoose.Schema({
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

    issueId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Issue",
        required: true
    },

    uploadedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    originalName: {
        type: String,
        required: true
    },

    data: {
        type: Buffer,
        required: true,
        select: false
    },

    size: {
        type: Number,
        required: true
    }

}, { timestamps: true });

attachmentSchema.index(
    { organisationId: 1, projectId: 1 },
    { name: "pending_audit_events", partialFilterExpression: { "pendingEvents.0": { $exists: true } } }
);

module.exports = mongoose.model(
    "Attachment", attachmentSchema
);
