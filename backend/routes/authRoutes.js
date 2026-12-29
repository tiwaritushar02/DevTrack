const express = require("express");
const { rateLimit } = require("express-rate-limit");

const router = express.Router();

const {
    loginUser,
    getMe
} = require("../controllers/authController");

const {
    forgotPassword,
    resetPassword
} = require("../controllers/passwordResetController");

const {
    authenticate
} = require("../middleware/authMiddleware");

const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 50,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many failed login attempts"
    }
});

const passwordResetLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many password reset requests"
    }
});

const register = require("../controllers/registrationController");
router.post("/register", rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many registration attempts. Try again in 15 minutes." }
}), register);

router.post("/login", loginLimiter, loginUser);

router.get("/me", authenticate, getMe);

router.post(
    "/forgot-password",
    passwordResetLimiter,
    forgotPassword
);

router.post(
    "/reset-password",
    passwordResetLimiter,
    resetPassword
);

module.exports = router;
