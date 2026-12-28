import { Outlet, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function DashboardLayout() {

    const { user, logout } = useAuth();

    return (
        <div className="dashboard-layout">

            <aside className="sidebar">

                <h2>DevTrack</h2>

                <nav>
                    <Link to="/dashboard">
                        Dashboard
                    </Link>
                </nav>

                <button onClick={logout}>
                    Logout
                </button>

            </aside>

            <main className="dashboard-main">

                <header>
                    <span>{user.name}</span>
                    <p>{user.role}</p>
                </header>

                <Outlet />

            </main>

        </div>
    );
}
<Link to="/projects">Projects</Link>
export default DashboardLayout;
