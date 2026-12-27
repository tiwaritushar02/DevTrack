const User = require("../models/userModel");
const { comparePassword } = require("../utils/hashPassword");

const loginUser = async (req, res) => {
    try {
        const { email, password } = req.body;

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

        const user = await User.findOne({
            email: email.toLowerCase().trim()
        }).select("+password");

        if (!user || !user.isActive) {
            return res.status(401).json({
                message: "Invalid credentials"
            });
        }

        const isMatch = await comparePassword(
            password,
            user.password
        );

        if (!isMatch) {
            return res.status(401).json({
                message: "Invalid credentials"
            });
        }

        return res.status(200).json({
            message: "Login successful",
            user: {
                _id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                organisationId: user.organisationId
            }
        });

    } catch (error) {
        return res.status(500).json({
            message: "Login failed"
        });
    }
};

module.exports = { loginUser };