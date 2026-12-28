const mongoose = require("mongoose");
const Notification = require("../models/notificationModel");

const getNotifications = async (req, res) => {
    try {
        const filter = {
            recipientId: req.user._id,
            organisationId: req.user.organisationId
        };

        const notifications = await Notification.find(filter)
            .sort({ createdAt: -1 })
            .limit(50);

        const unreadCount = await Notification.countDocuments({
            ...filter,
            isRead: false
        });

        return res.status(200).json({
            notifications,
            unreadCount
        });

    } catch (error) {
        return res.status(500).json({
            message: "Error fetching notifications"
        });
    }
};

const markAsRead = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                message: "Invalid notification ID"
            });
        }

        const notification = await Notification.findOneAndUpdate(
            {
                _id: id,
                recipientId: req.user._id,
                organisationId: req.user.organisationId
            },
            { $set: { isRead: true } },
            { new: true }
        );

        if (!notification) {
            return res.status(404).json({
                message: "Notification not found"
            });
        }

        return res.status(200).json({
            message: "Notification marked as read",
            notification
        });

    } catch (error) {
        return res.status(500).json({
            message: "Error updating notification"
        });
    }
};

module.exports = {
    getNotifications,
    markAsRead
};
