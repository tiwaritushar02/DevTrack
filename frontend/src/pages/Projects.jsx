import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import { Link } from "react-router-dom";

const initialForm = {
    name: "",
    description: "",
    managerId: "",
    status: "planning"
};

function Projects() {

    const { user, token } = useAuth();

    const [projects, setProjects] = useState([]);
    const [search, setSearch] = useState("");
    const query = search.trim().toLowerCase();
    const matches = projects.filter(item =>
        [item.name, item.description, item.status].some(field => field?.toLowerCase().includes(query))
    );

    const [managers, setManagers] = useState([]);

    const [showForm, setShowForm] = useState(false);
    const [editingId, setEditingId] = useState(null);

    const [formData, setFormData] = useState(initialForm);

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    const canManage = ["admin", "manager"].includes(user.role);


    // Fetch Projects

    const fetchProjects = useCallback(async () => {

        setLoading(true);
        setError("");

        try {

            const data = await apiRequest("/projects", {
                token
            });

            setProjects(data.projects);

            if (user.role === "admin") {

                const employeeData = await apiRequest("/users", {
                    token
                });

                setManagers(
                    employeeData.users.filter(
                        employee =>
                            employee.role === "manager" &&
                            employee.isActive
                    )
                );
            }

        } catch (error) {
            setError(error.message);

        } finally {
            setLoading(false);
        }

    }, [token, user.role]);


    useEffect(() => {
        fetchProjects();
    }, [fetchProjects]);


    // Handle Form Changes

    const handleChange = (e) => {

        const { name, value } = e.target;

        setFormData(previous => ({
            ...previous,
            [name]: value
        }));
    };


    // Reset Form

    const resetForm = () => {

        setFormData(initialForm);
        setEditingId(null);
        setShowForm(false);
    };


    // Create or Update Project

    const handleSubmit = async (e) => {

        e.preventDefault();

        setSubmitting(true);
        setError("");

        try {

            if (editingId) {

                await apiRequest(`/projects/${editingId}`, {
                    method: "PATCH",
                    token,
                    body: {
                        name: formData.name,
                        description: formData.description,
                        status: formData.status
                    }
                });

            } else {

                const body = {
                    name: formData.name,
                    description: formData.description
                };

                if (user.role === "admin") {
                    body.managerId = formData.managerId;
                }

                await apiRequest("/projects", {
                    method: "POST",
                    token,
                    body
                });
            }

            resetForm();

            await fetchProjects();

        } catch (error) {
            setError(error.message);

        } finally {
            setSubmitting(false);
        }
    };


    // Edit Project

    const handleEdit = (project) => {

        setEditingId(project._id);

        setFormData({
            name: project.name,
            description: project.description,
            status: project.status,
            managerId: project.managerId
        });

        setShowForm(true);
    };


    // Archive Project

    const handleArchive = async (id) => {

        setSubmitting(true);
        setError("");

        try {

            await apiRequest(`/projects/${id}`, {
                method: "PATCH",
                token,
                body: {
                    status: "archived"
                }
            });

            resetForm();

            await fetchProjects();

        } catch (error) {
            setError(error.message);

        } finally {
            setSubmitting(false);
        }
    };


    return (
        <div className="projects-page">

            <h1>Project directory</h1>

            {canManage && (
                <button
                    disabled={submitting}
                    onClick={() => {
                        resetForm();
                        setShowForm(true);
                    }}
                >
                    Create Project
                </button>
            )}

            {error && <p role="alert">{error}</p>}

            {showForm && canManage && (

                <form onSubmit={handleSubmit}>

                    <h2>
                        {editingId ? "Edit Project" : "New Project"}
                    </h2>

                    <label>Project Name
                        <input
                            type="text"
                            name="name"
                            placeholder="Project Name"
                            value={formData.name}
                            onChange={handleChange}
                            required
                        />
                    </label>

                    <label>Project Description
                        <textarea
                            name="description"
                            placeholder="Project Description"
                            value={formData.description}
                            onChange={handleChange}
                        />
                    </label>

                    {user.role === "admin" && !editingId && (

                        <label>Project manager
                            <select aria-label="Project manager"
                                name="managerId"
                                value={formData.managerId}
                                onChange={handleChange}
                                required
                            >

                                <option value="">
                                    Select Project Manager
                                </option>

                                {managers.map(manager => (

                                    <option
                                        key={manager._id}
                                        value={manager._id}
                                    >
                                        {manager.name}
                                    </option>

                                ))}

                            </select>
                        </label>
                    )}

                    {editingId && (

                        <label>Project status
                            <select aria-label="Project status"
                                name="status"
                                value={formData.status}
                                onChange={handleChange}
                            >
                                <option value="planning">Planning</option>
                                <option value="active">Active</option>
                                <option value="completed">Completed</option>
                                <option value="archived">Archived</option>
                            </select>
                        </label>
                    )}

                    <button
                        type="submit"
                        disabled={submitting}
                    >
                        {submitting
                            ? "Saving..."
                            : editingId
                                ? "Update Project"
                                : "Create Project"}
                    </button>

                    <button
                        type="button"
                        onClick={resetForm}
                        disabled={submitting}
                    >
                        Cancel
                    </button>

                </form>

            )}

            <div className="dt-directory">
                <h2>Total Projects: {projects.length}</h2>
                <label>Search projects
                    <input type="search" aria-label="Search projects" placeholder="Search by name, description or status"
                        value={search} onChange={e => setSearch(e.target.value)} />
                </label>
            </div>
            {!loading && query && !matches.length && (
                <p role="status">No matching projects. Try another search.</p>
            )}

            {loading && <p>Loading projects...</p>}

            {!loading && !error && !projects.length && (
                <p>No projects available.</p>
            )}

            {!loading && (

                <div className="project-list">

                    {matches.map(project => (

                        <div
                            className="project-card"
                            key={project._id}
                        >

                            <h2>{project.name}</h2>

                            <p>{project.description}</p>

                            <span className="badge" data-state={project.status}>{project.status}</span>

                            <Link to={`/projects/${project._id}/issues`}>
                                View Issues
                            </Link>
                            {canManage && <Link to={`/projects/${project._id}/team`}>Team</Link>}
                            <Link to={`/projects/${project._id}/analytics`}>Analytics</Link>
                            <Link to={`/projects/${project._id}/activity`}>
                            Progress & Activity
                            </Link>
                            {canManage && (

                                <div>

                                    <button
                                        onClick={() => handleEdit(project)}
                                        disabled={submitting}
                                    >
                                        Edit
                                    </button>

                                    <button
                                        onClick={() =>
                                            handleArchive(project._id)
                                        }
                                        disabled={
                                            submitting ||
                                            project.status === "archived"
                                        }
                                    >
                                        Archive
                                    </button>

                                </div>

                            )}

                        </div>

                    ))}

                </div>
            )}

        </div>
    );
}

export default Projects;