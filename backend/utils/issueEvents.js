const Notification = require("../models/notificationModel");
const ActivityLog = require("../models/activityLogModel");

const recordIssueEvent = async (
    req,
    issue,
    action,
    message,
    recipientId = null
) => {
    try {
        const context = {
            organisationId: req.user.organisationId,
            projectId: req.project._id,
            issueId: issue._id
        };

        const operations = [
            ActivityLog.create({
                ...context,
                actorId: req.user._id,
                action,
                message
            })
        ];

        if (
            recipientId &&
            recipientId.toString() !== req.user._id.toString()
        ) {
            operations.push(
                Notification.create({
                    ...context,
                    recipientId,
                    message
                })
            );
        }

        const results = await Promise.allSettled(operations);

        for (const result of results) {
            if (result.status === "rejected") {
                console.error("Issue event write failed");
            }
        }

    } catch (error) {
        console.error("Error recording issue event");
    }
};

module.exports = { recordIssueEvent };
