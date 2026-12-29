const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({

    organisationId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Organisation",
        required: true
    },

    recipientId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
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

    message: {
        type: String,
        required: true
    },

    isRead: {
        type: Boolean,
        default: false
    }

}, { timestamps: true });

notificationSchema.index({
    organisationId: 1,
    recipientId: 1,
    createdAt: -1
});

notificationSchema.index({ organisationId: 1, recipientId: 1, isRead: 1 });

module.exports = mongoose.model(
    "Notification", notificationSchema
);