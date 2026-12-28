import { useState, useEffect, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

function Employees() {

    const { token } = useAuth();

    const [employees, setEmployees] = useState([]);
    const [search, setSearch] = useState("");
    const query = search.trim().toLowerCase();
    const matches = employees.filter(item =>
        [item.name, item.email, item.role].some(field => field?.toLowerCase().includes(query))
    );

    const [showForm, setShowForm] = useState(false);

    const [formData, setFormData] = useState({
        name: "",
        email: "",
        password: "",
        role: "developer"
    });

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [listError, setListError] = useState("");
    const [formError, setFormError] = useState("");
    const [success, setSuccess] = useState("");


    // Fetch Employees

    const fetchEmployees = useCallback(async () => {

        setLoading(true);
        setListError("");

        try {

            const data = await apiRequest("/users", {
                token
            });

            setEmployees(data.users);

        } catch (error) {
            setListError(error.message);

        } finally {
            setLoading(false);
        }

    }, [token]);


    useEffect(() => {

        fetchEmployees();

    }, [fetchEmployees]);


    // Handle Form Input

    const handleChange = (e) => {

        const { name, value } = e.target;

        setFormData(previous => ({
            ...previous,
            [name]: value
        }));
    };


    // Create Employee

    const handleSubmit = async (e) => {

        e.preventDefault();

        setSubmitting(true);
        setFormError("");
        setSuccess("");

        try {

            await apiRequest("/users", {
                method: "POST",
                token,
                body: formData
            });

            setSuccess("Employee created successfully");

            setFormData({
                name: "",
                email: "",
                password: "",
                role: "developer"
            });

            setShowForm(false);

            await fetchEmployees();

        } catch (error) {
            setFormError(error.message);

        } finally {
            setSubmitting(false);
        }
    };


    return (
        <div className="employees-page">

            <h1>Employee Management</h1>

            <button
                onClick={() => {
                    setShowForm(!showForm);
                    setFormError("");
                }}
                disabled={submitting}
            >
                {showForm ? "Cancel" : "Add Employee"}
            </button>

            {success && <p role="status">{success}</p>}

            {showForm && (

                <form onSubmit={handleSubmit}>

                    <label>Employee Name
                        <input
                            type="text"
                            name="name"
                            placeholder="Employee Name"
                            value={formData.name}
                            onChange={handleChange}
                            required
                        />
                    </label>

                    <label>Employee Email
                        <input
                            type="email"
                            name="email"
                            placeholder="Employee Email"
                            value={formData.email}
                            onChange={handleChange}
                            required
                        />
                    </label>

                    <label>Initial Password
                        <input
                            type="password"
                            name="password"
                            placeholder="Initial Password"
                            value={formData.password}
                            onChange={handleChange}
                            autoComplete="new-password"
                            minLength={8}
                            required
                        />
                    </label>

                    <label>Employee role
                        <select aria-label="Employee role"
                            name="role"
                            value={formData.role}
                            onChange={handleChange}
                        >
                            <option value="manager">
                                Project Manager
                            </option>

                            <option value="developer">
                                Developer
                            </option>

                            <option value="tester">
                                Tester
                            </option>
                        </select>
                    </label>

                    {formError && <p role="alert">{formError}</p>}

                    <button
                        type="submit"
                        disabled={submitting}
                    >
                        {submitting
                            ? "Creating..."
                            : "Create Employee"}
                    </button>

                </form>
            )}

            <div className="dt-directory">
                <h2>Total Employees: {employees.length}</h2>
                <label>Search employees
                    <input type="search" aria-label="Search employees" placeholder="Search by name, email or role"
                        value={search} onChange={e => setSearch(e.target.value)} />
                </label>
            </div>
            {!loading && query && !matches.length && (
                <p role="status">No matching employees. Try another search.</p>
            )}

            {loading && <p>Loading employees...</p>}

            {listError && <p>{listError}</p>}

            {!loading && !listError && (

                <div className="dt-table"><table>

                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Role</th>
                            <th>Status</th>
                        </tr>
                    </thead>

                    <tbody>

                        {matches.map(employee => (

                            <tr key={employee._id}>

                                <td>{employee.name}</td>
                                <td>{employee.email}</td>
                                <td>{employee.role}</td>

                                <td>
                                    {employee.isActive
                                        ? "Active"
                                        : "Inactive"}
                                </td>

                            </tr>

                        ))}

                    </tbody>

                </table></div>
            )}

        </div>
    );
}

export default Employees;