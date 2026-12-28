const crypto = require("crypto");
const User = require("../models/userModel");
const transporter = require("../config/mailer");
const { hashPassword } = require("../utils/password");

const hashToken = (token) => {
    return crypto
        .createHash("sha256")
        .update(token)
        .digest("hex");
};

const sendResetEmail = async (email) => {

    const token = crypto.randomBytes(32).toString("hex");

    const user = await User.findOneAndUpdate(
        {
            email,
            isActive: true,
            $or: [
                {
                    passwordResetRequestedAt: {
                        $exists: false
                    }
                },
                {
                    passwordResetRequestedAt: {
                        $lte: new Date(Date.now() - 60000)
                    }
                }
            ]
        },
        {
            $set: {
                resetPasswordTokenHash: hashToken(token),
                resetPasswordExpiresAt:
                    new Date(Date.now() + 15 * 60 * 1000),
                passwordResetRequestedAt: new Date()
            }
        },
        { new: true }
    ).select("_id email");

    if (!user) return;

    const resetLink = new URL(
        "/reset-password",
        process.env.FRONTEND_URL
    );

    resetLink.hash = new URLSearchParams({
        token
    }).toString();

    await transporter.sendMail({
        from: process.env.MAIL_FROM,
        to: user.email,
        subject: "DevTrack Password Reset",
        text: `Reset your password using this link:

${resetLink}

This link expires in 15 minutes.

Ignore this email if you did not request a reset.`
    });
};


const forgotPassword = (req, res) => {

    const { email } = req.body || {};

    if (
        typeof email !== "string" ||
        email.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
    ) {
        return res.status(400).json({
            message: "Valid email is required"
        });
    }

    res.status(200).json({
        message: "If the account exists, a reset link will be sent"
    });

    sendResetEmail(email.trim().toLowerCase())
        .catch(() => {
            console.error("Password reset email failed");
        });
};


const resetPassword = async (req, res) => {

    try {

        const {
            token,
            password,
            confirmPassword
        } = req.body || {};

        if (
            typeof token !== "string" ||
            !/^[a-f0-9]{64}$/.test(token)
        ) {
            return res.status(400).json({
                message: "Invalid reset token"
            });
        }

        if (
            typeof password !== "string" ||
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72 ||
            password !== confirmPassword
        ) {
            return res.status(400).json({
                message: "Invalid or mismatched passwords"
            });
        }

        const filter = {
            resetPasswordTokenHash: hashToken(token),
            resetPasswordExpiresAt: {
                $gt: new Date()
            },
            isActive: true
        };

        if (!(await User.exists(filter))) {
            return res.status(400).json({
                message: "Invalid or expired reset token"
            });
        }

        const hashedPassword = await hashPassword(password);

        const user = await User.findOneAndUpdate(
            {
                ...filter,
                resetPasswordExpiresAt: {
                    $gt: new Date()
                }
            },
            {
                $set: {
                    password: hashedPassword
                },
                $unset: {
                    resetPasswordTokenHash: "",
                    resetPasswordExpiresAt: ""
                },
                $inc: {
                    authVersion: 1
                }
            },
            { new: true }
        ).select("_id email");

        if (!user) {
            return res.status(400).json({
                message: "Invalid or expired reset token"
            });
        }

        res.status(200).json({
            message: "Password reset successfully"
        });

        transporter.sendMail({
            from: process.env.MAIL_FROM,
            to: user.email,
            subject: "DevTrack Password Changed",
            text: "Your DevTrack password has been reset."
        }).catch(() => {
            console.error("Confirmation email failed");
        });

    } catch (error) {

        return res.status(500).json({
            message: "Password reset failed"
        });

    }
};

module.exports = {
    forgotPassword,
    resetPassword
};