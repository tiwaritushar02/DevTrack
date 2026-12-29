const mongoose = require("mongoose");
const Organisation = require("../models/organisationModel");
const User = require("../models/userModel");
const { hashPassword } = require("../utils/password");
const { validName, validEmail, validPassword } = require("../utils/accountValidation");

async function createWorkspace(name, admin) {
    const organisation = { name, nameKey: name.toLowerCase() };
    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    if (hello.setName || hello.msg === "isdbgrid") {
        return mongoose.connection.transaction(async session => {
            const workspace = await new Organisation(organisation).save({ session });
            await new User({ ...admin, organisationId: workspace._id }).save({ session });
        });
    }

    // Standalone MongoDB has no multi-document transactions. Check for an
    // acknowledged or ambiguous user write before removing our reservation.
    const workspace = await Organisation.create(organisation);
    try {
        await User.create({ ...admin, organisationId: workspace._id });
    } catch (error) {
        if (!await User.exists({ organisationId: workspace._id })) {
            await Organisation.deleteOne({ _id: workspace._id });
        }
        throw error;
    }
}

async function register(req, res) {
    const body = req.body || {};
    const { organisationName, adminName, email, password, confirmPassword } = body;
    const fields = ["organisationName", "adminName", "email", "password", "confirmPassword"];
    if (Object.keys(body).some(key => !fields.includes(key)) ||
        !validName(organisationName) || !validName(adminName) || !validEmail(email)) {
        return res.status(400).json({ message: "Provide valid organisation and admin names and an email address." });
    }
    if (!validPassword(password) || password !== confirmPassword) {
        return res.status(400).json({ message: "Passwords must match and contain at least 8 characters and at most 72 bytes." });
    }

    const name = organisationName.trim();
    const address = email.trim().toLowerCase();
    const conflict = () => res.status(409).json({ message: "Organisation name or email already in use." });
    try {
        await Promise.all([Organisation.init(), User.init()]);
        if (await Organisation.nameTaken(name) || await User.exists({ email: address })) {
            return conflict();
        }
        await createWorkspace(name, {
            name: adminName.trim(), email: address,
            password: await hashPassword(password), role: "admin"
        });
        return res.status(201).json({ message: "Workspace created. Log in to continue." });
    } catch (error) {
        if (error.code === 11000) return conflict();
        return res.status(500).json({ message: "Unable to create workspace. Please try again later." });
    }
}

module.exports = register;
