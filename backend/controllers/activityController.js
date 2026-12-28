const ActivityLog = require("../models/activityLogModel");

const getProjectActivity = async (req, res) => {
    try {
        const activities = await ActivityLog.find({
            organisationId: req.user.organisationId,
            projectId: req.project._id
        }).populate({
            path: "actorId",
            select: "name role",
            match: {
                organisationId: req.user.organisationId
            }
        }).sort({ createdAt: -1 }).limit(50);

        return res.status(200).json({
            activities
        });

    } catch (error) {
        return res.status(500).json({
            message: "Error fetching activities"
        });
    }
};

module.exports = { getProjectActivity };