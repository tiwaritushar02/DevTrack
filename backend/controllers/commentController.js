const { notifyIssue } = require("../utils/notifications");
const { createWithEvent } = require("../utils/issueEvents");
const mongoose = require("mongoose");
const Comment = require("../models/commentModel");
const Issue = require("../models/issueModel");

const addComment = async (req, res) => {
    try {
        const { issueId } = req.params;
        const { content } = req.body || {};

        if (!mongoose.isValidObjectId(issueId)) {
            return res.status(400).json({
                message: "Invalid issue ID"
            });
        }

        if (
            typeof content !== "string" ||
            !content.trim() ||
            content.trim().length > 2000
        ) {
            return res.status(400).json({
                message: "Invalid comment content"
            });
        }

        if (req.project.status === "archived") {
            return res.status(400).json({
                message: "Project is archived"
            });
        }

        const issue = await Issue.findOne({
            _id: issueId,
            projectId: req.project._id,
            organisationId: req.user.organisationId
        }).select("assignedTo createdBy");

        if (!issue) {
            return res.status(404).json({
                message: "Issue not found"
            });
        }

        const comment = await createWithEvent(req, Comment, {
            organisationId: req.user.organisationId,
            projectId: req.project._id,
            issueId,
            authorId: req.user._id,
            content
        }, "comment_added", "Added a comment", doc => ({ commentId: doc._id, content: doc.content }));

        await notifyIssue(req, issue, [issue.assignedTo, issue.createdBy, req.project.managerId],
            "A new comment was added to an issue");

        return res.status(201).json({
            message: "Comment added successfully",
            comment
        });

    } catch (error) {
        return res.status(500).json({
            message: "Error adding comment"
        });
    }
};
const getComments = async (req, res) => {
    try {
        const { issueId } = req.params;

        if (!mongoose.isValidObjectId(issueId)) {
            return res.status(400).json({
                message: "Invalid issue ID"
            });
        }

        const issue = await Issue.exists({
            _id: issueId,
            projectId: req.project._id,
            organisationId: req.user.organisationId
        });

        if (!issue) {
            return res.status(404).json({
                message: "Issue not found"
            });
        }

        const comments = await Comment.find({
            issueId,
            projectId: req.project._id,
            organisationId: req.user.organisationId
        }).populate({
            path: "authorId",
            select: "name role profileImage",
            match: {
                organisationId: req.user.organisationId
            }
        }).sort({ createdAt: 1 });

        return res.status(200).json({
            message: "Comments retrieved successfully",
            comments
        });

    } catch (error) {
        return res.status(500).json({
            message: "Error fetching comments"
        });
    }
};

module.exports = {
    addComment,
    getComments
};