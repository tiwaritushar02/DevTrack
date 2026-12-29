import ProjectGithub, { GithubCallback } from "./pages/ProjectGithub";
import { lazy, Suspense } from "react";
import ProjectBoard from "./pages/ProjectBoard";
import {
    BrowserRouter,
    Routes,
    Route,
    Navigate
} from "react-router-dom";

import {
    AuthProvider,
    useAuth
} from "./context/AuthContext";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Projects from "./pages/Projects";
import ProtectedRoute from "./components/ProtectedRoute";
import DashboardLayout from "./layouts/DashboardLayout";
import ProjectTeam from "./pages/ProjectTeam";
import ProjectIssues from "./pages/ProjectIssues";
import IssueDetails from "./pages/IssueDetails";
import Notifications from "./pages/Notifications";
import ProjectActivity from "./pages/ProjectActivity";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import Employees from "./pages/Employees";
import RecoveryLayout from "./layouts/RecoveryLayout";
import Dashboard from "./pages/Dashboard";

const ProjectAnalytics = lazy(() => import("./pages/ProjectAnalytics"));

function DashboardRedirect() {

    const { user } = useAuth();

    const roleRoutes = {
        admin: "/admin/dashboard",
        manager: "/manager/dashboard",
        developer: "/developer/dashboard",
        tester: "/tester/dashboard"
    };

    const destination = roleRoutes[user.role];

    if (!destination) {
        return <p>Invalid user role</p>;
    }

    return <Navigate to={destination} replace />;
}


function App() {

    return (
        <BrowserRouter>

            <AuthProvider>

                <Routes>

                    <Route
                        path="/"
                        element={<Navigate to="/login" replace />}
                    />

                    <Route
                        path="/login"
                        element={<Login />}
                    />

                    <Route element={<RecoveryLayout />}>
                        <Route path="/register" element={<Register />} />
                        <Route path="/forgot-password" element={<ForgotPassword />} />
                        <Route path="/reset-password" element={<ResetPassword />} />
                    </Route>

                    {/* Authenticated Routes */}

                    <Route element={<ProtectedRoute />}>

                        <Route path="/github/callback" element={<GithubCallback />} />
                        <Route element={<DashboardLayout />}>
                            <Route path="/projects/:projectId/github" element={<ProjectGithub />} />

                            <Route
                                path="/dashboard"
                                element={<DashboardRedirect />}
                            />

                            {/* Admin */}

                            <Route
                                element={
                                    <ProtectedRoute
                                        allowedRoles={["admin"]}
                                    />
                                }
                            >
                                <Route
                                    path="/admin/dashboard"
                                    element={<Dashboard />}
                                />
                                <Route
                                    path="/admin/employees"
                                    element={<Employees />}
                                />
                            </Route>

                            {/* Manager */}

                            <Route
                                element={
                                    <ProtectedRoute
                                        allowedRoles={["manager"]}
                                    />
                                }
                            >
                                <Route
                                    path="/manager/dashboard"
                                    element={<Dashboard />}
                                />
                            </Route>

                            {/* Developer */}

                            <Route
                                element={
                                    <ProtectedRoute
                                        allowedRoles={["developer"]}
                                    />
                                }
                            >
                                <Route
                                    path="/developer/dashboard"
                                    element={<Dashboard />}
                                />
                            </Route>

                            {/* Tester */}

                            <Route
                                element={
                                    <ProtectedRoute
                                        allowedRoles={["tester"]}
                                    />
                                }
                            >
                                <Route
                                    path="/tester/dashboard"
                                    element={<Dashboard />}
                                />
                            </Route>

                            {/* Projects */}

                            <Route
                                path="/projects"
                                element={<Projects />}
                            />

                            {/* Project Team */}

                            <Route
                                path="/projects/:projectId/team"
                                element={<ProjectTeam />}
                            />

                            {/* Project Issues */}

                            <Route
                                path="/projects/:projectId/issues"
                                element={<ProjectIssues />}
                            />

                            <Route path="/projects/:projectId/board" element={<ProjectBoard />} />

                            <Route path="/projects/:projectId/analytics" element={
                                <Suspense fallback={<p role="status">Loading analytics…</p>}>
                                    <ProjectAnalytics />
                                </Suspense>
                            } />

                            {/* Issue Details */}

                            <Route
                                path="/projects/:projectId/issues/:issueId"
                                element={<IssueDetails />}
                            />

                            {/* Notifications */}

                            <Route
                                path="/notifications"
                                element={<Notifications />}
                            />

                            {/* Project Activity */}

                            <Route
                                path="/projects/:projectId/activity"
                                element={<ProjectActivity />}
                            />

                        </Route>

                    </Route>

                    {/* Fallback Route */}

                    <Route
                        path="*"
                        element={<Navigate to="/dashboard" replace />}
                    />

                </Routes>

            </AuthProvider>

        </BrowserRouter>
    );
}

export default App;
