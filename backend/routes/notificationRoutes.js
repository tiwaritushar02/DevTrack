const express = require("express");
const router = express.Router();

const { authenticate } =
    require("../middleware/authMiddleware");

const {
    getNotifications,
    markAllAsRead,
    markAsRead
} = require("../controllers/notificationController");

router.get("/", authenticate, getNotifications);

router.patch("/read-all", authenticate, markAllAsRead);
router.patch("/:id/read", authenticate, markAsRead);

module.exports = router;
