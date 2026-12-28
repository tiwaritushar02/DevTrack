import { useState, useEffect, useCallback } from "react";
import { useParams } from "react-router-dom";

import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import IssueAttachments from "../components/IssueAttachments";
function IssueDetails() {

    const { projectId, issueId } = useParams();
    const { user, token } = useAuth();

    const [project, setProject] = useState(null);
    const [issue, setIssue] = useState(null);

    const [comments, setComments] = useState([]);
    const [developers, setDevelopers] = useState([]);

    const [selectedDeveloper, setSelectedDeveloper] = useState("");
    const [comment, setComment] = useState("");

    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const projectPath = `/projects/${projectId}`;
    const issuePath = `${projectPath}/issues/${issueId}`;

    const canAssign = ["admin", "manager"].includes(user.role);


    // Fetch Issue Details

    const fetchDetails = useCallback(async () => {

        setLoading(true);
        setError("");

        try {

            const [
                projectData,
                issueData,
                commentData,
                memberData
            ] = await Promise.all([

                apiRequest(projectPath, { token }),

                apiRequest(issuePath, { token }),

                apiRequest(`${issuePath}/comments`, {
                    token
                }),

                canAssign
                    ? apiRequest(`${projectPath}/members`, { token })
                    : Promise.resolve({ members: [] })

            ]);

            setProject(projectData.project);
            setIssue(issueData.issue);
            setComments(commentData.comments);

            setDevelopers(
                memberData.members.filter(member =>
                    member.projectRole === "developer" &&
                    member.userId?.role === "developer"
                )
            );

        } catch (error) {
            setError(error.message);

        } finally {
            setLoading(false);
        }

    }, [projectPath, issuePath, token, canAssign]);


    useEffect(() => {

        fetchDetails();

    }, [fetchDetails]);


    // Reusable Function for API Updates

    const performAction = async (path, method, body) => {

        setSubmitting(true);
        setError("");

        try {

            await apiRequest(path, {
                method,
                token,
                body
            });

            await fetchDetails();

            return true;

        } catch (error) {

            setError(error.message);

            return false;

        } finally {

            setSubmitting(false);
        }
    };


    // Assign Issue

    const handleAssign = async (e) => {

        e.preventDefault();

        const success = await performAction(
            `${issuePath}/assign`,
            "PATCH",
            { assignedTo: selectedDeveloper }
        );

        if (success) {
            setSelectedDeveloper("");
        }
    };


    // Update Issue Status

    const handleStatusUpdate = async (status) => {

        await performAction(
            `${issuePath}/status`,
            "PATCH",
            { status }
        );
    };


    // Add Comment

    const handleComment = async (e) => {

        e.preventDefault();

        const success = await performAction(
            `${issuePath}/comments`,
            "POST",
            { content: comment }
        );

        if (success) {
            setComment("");
        }
    };


    if (loading) {
        return <p>Loading issue details...</p>;
    }

    if (!issue || !project) {
        return <p>{error || "Issue not found"}</p>;
    }


    // Determine Allowed Status Transitions

    const developerTransitions = {
        open: ["in_progress"],
        in_progress: ["resolved"],
        reopened: ["in_progress"]
    };

    let allowedStatuses = [];

    if (
        user.role === "developer" &&
        issue.assignedTo === user._id
    ) {
        allowedStatuses =
            developerTransitions[issue.status] || [];
    }

    if (
        user.role === "tester" &&
        issue.status === "resolved"
    ) {
        allowedStatuses = ["closed", "reopened"];
    }

    const isArchived = project.status === "archived";


    return (
        <div className="issue-details">

            <h1>{issue.title}</h1>

            <p>{issue.description}</p>

            <span className="badge" data-state={issue.priority}>{issue.priority} priority</span>
            <span className="badge">{issue.issueType}</span>
            <span className="badge" data-state={issue.status}>{issue.status.replaceAll("_", " ")}</span>

            <p>
                Assignment: {
                    issue.assignedTo
                        ? "Assigned"
                        : "Unassigned"
                }
            </p>

            {error && <p role="alert">{error}</p>}


            {/* Manager Assignment */}

            {canAssign &&
                !isArchived &&
                ["open", "reopened"].includes(issue.status) && (

                <form onSubmit={handleAssign}>

                    <h3>Assign Developer</h3>

                    <label>Developer
                        <select aria-label="Developer"
                            value={selectedDeveloper}
                            onChange={e =>
                                setSelectedDeveloper(e.target.value)
                            }
                            required
                        >

                            <option value="">
                                Select Developer
                            </option>

                            {developers.map(member => (

                                <option
                                    key={member._id}
                                    value={member.userId._id}
                                >
                                    {member.userId.name}
                                </option>

                            ))}

                        </select>
                    </label>

                    <button
                        disabled={submitting || !selectedDeveloper}
                    >
                        Assign
                    </button>

                </form>
            )}


                      {/* Status Updates */}

            {!isArchived && allowedStatuses.map(status => (

                <button
                    key={status}
                    disabled={submitting}
                    onClick={() => handleStatusUpdate(status)}
                >
                    Mark as {status.replace("_", " ")}
                </button>

            ))}


            {/* Issue Attachments */}

            <IssueAttachments
                issuePath={issuePath}
                isArchived={isArchived}
            />


            {/* Comments */}

            <h2>Comments ({comments.length})</h2>

            {comments.map(item => (

                <div className="comment" key={item._id}>

                    <strong>
                        {item.authorId?.name || "Unknown User"}
                    </strong>

                    <p>{item.authorId?.role}</p>

                    <p>{item.content}</p>

                    <small>
                        {new Date(item.createdAt).toLocaleString()}
                    </small>

                </div>

            ))}


            {!isArchived && (

                <form onSubmit={handleComment}>

                    <label>Write a comment...
                        <textarea
                            placeholder="Write a comment..."
                            value={comment}
                            onChange={e => setComment(e.target.value)}
                            maxLength={2000}
                            required
                        />
                    </label>

                    <button
                        disabled={submitting || !comment.trim()}
                    >
                        Add Comment
                    </button>

                </form>
            )}

        </div>
    );
}

export default IssueDetails;