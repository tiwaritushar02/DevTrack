const { nextIssueKey } = require("../utils/issueKeys");
const { notifyIssue } = require("../utils/notifications");
const mongoose = require("mongoose");
const Issue = require("../models/issueModel");
const User = require("../models/userModel");
const ProjectMember = require("../models/projectMemberModel");
const { createWithEvent, changeWithEvent } = require("../utils/issueEvents");


// Create Issue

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

        const issue = await createWithEvent(req, Issue, {
            issueKey: await nextIssueKey(),
            title,
            description,
            issueType,
            priority,
            organisationId: req.user.organisationId,
            projectId: req.project._id,
            createdBy: req.user._id
        }, "issue_created", "Created the issue", doc => ({
            title: doc.title, priority: doc.priority, issueType: doc.issueType, status: doc.status
        }));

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


// Assign Issue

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

        const developer = await User.findOne({
            _id: assignedTo,
            organisationId: req.user.organisationId,
            role: "developer",
            isActive: true
        }).select("name");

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

        const filter = {
            _id: issueId, projectId: req.project._id,
            organisationId: req.user.organisationId,
            status: { $in: ["open", "reopened"] }
        };
        const current = await Issue.findOne(filter);
        if (!current) return res.status(404).json({ message: "Assignable issue not found" });
        if (current.assignedTo?.equals(developer._id)) {
            return res.json({ message: "Already assigned", issue: current });
        }
        const previous = current.assignedTo && await User.findOne({
            _id: current.assignedTo, organisationId: req.user.organisationId
        }).select("name");
        const issue = await changeWithEvent(req,
            { ...filter, assignedTo: current.assignedTo }, { assignedTo },
            current.assignedTo ? "issue_reassigned" : "issue_assigned",
            current.assignedTo ? "Reassigned the issue" : "Assigned the issue",
            current.assignedTo ? { userId: current.assignedTo, name: previous?.name || "Former developer" } : null,
            { userId: developer._id, name: developer.name }
        );
        if (!issue) return res.status(409).json({ message: "Assignment changed. Try again" });
        await notifyIssue(req, issue, [issue.assignedTo], "An issue has been assigned to you");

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


// Get Issues — Searching, Filtering, Sorting and Pagination

const getIssues = async (req, res) => {
    try {
        const {
            search = "",
            status,
            priority,
            page = "1",
            limit = "10",
            sort = "latest"
        } = req.query;

        const pageNumber = Number(page);
        const limitNumber = Number(limit);

        if (
            typeof page !== "string" ||
            typeof limit !== "string" ||
            !Number.isInteger(pageNumber) ||
            !Number.isInteger(limitNumber) ||
            pageNumber < 1 ||
            pageNumber > 10000 ||
            limitNumber < 1 ||
            limitNumber > 50
        ) {
            return res.status(400).json({
                message: "Invalid pagination values"
            });
        }

        const filter = {
            organisationId: req.user.organisationId,
            projectId: req.project._id
        };

        // Status Filtering

        if (status !== undefined) {

            if (![
                "open",
                "in_progress",
                "resolved",
                "closed",
                "reopened"
            ].includes(status)) {
                return res.status(400).json({
                    message: "Invalid status"
                });
            }

            filter.status = status;
        }

        // Priority Filtering

        if (priority !== undefined) {

            if (![
                "low",
                "medium",
                "high",
                "critical"
            ].includes(priority)) {
                return res.status(400).json({
                    message: "Invalid priority"
                });
            }

            filter.priority = priority;
        }

        // Searching

        if (
            typeof search !== "string" ||
            search.length > 100
        ) {
            return res.status(400).json({
                message: "Invalid search value"
            });
        }

        if (search.trim()) {

            const safeSearch = search.trim().replace(
                /[.*+?^${}()|[\]\\]/g,
                "\\$&"
            );

            filter.$or = [
                { issueKey: search.trim().toUpperCase() },
                {
                    title: {
                        $regex: safeSearch,
                        $options: "i"
                    }
                },
                {
                    description: {
                        $regex: safeSearch,
                        $options: "i"
                    }
                }
            ];
        }

        // Sorting

        if (!["latest", "oldest"].includes(sort)) {
            return res.status(400).json({
                message: "Invalid sort option"
            });
        }

        const direction = sort === "oldest" ? 1 : -1;

        // Pagination

        const skip = (pageNumber - 1) * limitNumber;

        const query = Issue.find(filter)
            .sort({ createdAt: direction, _id: direction })
            .skip(skip)
            .limit(limitNumber);

        if (req.query.view === "board") {
            query.select("issueKey title priority issueType status assignedTo")
                .populate({
                    path: "assignedTo",
                    select: "name",
                    match: { organisationId: req.user.organisationId, role: "developer" }
                });
        }

        const [issues, totalIssues] = await Promise.all([
            query,
            Issue.countDocuments(filter)

        ]);

        return res.status(200).json({
            message: "Issues retrieved successfully",
            issues,
            pagination: {
                currentPage: pageNumber,
                limit: limitNumber,
                totalIssues,
                totalPages: Math.ceil(
                    totalIssues / limitNumber
                )
            }
        });

    } catch (error) {
        return res.status(500).json({
            message: "Error fetching issues"
        });
    }
};


// Update Issue Status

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

        const updatedIssue = await changeWithEvent(req, filter, { status },
            "issue_status_changed", `Issue status changed to ${status}`, issue.status, status);

        if (!updatedIssue) {
            return res.status(409).json({
                message: "Issue changed. Please try again"
            });
        }

        await notifyIssue(req, updatedIssue,
            [updatedIssue.createdBy, updatedIssue.assignedTo, req.project.managerId],
            `Issue status changed to ${status}`);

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
const getIssueById = async (req, res) => {
    try {

        const { issueId } = req.params;

        if (!mongoose.isValidObjectId(issueId)) {
            return res.status(400).json({
                message: "Invalid issue ID"
            });
        }

        const issue = await Issue.findOne({
            _id: issueId,
            projectId: req.project._id,
            organisationId: req.user.organisationId
        });

        if (!issue) {
            return res.status(404).json({
                message: "Issue not found"
            });
        }

        return res.status(200).json({ issue });

    } catch (error) {
        return res.status(500).json({
            message: "Error fetching issue"
        });
    }
};

async function updateIssuePriority(req, res) {
    const { issueId } = req.params;
    const priority = req.body?.priority;
    if (!mongoose.isObjectIdOrHexString(issueId) || !Issue.schema.path("priority").enumValues.includes(priority)) {
        return res.status(400).json({ message: "Invalid issue or priority" });
    }
    if (req.project.status === "archived") return res.status(400).json({ message: "Project is archived" });
    try {
        const filter = { _id: issueId, organisationId: req.user.organisationId, projectId: req.project._id };
        const current = await Issue.findOne(filter);
        if (!current) return res.status(404).json({ message: "Issue not found" });
        if (current.priority === priority) return res.json({ issue: current });
        const issue = await changeWithEvent(req, { ...filter, priority: current.priority }, { priority },
            "issue_priority_changed", "Changed priority", current.priority, priority);
        if (!issue) return res.status(409).json({ message: "Priority changed. Try again" });
        return res.json({ issue });
    } catch {
        return res.status(500).json({ message: "Could not update priority" });
    }
}

module.exports = {
    updateIssuePriority,
    createIssue,
    assignIssue,
    getIssues,
    getIssueById,
    updateIssueStatus
};
