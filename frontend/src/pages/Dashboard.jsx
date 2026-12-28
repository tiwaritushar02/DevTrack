import { useAuth } from "../context/AuthContext";

function Dashboard() {

    const { user } = useAuth();

    const dashboardTitles = {
        admin: "Admin Dashboard",
        manager: "Project Manager Dashboard",
        developer: "Developer Dashboard",
        tester: "Tester Dashboard"
    };

    return (
        <div>
            <h1>{dashboardTitles[user.role]}</h1>
            <h2>Welcome, {user.name}</h2>

            <p>Email: {user.email}</p>
            <p>Role: {user.role}</p>
        </div>
    );
}
<Route
    element={
        <ProtectedRoute allowedRoles={["admin", "manager"]} />
    }
>
    <Route
        path="/projects/:projectId/team"
        element={<ProjectTeam />}
    />

</Route>
export default Dashboard;