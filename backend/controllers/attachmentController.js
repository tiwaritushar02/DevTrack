const { createWithEvent } = require("../utils/issueEvents");
const mongoose = require("mongoose");
const sharp = require("sharp");
const Attachment = require("../models/attachmentModel");
const Issue = require("../models/issueModel");

const addAttachment = async (req, res) => {
    try {
        const { issueId } = req.params;

        if (!mongoose.isValidObjectId(issueId)) {
            return res.status(400).json({
                message: "Invalid issue ID"
            });
        }

        if (!req.file) {
            return res.status(400).json({
                message: "Screenshot is required"
            });
        }

        if (req.project.status === "archived") {
            return res.status(400).json({
                message: "Project is archived"
            });
        }

        const issue = await Issue.exists({
            _id: issueId,
            organisationId: req.user.organisationId,
            projectId: req.project._id
        });

        if (!issue) {
            return res.status(404).json({
                message: "Issue not found"
            });
        }

        let imageBuffer;

        try {
            const image = sharp(req.file.buffer, {
                limitInputPixels: 16000000
            });

            const metadata = await image.metadata();

            if (!["png", "jpeg"].includes(metadata.format)) {
                return res.status(400).json({
                    message: "Only PNG and JPEG images allowed"
                });
            }

            imageBuffer = await image.png().toBuffer();

        } catch (error) {
            return res.status(400).json({
                message: "Invalid image"
            });
        }

        if (imageBuffer.length > 5 * 1024 * 1024) {
            return res.status(413).json({
                message: "Processed image is too large"
            });
        }

        const attachment = await createWithEvent(req, Attachment, {
            organisationId: req.user.organisationId,
            projectId: req.project._id,
            issueId,
            uploadedBy: req.user._id,
            originalName: req.file.originalname,
            data: imageBuffer,
            size: imageBuffer.length
        }, "attachment_added", "Attached a screenshot", doc => ({ attachmentId: doc._id, name: doc.originalName, size: doc.size }));

        return res.status(201).json({
            message: "Screenshot uploaded successfully",
            attachmentId: attachment._id
        });

    } catch (error) {
        return res.status(500).json({
            message: "Error uploading screenshot"
        });
    }
};
const getAttachments = async (req, res) => {
    try {
        const { issueId } = req.params;

        if (!mongoose.isValidObjectId(issueId)) {
            return res.status(400).json({
                message: "Invalid issue ID"
            });
        }

        const attachments = await Attachment.find({
            issueId,
            projectId: req.project._id,
            organisationId: req.user.organisationId
        });

        return res.status(200).json({ attachments });

    } catch (error) {
        return res.status(500).json({
            message: "Error fetching attachments"
        });
    }
};
const getAttachmentImage = async (req, res) => {
    try {
        const { issueId, attachmentId } = req.params;

        if (
            !mongoose.isValidObjectId(issueId) ||
            !mongoose.isValidObjectId(attachmentId)
        ) {
            return res.status(400).json({
                message: "Invalid ID"
            });
        }

        const attachment = await Attachment.findOne({
            _id: attachmentId,
            issueId,
            projectId: req.project._id,
            organisationId: req.user.organisationId
        }).select("+data");

        if (!attachment) {
            return res.status(404).json({
                message: "Attachment not found"
            });
        }

        res.set("Cache-Control", "private, no-store");
        res.set("X-Content-Type-Options", "nosniff");

        return res.type("image/png").send(attachment.data);

    } catch (error) {
        return res.status(500).json({
            message: "Error fetching image"
        });
    }
};

module.exports = {
    addAttachment,
    getAttachments,
    getAttachmentImage
};