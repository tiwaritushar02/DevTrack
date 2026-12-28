import { useState } from "react";
import { Navigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Login() {

    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");

    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const { login, user, loading } = useAuth();


    // Handle Login

    const handleSubmit = async (e) => {

        e.preventDefault();

        setError("");
        setSubmitting(true);

        try {

            await login(email, password);

        } catch (error) {

            setError(error.message);

        } finally {

            setSubmitting(false);
        }
    };


    // Check Existing Session

    if (loading) {
        return <p>Checking session...</p>;
    }

    if (user) {
        return <Navigate to="/dashboard" replace />;
    }


    return (
        <div className="login-container">

            <h1>DevTrack</h1>
            <h2>Employee Login</h2>

            <form onSubmit={handleSubmit}>

                <input
                    type="email"
                    placeholder="Enter email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                />

                <input
                    type="password"
                    placeholder="Enter password"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                />

                {/* Forgot Password */}

                <Link to="/forgot-password">
                    Forgot Password?
                </Link>

                {error && <p>{error}</p>}

                <button
                    type="submit"
                    disabled={submitting}
                >
                    {submitting ? "Logging in..." : "Login"}
                </button>

            </form>

        </div>
    );
}

export default Login;