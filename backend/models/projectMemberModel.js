const mongoose = require("mongoose");

const projectMemberSchema = new mongoose.Schema({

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

    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    projectRole: {
        type: String,
        enum: ["developer", "tester"],
        required: true
    },

    addedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    }

}, { timestamps: true });

projectMemberSchema.index(
    { projectId: 1, userId: 1 },
    { unique: true }
);

module.exports = mongoose.model(
    "ProjectMember",
    projectMemberSchema
);
