const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/userModel");

const authenticate = async (req, res, next) => {

    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Access denied. Token required"
        });
    }

    const token = authHeader.split(" ")[1];

    let decoded;

    try {
        decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            { algorithms: ["HS256"] }
        );
    } catch (error) {
        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }

    if (!decoded.sub || !mongoose.isValidObjectId(decoded.sub)) {
        return res.status(401).json({
            message: "Invalid token"
        });
    }

    try {
        const user = await User.findById(decoded.sub)
    .select("_id name email role organisationId isActive authVersion");

        if (!user || !user.isActive || !mongoose.isObjectIdOrHexString(user.organisationId)) {
            return res.status(401).json({
                message: "Invalid or inactive user"
            });
        }
        if ((decoded.ver ?? 0) !== (user.authVersion ?? 0)) {
    return res.status(401).json({
        message: "Session expired. Please log in again"
    });
}
        req.user = user;

        next();

    } catch (error) {
        return res.status(500).json({
            message: "Authentication failed"
        });
    }
};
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

module.exports = { authenticate, authorizeRoles };