const mongoose = require("mongoose");
const Issue = require("../models/issueModel");
const User = require("../models/userModel");
const ProjectMember = require("../models/projectMemberModel");

const createIssue = async (req, res) => {
    try {
        const {
            title,
            description = "",
            issueType = "bug",
            priority = "medium"
        } = req.body || {};

        if (typeof title !== "string" || !title.trim()) {
            return res.status(400).json({
                message: "Issue title is required"
            });
        }

        if (req.project.status === "archived") {
            return res.status(400).json({
                message: "Project is archived"
            });
        }

        const issue = await Issue.create({
            title,
            description,
            issueType,
            priority,
            organisationId: req.user.organisationId,
            projectId: req.project._id,
            createdBy: req.user._id
        });

        return res.status(201).json({
            message: "Issue created successfully",
            issue
        });

    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: "Invalid issue details"
            });
        }

        return res.status(500).json({
            message: "Error creating issue"
        });
    }
};
const assignIssue = async (req, res) => {
    try {
        const { issueId } = req.params;
        const { assignedTo } = req.body || {};

        if (
            !mongoose.isValidObjectId(issueId) ||
            !mongoose.isValidObjectId(assignedTo)
        ) {
            return res.status(400).json({
                message: "Invalid issue or user ID"
            });
        }

        if (req.project.status === "archived") {
            return res.status(400).json({
                message: "Project is archived"
            });
        }

        const developer = await User.exists({
            _id: assignedTo,
            organisationId: req.user.organisationId,
            role: "developer",
            isActive: true
        });

        if (!developer) {
            return res.status(404).json({
                message: "Developer not found"
            });
        }

        const membership = await ProjectMember.exists({
            projectId: req.project._id,
            userId: assignedTo,
            organisationId: req.user.organisationId,
            projectRole: "developer"
        });

        if (!membership) {
            return res.status(400).json({
                message: "Developer is not a project member"
            });
        }

        const issue = await Issue.findOneAndUpdate(
            {
                _id: issueId,
                projectId: req.project._id,
                organisationId: req.user.organisationId,
                status: { $in: ["open", "reopened"] }
            },
            { $set: { assignedTo } },
            { new: true, runValidators: true }
        );

        if (!issue) {
            return res.status(404).json({
                message: "Assignable issue not found"
            });
        }

        return res.status(200).json({
            message: "Issue assigned successfully",
            issue
        });

    } catch (error) {
        return res.status(500).json({
            message: "Error assigning issue"
        });
    }
};
const getIssues = async (req, res) => {
    try {

        const issues = await Issue.find({
            projectId: req.project._id,
            organisationId: req.user.organisationId
        }).sort({ createdAt: -1 });

        return res.status(200).json({
            message: "Issues retrieved successfully",
            issues
        });

    } catch (error) {
        return res.status(500).json({
            message: "Error fetching issues"
        });
    }
};
const updateIssueStatus = async (req, res) => {
    try {
        const { issueId } = req.params;
        const { status } = req.body || {};

        if (!mongoose.isValidObjectId(issueId)) {
            return res.status(400).json({
                message: "Invalid issue ID"
            });
        }

        if (req.project.status === "archived") {
            return res.status(400).json({
                message: "Project is archived"
            });
        }

        const filter = {
            _id: issueId,
            projectId: req.project._id,
            organisationId: req.user.organisationId
        };

        const issue = await Issue.findOne(filter);

        if (!issue) {
            return res.status(404).json({
                message: "Issue not found"
            });
        }

        const developerTransitions = {
            open: ["in_progress"],
            in_progress: ["resolved"],
            reopened: ["in_progress"]
        };

        const testerTransitions = {
            resolved: ["closed", "reopened"]
        };

        let allowedTransitions = [];

        if (req.user.role === "developer") {

            if (
                !issue.assignedTo ||
                issue.assignedTo.toString() !==
                req.user._id.toString()
            ) {
                return res.status(403).json({
                    message: "Issue is not assigned to you"
                });
            }

            allowedTransitions =
                developerTransitions[issue.status] || [];

            filter.assignedTo = req.user._id;

        } else if (req.user.role === "tester") {

            allowedTransitions =
                testerTransitions[issue.status] || [];

        } else {
            return res.status(403).json({
                message: "Access denied"
            });
        }

        if (!allowedTransitions.includes(status)) {
            return res.status(400).json({
                message: "Invalid status transition"
            });
        }

        filter.status = issue.status;

        const updatedIssue = await Issue.findOneAndUpdate(
            filter,
            { $set: { status } },
            { new: true, runValidators: true }
        );

        if (!updatedIssue) {
            return res.status(409).json({
                message: "Issue changed. Please try again"
            });
        }

        return res.status(200).json({
            message: "Issue status updated successfully",
            issue: updatedIssue
        });

    } catch (error) {
        return res.status(500).json({
            message: "Error updating issue status"
        });
    }
};

module.exports = {
    createIssue,
    assignIssue,
    getIssues,
    updateIssueStatus
};