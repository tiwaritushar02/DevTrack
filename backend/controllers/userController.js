const mongoose = require("mongoose");
const User = require('../models/userModel');
const Organisation = require('../models/organisationModel');
const { hashPassword } = require('../utils/password');
const createUser = async (req, res) => {
    try {
        const {
            name,
            email,
            password,
            role,
            organisationId
        } = req.body;

        if (!name || !email || !password || !role || !organisationId) {
            return res.status(400).json({
                message: "All required fields must be provided"
            });
        }

        if (
            typeof password !== "string" ||
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                message: "Invalid password length"
            });
        }

        if (!["manager", "developer", "tester"].includes(role)) {
            return res.status(400).json({
                message: "Invalid employee role"
            });
        }
          if (!mongoose.isValidObjectId(organisationId)) {
            return res.status(400).json({
                message: "Invalid organisation ID"
            });
        }

        const organisation = await Organisation.findById(organisationId);

        if (!organisation) {
            return res.status(404).json({
                message: "Organisation not found"
            });
        }

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        const hashedPassword = await hashPassword(password);

        const user = await User.create({
            name,
            email,
            password: hashedPassword,
            role,
            organisationId
        });

        return res.status(201).json({
            message: "Employee created successfully",
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                organisationId: user.organisationId
            }
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Email already registered"
            });
        }

        if (error.name === "ValidationError") {
            return res.status(400).json({
                message: "Invalid employee details"
            });
        }

        return res.status(500).json({
            message: "Error creating employee"
        });
    }
};
const getUsers = async (req, res) => {
    try {
        const users = await User.find({ organisationId: req.user.organisationId }).select("-password"); 
        return res.status(200).json({
            message: "Users retrieved successfully",
            users
        });
    } catch (error) {
        return res.status(500).json({
            message: "Error retrieving users"
        });
    }
};

module.exports = { createUser, getUsers };