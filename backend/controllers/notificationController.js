const { inboxChanged } = require("../utils/socket");
const mongoose = require("mongoose");
const Notification = require("../models/notificationModel");

const getNotifications = async (req, res) => {
    try {
        const filter = {
            recipientId: req.user._id,
            organisationId: req.user.organisationId
        };

        const page = req.query.page ?? "1";
        if (typeof page !== "string" || !/^[1-9]\d{0,5}$/.test(page)) {
            return res.status(400).json({ message: "Invalid page" });
        }
        const notifications = await Notification.find(filter)
            .sort({ createdAt: -1, _id: -1 })
            .skip((Number(page) - 1) * 50)
            .limit(51);

        const unreadCount = await Notification.countDocuments({
            ...filter,
            isRead: false
        });

        return res.status(200).json({
            notifications: notifications.slice(0, 50),
            hasMore: notifications.length > 50,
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
            { returnDocument: "after" }
        );

        if (!notification) {
            return res.status(404).json({
                message: "Notification not found"
            });
        }

        inboxChanged(req, req.user);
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

async function markAllAsRead(req, res) {
    try {
        const result = await Notification.updateMany({
            organisationId: req.user.organisationId,
            recipientId: req.user._id,
            isRead: false
        }, { $set: { isRead: true } });
        if (result.modifiedCount) inboxChanged(req, req.user);
        return res.json({ marked: result.modifiedCount });
    } catch {
        return res.status(500).json({ message: "Could not update inbox" });
    }
}

module.exports = {
    markAllAsRead,
    getNotifications,
    markAsRead
};
