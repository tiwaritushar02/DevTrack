import { useState } from "react";
import { Navigate, Link, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

import "@fontsource/istok-web/700.css";
import "@fontsource/castoro/400.css";
import "@fontsource/cairo/400.css";
import "@fontsource/cairo/600.css";

import "../styles/login.css";

function Login() {

    const { state } = useLocation();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const { login, user, loading } = useAuth();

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

    if (loading) {
        return <p>Checking session...</p>;
    }

    if (user) {
        return <Navigate to="/dashboard" replace />;
    }

    return (
        <main className="dt-login">

            <section className="dt-brand">

                <div className="dt-brand-content">

                    <h1>DevTrack</h1>

                    <p>Track issues. Collaborate better</p>

                </div>

            </section>

            <section className="dt-login-panel">

                <header className="dt-login-header">

                    <h2>Welcome back</h2>

                    <p role="status">{state?.registered ? "Workspace created. Log in to continue." : "Sign in to your workspace."}</p>
                    <Link className="dt-register-link" to="/register">Create a Workspace</Link>

                </header>

                <form
                    className="dt-login-form"
                    onSubmit={handleSubmit}
                >

                    <div className="dt-field">

                        <label htmlFor="email">
                            Email address
                        </label>

                        <input
                            id="email"
                            type="email"
                            placeholder="name@company.com"
                            value={email}
                            autoComplete="username"
                            onChange={(e) => setEmail(e.target.value)}
                            required
                        />

                    </div>

                    <div className="dt-field dt-password-field">

                        <label htmlFor="password">
                            Password
                        </label>

                        <input
                            id="password"
                            type="password"
                            placeholder="Enter the password"
                            value={password}
                            autoComplete="current-password"
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />

                    </div>

                    <div className="dt-forgot">

                        <Link to="/forgot-password">
                            Forgot password?
                        </Link>

                    </div>

                    <button
                        type="submit"
                        className="dt-sign-in"
                        disabled={submitting}
                    >

                        {submitting ? "Logging in..." : "Log in"}

                    </button>

                    {error && (
                        <p className="dt-error" role="alert">
                            {error}
                        </p>
                    )}

                </form>

            </section>

        </main>
    );
}

export default Login;