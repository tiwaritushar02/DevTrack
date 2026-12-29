import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import "../styles/history.css";

function description({ action, message, previousValue: before, newValue: after }) {
    if (after == null) return message;
    switch (action) {
        case "issue_created": return `Created “${after.title}” · ${after.priority} priority`;
        case "issue_assigned": return `Assigned to ${after.name}`;
        case "issue_reassigned": return `Reassigned from ${before.name} to ${after.name}`;
        case "issue_status_changed": return `Status changed from ${before} to ${after}`.replaceAll("_", " ");
        case "issue_priority_changed": return `Priority changed from ${before} to ${after}`;
        case "comment_added": return `Commented “${after.content}”`;
        case "attachment_added": return `Attached ${after.name}`;
        default: return message;
    }
}

export default function IssueHistory({ issuePath }) {
    const { token } = useAuth();
    const [page, setPage] = useState(1);
    const [result, setResult] = useState(null);
    const [error, setError] = useState("");
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        apiRequest(`${issuePath}/activity?page=${page}&limit=10`, { token })
            .then(data => { if (active) setResult(data); })
            .catch(err => { if (active) setError(err.message); });
        return () => { active = false; };
    }, [issuePath, token, page, attempt]);

    function go(next) {
        setResult(null);
        setPage(next);
    }

    return (
        <section className="issue-history" aria-label="Issue activity">
            <h2>Activity history</h2>
            {error ? <div><p role="alert">{error}</p>
                <button onClick={() => { setError(""); setAttempt(n => n + 1); }}>Retry</button>
            </div> : !result ? <p role="status">Loading activity…</p> :
                !result.activities.length ? <p>No activity recorded yet.</p> :
                <>
                    <ol>
                        {result.activities.map(event => (
                            <li key={event._id}>
                                <strong>{event.github ? "GitHub · @" + event.github.actor : event.actorId?.name || "Former user"}</strong>
                                <time dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString()}</time>
                                <p>{description(event)}</p>
                            </li>
                        ))}
                    </ol>
                    {result.pagination.totalPages > 1 &&
                        <nav aria-label="Activity pages">
                            <button disabled={page === 1} onClick={() => go(page - 1)}>Newer</button>
                            <small>Page {page} of {result.pagination.totalPages}</small>
                            <button disabled={page >= result.pagination.totalPages} onClick={() => go(page + 1)}>Older</button>
                        </nav>}
                </>}
        </section>
    );
}
