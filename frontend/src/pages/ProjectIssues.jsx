import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

const initialForm = {
    title: "",
    description: "",
    issueType: "bug",
    priority: "medium"
};

const initialFilters = {
    search: "",
    status: "",
    priority: "",
    sort: "latest",
    page: 1
};

function ProjectIssues() {

    const { projectId } = useParams();
    const { user, token } = useAuth();

    const [project, setProject] = useState(null);
    const [issues, setIssues] = useState([]);

    const [formData, setFormData] = useState(initialForm);
    const [filters, setFilters] = useState(initialFilters);

    const [searchInput, setSearchInput] = useState("");

    const [pagination, setPagination] = useState({
        currentPage: 1,
        totalIssues: 0,
        totalPages: 0
    });

    const [showForm, setShowForm] = useState(false);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [error, setError] = useState("");

    const projectPath = `/projects/${projectId}`;

    const canCreateIssue =
        ["admin", "manager", "tester"].includes(user.role);


    // Fetch Issues

    useEffect(() => {

        let active = true;

        const fetchIssues = async () => {

            setLoading(true);
            setError("");

            try {

                const query = new URLSearchParams({
                    page: String(filters.page),
                    limit: "10",
                    sort: filters.sort
                });

                if (filters.search) {
                    query.set("search", filters.search);
                }

                if (filters.status) {
                    query.set("status", filters.status);
                }

                if (filters.priority) {
                    query.set("priority", filters.priority);
                }

                const [projectData, issueData] =
                    await Promise.all([

                        apiRequest(projectPath, { token }),

                        apiRequest(
                            `${projectPath}/issues?${query.toString()}`,
                            { token }
                        )

                    ]);

                if (active) {
                    setProject(projectData.project);
                    setIssues(issueData.issues);
                    setPagination(issueData.pagination);
                }

            } catch (error) {

                if (active) {
                    setError(error.message);
                }

            } finally {

                if (active) {
                    setLoading(false);
                }
            }
        };

        fetchIssues();

        return () => {
            active = false;
        };

    }, [token, projectPath, filters]);


    // Handle Issue Form

    const handleChange = (e) => {

        const { name, value } = e.target;

        setFormData(previous => ({
            ...previous,
            [name]: value
        }));
    };


    // Create Issue

    const handleCreateIssue = async (e) => {

        e.preventDefault();

        setSubmitting(true);
        setError("");

        try {

            await apiRequest(`${projectPath}/issues`, {
                method: "POST",
                token,
                body: formData
            });

            setFormData(initialForm);
            setShowForm(false);
            setSearchInput("");

            setFilters({ ...initialFilters });

        } catch (error) {
            setError(error.message);

        } finally {
            setSubmitting(false);
        }
    };


    // Update Filters

    const updateFilter = (name, value) => {

        setFilters(previous => ({
            ...previous,
            [name]: value,
            page: 1
        }));
    };


    return (
        <div className="issues-page">

            <h1>{project?.name}</h1>
            <h2>Issue Tracking</h2>

            {error && <p role="alert">{error}</p>}

            {canCreateIssue &&
                project &&
                project.status !== "archived" && (

                <button
                    onClick={() => setShowForm(!showForm)}
                    disabled={submitting}
                >
                    {showForm ? "Cancel" : "Create Issue"}
                </button>

            )}


            {/* Create Issue Form */}

            {showForm && (

                <form onSubmit={handleCreateIssue}>

                    <label>Issue Title
                        <input
                            type="text"
                            name="title"
                            placeholder="Issue Title"
                            value={formData.title}
                            onChange={handleChange}
                            required
                        />
                    </label>

                    <label>Issue Description
                        <textarea
                            name="description"
                            placeholder="Issue Description"
                            value={formData.description}
                            onChange={handleChange}
                        />
                    </label>

                    <label>Issue type
                        <select aria-label="Issue type"
                            name="issueType"
                            value={formData.issueType}
                            onChange={handleChange}
                        >
                            <option value="bug">Bug</option>
                            <option value="task">Task</option>
                            <option value="improvement">
                                Improvement
                            </option>
                        </select>
                    </label>

                    <label>Priority
                        <select aria-label="Priority"
                            name="priority"
                            value={formData.priority}
                            onChange={handleChange}
                        >
                            <option value="low">Low</option>
                            <option value="medium">Medium</option>
                            <option value="high">High</option>
                            <option value="critical">Critical</option>
                        </select>
                    </label>

                    <button disabled={submitting}>
                        {submitting ? "Creating..." : "Submit Issue"}
                    </button>

                </form>
            )}


            <div className="dt-filters">

            <form onSubmit={e => {
                e.preventDefault();
                updateFilter("search", searchInput);
            }}>

                <input
                    type="text"
                    placeholder="Search issues..."
                    value={searchInput}
                    onChange={e => setSearchInput(e.target.value)}
                    maxLength={100}
                />

                <button type="submit">
                    Search
                </button>

            </form>


            {/* Status Filter */}

            <select aria-label="Filter by status"
                value={filters.status}
                onChange={e =>
                    updateFilter("status", e.target.value)
                }
            >
                <option value="">All Statuses</option>
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
                <option value="reopened">Reopened</option>
            </select>


            {/* Priority Filter */}

            <select aria-label="Filter by priority"
                value={filters.priority}
                onChange={e =>
                    updateFilter("priority", e.target.value)
                }
            >
                <option value="">All Priorities</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="critical">Critical</option>
            </select>


            {/* Sorting */}

            <select aria-label="Sort issues"
                value={filters.sort}
                onChange={e =>
                    updateFilter("sort", e.target.value)
                }
            >
                <option value="latest">Newest First</option>
                <option value="oldest">Oldest First</option>
            </select>


            {/* Clear Filters */}

            <button onClick={() => {
                setSearchInput("");
                setFilters({ ...initialFilters });
            }}>
                Clear Filters
            </button>


            </div>

            <h3>Total Issues: {pagination.totalIssues}</h3>

            {loading && <p>Loading issues...</p>}

            {!loading && !issues.length && !error && (
                <p>No issues found.</p>
            )}

            {!loading && issues.map(issue => (

                <div
                    className="issue-card"
                    key={issue._id}
                >

                    <span className="dt-issue-key">{issue.issueKey}</span>
                    <h3>{issue.title}</h3>

                    <p>{issue.description}</p>

                    <span className="badge">{issue.issueType}</span>

                    <span className="badge" data-state={issue.priority}>{issue.priority} priority</span>

                    <span className="badge" data-state={issue.status}>{issue.status.replaceAll("_", " ")}</span>

                    {/* View Issue Details */}

                    <Link to={`/projects/${projectId}/issues/${issue._id}`}>
                        View Details
                    </Link>

                </div>

            ))}


            {/* Pagination */}

            <button
                disabled={loading || filters.page <= 1}
                onClick={() =>
                    setFilters(previous => ({
                        ...previous,
                        page: previous.page - 1
                    }))
                }
            >
                Previous
            </button>

            <span>
                Page {pagination.totalPages
                    ? pagination.currentPage
                    : 0} of {pagination.totalPages}
            </span>

            <button
                disabled={
                    loading ||
                    filters.page >= pagination.totalPages
                }
                onClick={() =>
                    setFilters(previous => ({
                        ...previous,
                        page: previous.page + 1
                    }))
                }
            >
                Next
            </button>

        </div>
    );
}

export default ProjectIssues;