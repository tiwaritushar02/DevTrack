const mongoose = require("mongoose");

const attachmentSchema = new mongoose.Schema({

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

module.exports = mongoose.model(
    "Attachment", attachmentSchema
);
const multer = require("multer");

const upload = multer({
    storage: multer.memoryStorage(),

    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
        fields: 0
    }
}).single("screenshot");

const uploadScreenshot = (req, res, next) => {

    upload(req, res, (error) => {

        if (error) {
            return res.status(
                error.code === "LIMIT_FILE_SIZE" ? 413 : 400
            ).json({
                message: "Invalid upload or file exceeds 5 MB"
            });
        }

        next();
    });
};

module.exports = { uploadScreenshot };
