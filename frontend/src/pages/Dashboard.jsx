import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

import DashboardOverview from "./AdminDashboard";

function Dashboard() {

    const { token, user } = useAuth();
    const isAdmin = user.role === "admin";
    const [projects, setProjects] = useState([]);
    const location = useLocation();

    const [stats, setStats] = useState(null);
    const [activities, setActivities] = useState([]);

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {

        let cancelled = false;

        const fetchDashboard = async () => {

            try {

                const [employeeData, projectData] =
                    await Promise.all([
                        isAdmin ? apiRequest("/users", { token }) : null,
                        apiRequest("/projects", { token })
                    ]);

                const projects = projectData.projects;
                if (cancelled) return;
                setProjects(projects);

                const projectDetails = await Promise.all(

                    projects.map(async (project) => {

                        const base = `/projects/${project._id}`;

                        const [open, resolved, activity] =
                            await Promise.all([

                                apiRequest(
                                    `${base}/issues?status=open&limit=1`,
                                    { token }
                                ),

                                apiRequest(
                                    `${base}/issues?status=resolved&limit=1`,
                                    { token }
                                ),

                                apiRequest(
                                    `${base}/activity`,
                                    { token }
                                )

                            ]);

                        return {
                            open: open.pagination.totalIssues,
                            resolved: resolved.pagination.totalIssues,
                            activities: activity.activities.map(item => ({
                                ...item,
                                projectId: project._id
                            }))
                        };

                    })

                );

                if (cancelled) return;

                setStats({

                    employees: employeeData?.users.length,

                    activeProjects: projects.filter(
                        project => project.status === "active"
                    ).length,

                    openIssues: projectDetails.reduce(
                        (total, project) => total + project.open, 0
                    ),

                    resolvedIssues: projectDetails.reduce(
                        (total, project) => total + project.resolved, 0
                    )

                });

                const recentActivities = projectDetails
                    .flatMap(project => project.activities)
                    .sort(
                        (a, b) =>
                            new Date(b.createdAt) -
                            new Date(a.createdAt)
                    )
                    .slice(0, 3);

                setActivities(recentActivities);

            } catch (error) {

                if (!cancelled) {
                    setError(error.message);
                }

            } finally {

                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        fetchDashboard();

        return () => {
            cancelled = true;
        };

    }, [token, isAdmin]);

    useEffect(() => {

        if (!loading && location.hash === "#recent-activity") {
            document.getElementById("recent-activity")
                ?.scrollIntoView({ behavior: "smooth" });
        }

    }, [loading, location.hash]);

    if (loading) return <p>Loading dashboard...</p>;

    if (error) return <p role="alert">{error}</p>;

    return (
        <DashboardOverview
            isAdmin={isAdmin}
            projects={projects}
            stats={stats}
            activities={activities}
        />
    );
}

export default Dashboard;
