const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/userModel");

async function resolveSession(token) {
    let decoded;
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    } catch {
        return { message: "Invalid or expired token" };
    }
    if (!mongoose.isObjectIdOrHexString(decoded.sub)) return { message: "Invalid token" };
    const user = await User.findById(decoded.sub)
        .select("_id name email role organisationId isActive authVersion");
    if (!user?.isActive || !mongoose.isObjectIdOrHexString(user.organisationId)) {
        return { message: "Invalid or inactive user" };
    }
    if ((decoded.ver ?? 0) !== (user.authVersion ?? 0)) {
        return { message: "Session expired. Please log in again" };
    }
    return { user, exp: decoded.exp };
}

async function authenticate(req, res, next) {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
        return res.status(401).json({ message: "Access denied. Token required" });
    }
    try {
        const { user, message } = await resolveSession(header.slice(7));
        if (!user) return res.status(401).json({ message });
        req.user = user;
        next();
    } catch {
        return res.status(500).json({ message: "Authentication failed" });
    }
}

const authorizeRoles = (...allowedRoles) => {

    return (req, res, next) => {

        if (!req.user) {
            return res.status(401).json({
                message: "Authentication required"
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                message: "Access denied. Insufficient permissions"
            });
        }

        next();
    };
};

module.exports = { resolveSession, authenticate, authorizeRoles };