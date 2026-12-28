import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { apiRequest } from "../services/api";

function ResetPassword() {

    const location = useLocation();

    const token = new URLSearchParams(
        location.hash.slice(1)
    ).get("token");

    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    const [error, setError] = useState("");
    const [success, setSuccess] = useState(false);
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {

        e.preventDefault();
        setError("");

        if (password !== confirmPassword) {
            setError("Passwords do not match");
            return;
        }

        if (
            password.length < 8 ||
            new TextEncoder().encode(password).length > 72
        ) {
            setError("Password must have at least 8 characters and at most 72 bytes");
            return;
        }

        setLoading(true);

        try {

            await apiRequest("/auth/reset-password", {
                method: "POST",
                body: {
                    token,
                    password,
                    confirmPassword
                }
            });

            setPassword("");
            setConfirmPassword("");
            setSuccess(true);

        } catch (error) {

            setError(error.message);

        } finally {

            setLoading(false);
        }
    };

    if (!token) {
        return (
            <div>
                <h2>Invalid Reset Link</h2>

                <Link to="/forgot-password">
                    Request New Link
                </Link>
            </div>
        );
    }

    if (success) {
        return (
            <div>
                <h2>Password Reset Successfully</h2>

                <Link to="/login">
                    Login with New Password
                </Link>
            </div>
        );
    }

    return (
        <div>

            <h1>Reset Password</h1>

            <form onSubmit={handleSubmit}>

                <label>New password
                    <input
                        type="password"
                        placeholder="New password"
                        aria-label="New password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                    />
                </label>

                <label>Confirm password
                    <input
                        type="password"
                        placeholder="Confirm password"
                        aria-label="Confirm password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) =>
                            setConfirmPassword(e.target.value)
                        }
                        required
                    />
                </label>

                <button type="submit" disabled={loading}>
                    {loading ? "Resetting..." : "Reset Password"}
                </button>

            </form>

            {error && <p role="alert">{error}</p>}

            <Link to="/forgot-password">
                Request New Link
            </Link>

        </div>
    );
}

export default ResetPassword;