import { Link } from "react-router-dom";
import { Users, FolderKanban, CircleDot, CircleCheck, Activity, ChevronRight } from "lucide-react";

export default function DashboardOverview({ isAdmin, projects, stats, activities }) {
    const cards = [
        {
            label: isAdmin ? "Total Employees" : "My Projects",
            icon: Users,
            value: isAdmin ? stats.employees : projects.length
        },
        {
            label: "Active Projects",
            icon: FolderKanban,
            value: stats.activeProjects
        },
        {
            label: "Open Issues",
            icon: CircleDot,
            value: stats.openIssues
        },
        {
            label: "Resolved Issues",
            icon: CircleCheck,
            value: stats.resolvedIssues
        }
    ];

    return (
        <section className="dt-overview">

            <h2>Overview</h2>

            <div className="dt-stat-grid">

                {cards.map(card => (

                    <div className="dt-stat-card" key={card.label}>

                        <card.icon aria-hidden="true" />
                        <p>{card.label}</p>

                        <strong>{card.value}</strong>

                    </div>

                ))}

            </div>

            <section className="dt-project-panel">
                <header><h2>Projects</h2><Link to="/projects">View all →</Link></header>
                {!projects.length && <p>No projects available yet.</p>}
                {projects.slice(0, 4).map(project => (
                    <Link className="dt-project-row" key={project._id} to={`/projects/${project._id}/issues`}>
                        <FolderKanban />
                        <strong>{project.name}</strong>
                        <span className="badge" data-state={project.status}>{project.status}</span>
                        <ChevronRight />
                    </Link>
                ))}
            </section>

            <section
                className="dt-activity-panel"
                id="recent-activity"
            >

                <h2>Recent activity</h2>

                {activities.length === 0 && (
                    <p>No recent activity</p>
                )}

                {activities.map((activity, index) => (

                    <Link
                        className="dt-activity-row"
                        key={activity._id || index}
                        to={`/projects/${activity.projectId}/activity`}
                    >

                        <Activity aria-hidden="true" />

                        <span>
                            {activity.message ||
                                activity.description ||
                                activity.action?.replaceAll("_", " ") ||
                                "Project activity"}
                        </span>
                        <small>{new Date(activity.createdAt).toLocaleDateString()}</small>
                        <ChevronRight />

                    </Link>

                ))}

            </section>

        </section>
    );
}
