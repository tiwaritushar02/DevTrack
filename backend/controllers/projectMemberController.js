const { notifyMembership } = require("../utils/notifications");
const mongoose = require("mongoose");
const Project = require("../models/projectModel");
const User = require("../models/userModel");
const ProjectMember = require("../models/projectMemberModel");
const Issue = require("../models/issueModel");
const findManagedProject = async (projectId, user) => {

    const filter = {
        _id: projectId,
        organisationId: user.organisationId
    };

    if (user.role === "manager") {
        filter.managerId = user._id;
    }

    return await Project.findOne(filter);
};
const addProjectMember = async (req, res) => {
    try {
        const { projectId } = req.params;
        const { userId } = req.body || {};

        if (
            !mongoose.isValidObjectId(projectId) ||
            !mongoose.isValidObjectId(userId)
        ) {
            return res.status(400).json({
                message: "Invalid project or user ID"
            });
        }

        const project = await findManagedProject(
            projectId, req.user
        );

        if (!project) {
            return res.status(404).json({
                message: "Project not found"
            });
        }

        if (project.status === "archived") {
            return res.status(400).json({
                message: "Project is archived"
            });
        }

        const user = await User.findOne({
            _id: userId,
            organisationId: req.user.organisationId,
            isActive: true,
            role: { $in: ["developer", "tester"] }
        });

        if (!user) {
            return res.status(404).json({
                message: "Eligible employee not found"
            });
        }

        const member = await ProjectMember.create({
            organisationId: req.user.organisationId,
            projectId,
            userId,
            projectRole: user.role,
            addedBy: req.user._id
        });

        await notifyMembership(req, project, userId, "added to");
        return res.status(201).json({
            message: "Member added successfully",
            member
        });

    } catch (error) {

        if (error.code === 11000) {
            return res.status(409).json({
                message: "Member already exists"
            });
        }

        return res.status(500).json({
            message: "Error adding member"
        });
    }
};
const getProjectMembers = async (req, res) => {
    try {
        const { projectId } = req.params;

        if (!mongoose.isValidObjectId(projectId)) {
            return res.status(400).json({
                message: "Invalid project ID"
            });
        }

        const project = await findManagedProject(
            projectId, req.user
        );

        if (!project) {
            return res.status(404).json({
                message: "Project not found"
            });
        }

        const members = await ProjectMember.find({
            projectId,
            organisationId: req.user.organisationId
        }).populate({
            path: "userId",
            select: "name email role",
            match: {
                organisationId: req.user.organisationId
            }
        });

        return res.status(200).json({
            message: "Members retrieved successfully",
            members
        });

    } catch (error) {
        return res.status(500).json({
            message: "Error fetching members"
        });
    }
};
const removeProjectMember = async (req, res) => {
    try {
        const { projectId, userId } = req.params;

        if (
            !mongoose.isValidObjectId(projectId) ||
            !mongoose.isValidObjectId(userId)
        ) {
            return res.status(400).json({
                message: "Invalid ID"
            });
        }

        const project = await findManagedProject(
            projectId, req.user
        );

        if (!project) {
            return res.status(404).json({
                message: "Project not found"
            });
        }

        if (project.status === "archived") {
            return res.status(400).json({
                message: "Project is archived"
            });
        }
        const pendingIssue = await Issue.exists({
    projectId,
    organisationId: req.user.organisationId,
    assignedTo: userId,
    status: { $ne: "closed" }
});

if (pendingIssue) {
    return res.status(409).json({
        message: "Employee has pending issues in this project"
    });
}
        const member = await ProjectMember.findOneAndDelete({
            projectId,
            userId,
            organisationId: req.user.organisationId
        });

        if (!member) {
            return res.status(404).json({
                message: "Member not found"
            });
        }

        await notifyMembership(req, project, userId, "removed from");
        return res.status(200).json({
            message: "Member removed successfully"
        });

    } catch (error) {
        return res.status(500).json({
            message: "Error removing member"
        });
    }
};
const getAvailableMembers = async (req, res) => {
    try {

        const memberIds = await ProjectMember.distinct(
            "userId",
            {
                projectId: req.project._id,
                organisationId: req.user.organisationId
            }
        );

        const users = await User.find({
            organisationId: req.user.organisationId,
            role: { $in: ["developer", "tester"] },
            isActive: true,
            _id: { $nin: memberIds }
        }).select("_id name email role");

        return res.status(200).json({
            message: "Available members retrieved successfully",
            users
        });

    } catch (error) {
        return res.status(500).json({
            message: "Error fetching available members"
        });
    }
};
module.exports = {
    addProjectMember,
    getProjectMembers,
    removeProjectMember,
    getAvailableMembers
};
