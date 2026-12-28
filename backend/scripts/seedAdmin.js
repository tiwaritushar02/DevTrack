require("dotenv").config();

const mongoose = require("mongoose");
const User = require("../models/userModel");
const connectDB = require("../config/db");
const Organisation = require("../models/organisationModel");
const { hashPassword } = require("../utils/password");

const seedAdmin = async () => {
    try {
        await connectDB();

        const organisationId = process.env.ADMIN_ORGANISATION_ID;
        const password = process.env.ADMIN_PASSWORD;
        const name = process.env.ADMIN_NAME;
        const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();

        if (
            !mongoose.isValidObjectId(organisationId) ||
            !password ||
            !name ||
            !email
        ) {
            throw new Error("Required admin details are missing or invalid");
        }

        const organisation = await Organisation.findById(organisationId);

        if (!organisation) {
            throw new Error("Organisation not found");
        }

        const existingAdmin = await User.findOne({
            organisationId,
            role: "admin"
        });

        if (existingAdmin) {
            console.log("Admin already exists. Skipping seeding.");
            return;
        }

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            throw new Error("Email already registered");
        }

        const hashedPassword = await hashPassword(password);

        await User.create({
            name,
            email,
            password: hashedPassword,
            role: "admin",
            organisationId: organisation._id,
            isActive: true
        });

        console.log("Admin user seeded successfully");

    } catch (error) {
        console.error("Error seeding admin:", error.message);
        process.exitCode = 1;

    } finally {
        await mongoose.disconnect();
    }
};

seedAdmin();