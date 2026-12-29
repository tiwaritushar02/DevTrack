import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

const types = { commit: "Commits", branch: "Branches", pull_request: "Pull requests" };

export default function IssueGithub({ issuePath, issueKey }) {
    const { token } = useAuth();
    const [links, setLinks] = useState(null);
    const [error, setError] = useState("");
    const [refresh, setRefresh] = useState(0);
    useEffect(() => {
        let active = true;
        apiRequest(issuePath + "/github", { token }).then(data => {
            if (active) setLinks(data.links);
        }).catch(err => { if (active) setError(err.message); });
        return () => { active = false; };
    }, [issuePath, token, refresh]);

    return <section className="dt-project-panel gh-issue" aria-label="GitHub development">
        <div className="gh-row">
            <h2>GitHub</h2>
            <button onClick={() => { setError(""); setLinks(null); setRefresh(n => n + 1); }}>Refresh links</button>
        </div>
        {error && <p role="alert">{error}</p>}
        {!links && !error && <p role="status">Loading GitHub links…</p>}
        {links?.length === 0 && <p>No links yet. Mention {issueKey} in a connected repository’s commit message or pull request description.</p>}
        {links && Object.entries(types).map(([type, label]) => {
            const rows = links.filter(link => link.resource.startsWith(type + ":"));
            return rows.length > 0 && <div key={type}>
                <h3>{label}</h3>
                {rows.map(link => <div className="gh-row" key={link.connectionId + link.resource}>
                    <div>
                        <a href={link.url} target="_blank" rel="noreferrer">{link.title}</a>
                        <small>{link.repository} · {link.branch} · @{link.actor}</small>
                    </div>
                    <span className="badge" data-state={link.status}>{link.status}</span>
                </div>)}
            </div>;
        })}
    </section>;
}
