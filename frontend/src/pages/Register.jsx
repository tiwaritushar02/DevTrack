import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

export default function Register() {
    const { user, loading } = useAuth();
    const navigate = useNavigate();
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    if (loading) return <p>Checking session...</p>;
    if (user) return <Navigate to="/dashboard" replace />;

    async function submit(event) {
        event.preventDefault();
        const body = Object.fromEntries(new FormData(event.currentTarget));
        if (!body.organisationName.trim() || !body.adminName.trim()) {
            return setError("Enter the organisation and admin names.");
        }
        if (body.password !== body.confirmPassword) {
            return setError("Passwords do not match.");
        }
        if (body.password.trim().length < 8 || new TextEncoder().encode(body.password).length > 72) {
            return setError("Use at least 8 characters and at most 72 bytes.");
        }
        setBusy(true);
        setError("");
        try {
            await apiRequest("/auth/register", { method: "POST", body });
            navigate("/login", { replace: true, state: { registered: true } });
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    }

    return (
        <div className="dt-register">
            <h2>Create a Workspace</h2>
            <form onSubmit={submit}>
                <label>Organisation name
                    <input name="organisationName" autoComplete="organization" maxLength={120} required />
                </label>
                <label>Admin name
                    <input name="adminName" autoComplete="name" maxLength={120} required />
                </label>
                <label>Email
                    <input name="email" type="email" autoComplete="email" maxLength={254} required />
                </label>
                <label>Password
                    <input name="password" type="password" autoComplete="new-password" minLength={8}
                        placeholder="At least 8 characters" required />
                </label>
                <label>Confirm password
                    <input name="confirmPassword" type="password" autoComplete="new-password" minLength={8} required />
                </label>
                {error && <p role="alert">{error}</p>}
                <button disabled={busy}>{busy ? "Creating workspace..." : "Create workspace"}</button>
            </form>
            <Link to="/login">Back to login</Link>
        </div>
    );
}
