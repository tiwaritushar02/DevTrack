import { useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest } from "../services/api";

function ForgotPassword() {

    const [email, setEmail] = useState("");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {

        e.preventDefault();

        setLoading(true);
        setError("");
        setMessage("");

        try {

            const data = await apiRequest(
                "/auth/forgot-password",
                {
                    method: "POST",
                    body: { email }
                }
            );

            setMessage(data.message);

        } catch (error) {

            setError(error.message);

        } finally {

            setLoading(false);
        }
    };

    return (
        <div>
            <h1>Forgot Password</h1>

            <form onSubmit={handleSubmit}>

                <label>Registered email
                    <input
                        type="email"
                        placeholder="Registered email"
                        aria-label="Registered email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                    />
                </label>

                <button type="submit" disabled={loading}>
                    {loading ? "Sending..." : "Send Reset Link"}
                </button>

            </form>

            {message && <p role="status">{message}</p>}
            {error && <p role="alert">{error}</p>}

            <Link to="/login">Back to Login</Link>
        </div>
    );
}

export default ForgotPassword;