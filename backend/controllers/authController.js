const User = require("../models/userModel");
const { comparePassword } = require("../utils/password");
const jwt = require("jsonwebtoken");

const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body || {};

        // Validate credentials
        if (
            typeof email !== "string" ||
            !email.trim() ||
            typeof password !== "string" ||
            !password ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Valid email and password are required"
            });
        }

        // Find employee
        const user = await User.findOne({
            email: email.toLowerCase().trim()
        }).select("+password");

        // Check account status
        if (!user || !user.isActive) {
            return res.status(401).json({
                message: "Invalid credentials"
            });
        }

        // Verify password
        const isMatch = await comparePassword(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid credentials"
            });
        }

        // Check JWT configuration
        if (!process.env.JWT_SECRET) {
            throw new Error("JWT_SECRET is missing");
        }

        // Generate JWT
        const token = jwt.sign(
            {
                sub: user._id.toString()
            },
            process.env.JWT_SECRET,
            {
                algorithm: "HS256",
                expiresIn: "1h"
            }
        );

        // Successful response
        return res.status(200).json({
            message: "Login successful",
            token,
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                organisationId: user.organisationId
            }
        });

    } catch (error) {
        console.error("Login error:", error.message);

        return res.status(500).json({
            message: "Login failed"
        });
    }
};

// Get authenticated employee
const getMe = (req, res) => {
    return res.status(200).json({
        message: "Authenticated user",
        user: req.user
    });
};

module.exports = { loginUser, getMe };