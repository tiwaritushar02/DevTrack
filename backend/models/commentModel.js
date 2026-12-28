const mongoose = require("mongoose");

const commentSchema = new mongoose.Schema({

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

    authorId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    content: {
        type: String,
        required: true,
        trim: true,
        maxlength: 2000
    }

}, { timestamps: true });

commentSchema.index({
    organisationId: 1,
    projectId: 1,
    issueId: 1,
    createdAt: 1
});

module.exports = mongoose.model("Comment", commentSchema);