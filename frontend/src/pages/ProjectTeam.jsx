import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

function ProjectTeam() {

    const { projectId } = useParams();
    const { token } = useAuth();

    const [project, setProject] = useState(null);
    const [members, setMembers] = useState([]);
    const [availableUsers, setAvailableUsers] = useState([]);

    const [selectedUser, setSelectedUser] = useState("");

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    const projectPath = `/projects/${projectId}`;


    // Fetch Project and Team

    const fetchTeam = useCallback(async () => {

        setLoading(true);
        setError("");

        try {

            const [projectData, memberData, userData] =
                await Promise.all([

                    apiRequest(projectPath, { token }),

                    apiRequest(`${projectPath}/members`, {
                        token
                    }),

                    apiRequest(`${projectPath}/available-members`, {
                        token
                    })

                ]);

            setProject(projectData.project);
            setMembers(memberData.members);
            setAvailableUsers(userData.users);
            setSelectedUser("");

        } catch (error) {
            setError(error.message);

        } finally {
            setLoading(false);
        }

    }, [token, projectPath]);


    useEffect(() => {
        fetchTeam();
    }, [fetchTeam]);


    // Add Member

    const handleAddMember = async (e) => {

        e.preventDefault();

        setSubmitting(true);
        setError("");

        try {

            await apiRequest(`${projectPath}/members`, {
                method: "POST",
                token,
                body: {
                    userId: selectedUser
                }
            });

            await fetchTeam();

        } catch (error) {
            setError(error.message);

        } finally {
            setSubmitting(false);
        }
    };


    // Remove Member

    const handleRemoveMember = async (userId) => {

        setSubmitting(true);
        setError("");

        try {

            await apiRequest(
                `${projectPath}/members/${userId}`,
                {
                    method: "DELETE",
                    token
                }
            );

            await fetchTeam();

        } catch (error) {
            setError(error.message);

        } finally {
            setSubmitting(false);
        }
    };


    if (loading) {
        return <p>Loading team...</p>;
    }

    if (!project) {
        return <p>{error || "Project not found"}</p>;
    }


    return (
        <div className="team-page">

            <h1>{project.name}</h1>
            <h2>Team Management</h2>

            {error && <p role="alert">{error}</p>}

            <h3>Total Members: {members.length}</h3>

            {project.status !== "archived" && (

                <form onSubmit={handleAddMember}>

                    <label>New member
                        <select aria-label="New member"
                            value={selectedUser}
                            onChange={e =>
                                setSelectedUser(e.target.value)
                            }
                            required
                        >

                            <option value="">
                                Select Employee
                            </option>

                            {availableUsers.map(employee => (

                                <option
                                    key={employee._id}
                                    value={employee._id}
                                >
                                    {employee.name} - {employee.role}
                                </option>

                            ))}

                        </select>
                    </label>

                    <button
                        type="submit"
                        disabled={!selectedUser || submitting}
                    >
                        Add Member
                    </button>

                </form>
            )}

            <div className="dt-table"><table>

                <thead>

                    <tr>
                        <th>Name</th>
                        <th>Email</th>
                        <th>Project Role</th>
                        <th>Action</th>
                    </tr>

                </thead>

                <tbody>

                    {members.map(member => (

                        <tr key={member._id}>

                            <td>{member.userId?.name}</td>

                            <td>{member.userId?.email}</td>

                            <td>{member.projectRole}</td>

                            <td>

                                <button
                                    onClick={() =>
                                        handleRemoveMember(
                                            member.userId._id
                                        )
                                    }
                                    disabled={
                                        submitting ||
                                        !member.userId ||
                                        project.status === "archived"
                                    }
                                >
                                    Remove
                                </button>

                            </td>

                        </tr>

                    ))}

                </tbody>

            </table></div>

        </div>
    );
}

export default ProjectTeam;