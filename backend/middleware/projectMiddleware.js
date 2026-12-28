const mongoose = require("mongoose");
const Project = require("../models/projectModel");
const ProjectMember = require("../models/projectMemberModel");

const authorizeProjectAccess = async (req, res, next) => {
    try {
        const { projectId } = req.params;
        const user = req.user;

        if (!mongoose.isValidObjectId(projectId)) {
            return res.status(400).json({
                message: "Invalid project ID"
            });
        }

        const filter = {
            _id: projectId,
            organisationId: user.organisationId
        };

        if (user.role === "manager") {
            filter.managerId = user._id;
        }

        const project = await Project.findOne(filter);

        if (!project) {
            return res.status(404).json({
                message: "Project not found"
            });
        }

        if (["developer", "tester"].includes(user.role)) {

            const membership = await ProjectMember.exists({
                projectId,
                userId: user._id,
                organisationId: user.organisationId
            });

            if (!membership) {
                return res.status(404).json({
                    message: "Project not found"
                });
            }

        } else if (
            !["admin", "manager"].includes(user.role)
        ) {
            return res.status(403).json({
                message: "Access denied"
            });
        }

        req.project = project;

        next();

    } catch (error) {
        return res.status(500).json({
            message: "Project authorization failed"
        });
    }
};

module.exports = { authorizeProjectAccess };