const mongoose = require("mongoose");
const Project = require("../models/projectModel");
const User = require("../models/userModel");
const ProjectMember = require("../models/projectMemberModel");
const Issue = require("../models/issueModel");

const createProject = async (req, res) => {
    try {
        const { name, description, startDate, dueDate } = req.body || {};

        const organisationId = req.user.organisationId;
        const createdBy = req.user._id;

        const managerId = req.user.role === "manager"
            ? req.user._id
            : req.body?.managerId;

        if (typeof name !== "string" || !name.trim()) {
            return res.status(400).json({
                message: "Project name is required"
            });
        }

        if (!mongoose.isValidObjectId(managerId)) {
            return res.status(400).json({
                message: "Invalid manager ID"
            });
        }

        const manager = await User.findOne({
            _id: managerId,
            organisationId,
            role: "manager",
            isActive: true
        });

        if (!manager) {
            return res.status(404).json({
                message: "Manager not found"
            });
        }

        const project = await Project.create({
            name,
            description,
            organisationId,
            managerId,
            createdBy,
            startDate,
            dueDate
        });

        return res.status(201).json({
            message: "Project created successfully",
            project
        });

    } catch (error) {

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: "Invalid project details"
            });
        }

        return res.status(500).json({
            message: "Error creating project"
        });
    }
};
const getProjects = async (req, res) => {
    try {
        const filter = {
            organisationId: req.user.organisationId
        };

        if (req.user.role === "manager") {

            filter.managerId = req.user._id;

        } else if (
            ["developer", "tester"].includes(req.user.role)
        ) {

            const projectIds = await ProjectMember.distinct(
                "projectId",
                {
                    userId: req.user._id,
                    organisationId: req.user.organisationId
                }
            );

            filter._id = { $in: projectIds };
        }

        const projects = await Project.find(filter);

        return res.status(200).json({
            message: "Projects retrieved successfully",
            projects
        });

    } catch (error) {
        return res.status(500).json({
            message: "Error fetching projects"
        });
    }
};
const updateProject = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid project ID"
            });
        }

        const filter = {
            _id: id,
            organisationId: req.user.organisationId
        };

        if (req.user.role === "manager") {
            filter.managerId = req.user._id;
        }

        const project = await Project.findOne(filter);

        if (!project) {
            return res.status(404).json({
                message: "Project not found"
            });
        }

        const allowedFields = [
            "name",
            "description",
            "status",
            "startDate",
            "dueDate"
        ];

        const updates = Object.keys(req.body || {});

        if (
            !updates.length ||
            updates.some(field => !allowedFields.includes(field))
        ) {
            return res.status(400).json({
                message: "Invalid update fields"
            });
        }

        for (const field of updates) {
            project[field] = req.body[field];
        }

        if (
            project.startDate &&
            project.dueDate &&
            project.dueDate < project.startDate
        ) {
            return res.status(400).json({
                message: "Due date cannot be before start date"
            });
        }

        await project.save();

        return res.status(200).json({
            message: "Project updated successfully",
            project
        });

    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: "Invalid project details"
            });
        }

        return res.status(500).json({
            message: "Error updating project"
        });
    }
};
const getProjectById = (req, res) => {

    return res.status(200).json({
        message: "Project retrieved successfully",
        project: req.project
    });

};
const getProjectProgress = async (req, res) => {
    try {

        const stats = await Issue.aggregate([
            {
                $match: {
                    projectId: req.project._id,
                    organisationId: req.user.organisationId
                }
            },
            {
                $group: {
                    _id: "$status",
                    count: { $sum: 1 }
                }
            }
        ]);

        const totalIssues = stats.reduce(
            (total, item) => total + item.count, 0
        );

        const closedIssues = stats.find(
            item => item._id === "closed"
        )?.count || 0;

        const progress = totalIssues === 0
            ? 0
            : Math.round((closedIssues / totalIssues) * 100);

        return res.status(200).json({
            totalIssues,
            closedIssues,
            progress,
            stats
        });

    } catch (error) {
        return res.status(500).json({
            message: "Error calculating project progress"
        });
    }
};


module.exports = { createProject, getProjects, updateProject, getProjectById, getProjectProgress };