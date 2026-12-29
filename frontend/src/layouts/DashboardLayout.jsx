import useInbox from "../services/useInbox";
import { Outlet, NavLink, Link, useLocation, useParams } from "react-router-dom";
import { Bell, LayoutDashboard, Users, FolderKanban, Activity, LogOut } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import "@fontsource/inter/500.css";
import "@fontsource/inter/700.css";
import "../styles/dashboard.css";
import "../styles/workspace.css";

export default function DashboardLayout() {
    const { user, logout, token } = useAuth();
    const inbox = useInbox(token);
    const { pathname, hash } = useLocation();
    const { projectId } = useParams();
    const home = `/${user.role}/dashboard`;
    const project = `/projects/${projectId}`;
    const canManage = ["admin", "manager"].includes(user.role);
    const role = user.role[0].toUpperCase() + user.role.slice(1);
    const title = pathname === home ? role + " Dashboard"
        : pathname === "/admin/employees" ? "Employees"
        : pathname === "/notifications" ? "Notifications" : "Projects";

    return (
        <div className="dt-layout">
            <aside className="dt-sidebar">
                <h1>DevTrack</h1>
                <nav className="dt-navigation" aria-label="Workspace">
                    <NavLink to={home} className={({isActive}) => isActive && !hash ? "active" : ""}>
                        <LayoutDashboard />Dashboard
                    </NavLink>
                    {user.role === "admin" && <NavLink to="/admin/employees"><Users />Employees</NavLink>}
                    <NavLink to="/projects"><FolderKanban />Projects</NavLink>
                    <Link className={hash === "#recent-activity" ? "active" : ""} to={home + "#recent-activity"}>
                        <Activity />Activity Logs
                    </Link>
                </nav>
                <button className="dt-logout" onClick={logout}><LogOut />Logout</button>
            </aside>
            <div className="dt-workspace">
                <header className="dt-topbar">
                    <h2>{title}</h2>
                    <div className="dt-topbar-right">
                        <NavLink className="dt-bell" to="/notifications"
                            aria-label={`Notifications, ${inbox.unreadCount} unread`}>
                            <Bell />
                            {inbox.unreadCount > 0 && <span aria-live="polite">{inbox.unreadCount}</span>}
                        </NavLink>
                        <div className="dt-profile">{user.name}<small>{role}</small></div>
                        <div className="dt-avatar" title={user.name}>{user.name[0].toUpperCase()}</div>
                    </div>
                </header>
                <main className="dt-main">
                    {projectId && <nav className="dt-tabs" aria-label="Project">
                        <Link to="/projects">All projects</Link>
                        <NavLink to={project + "/issues"}>Issues</NavLink>
                        <NavLink to={project + "/board"}>Kanban Board</NavLink>
                        {canManage && <NavLink to={project + "/team"}>Team</NavLink>}
                        {canManage && <NavLink to={project + "/github"}>GitHub</NavLink>}
                        <NavLink to={project + "/analytics"}>Analytics</NavLink>
                        <NavLink to={project + "/activity"}>Activity</NavLink>
                    </nav>}
                    <Outlet context={inbox} />
                </main>
            </div>
        </div>
    );
}
