import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";

const stateKey = "devtrack_github_flow";

export function GithubCallback() {
    const { token } = useAuth();
    const navigate = useNavigate();
    const started = useRef(false);
    const [{ path, state, code, problem }] = useState(() => {
        const params = new URLSearchParams(window.location.search);
        const [projectId, state] = (sessionStorage.getItem(stateKey) || "").split(":");
        if (!state || state !== params.get("state") || !/^[a-f0-9]{24}$/i.test(projectId)) {
            return { path: "/projects", problem: "Authorization expired. Reconnect from the project." };
        }
        const code = params.get("code");
        return { path: `/projects/${projectId}/github`, state, code,
            problem: code ? "" : "GitHub authorization cancelled." };
    });
    const [error, setError] = useState(problem);

    useEffect(() => {
        if (started.current) return;
        started.current = true;
        window.history.replaceState(window.history.state, "", "/github/callback");
        if (state) sessionStorage.removeItem(stateKey);
        if (problem) return;
        apiRequest(path + "/complete", { token, method: "POST", body: { state, code } })
            .then(() => navigate(path, { replace: true }))
            .catch(err => setError(err.message));
    }, [token, navigate, code, path, state, problem]);

    return error ? <div><p role="alert">{error}</p><Link to={path}>Back to project</Link></div>
        : <p role="status">Verifying repository access…</p>;
}

export default function ProjectGithub() {
    const { projectId } = useParams();
    const { token, user } = useAuth();
    const allowed = ["admin", "manager"].includes(user.role);
    const [data, setData] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const path = `/projects/${projectId}/github`;

    useEffect(() => {
        if (!allowed) return;
        let active = true;
        apiRequest(path, { token }).then(result => {
            if (active) setData(result);
        }).catch(err => { if (active) setError(err.message); });
        return () => { active = false; };
    }, [allowed, token, path]);

    async function connect(event) {
        event.preventDefault();
        const fullName = new FormData(event.currentTarget).get("repository").trim();
        setBusy(true);
        setError("");
        try {
            const { url, state } = await apiRequest(path + "/authorize", {
                token, method: "POST", body: { fullName }
            });
            sessionStorage.setItem(stateKey, projectId + ":" + state);
            window.location.assign(url);
        } catch (err) {
            setError(err.message);
            setBusy(false);
        }
    }

    async function disconnect(repo) {
        if (!window.confirm(`Disconnect ${repo.fullName}? Existing audit history will remain.`)) return;
        setBusy(true);
        setError("");
        try {
            await apiRequest(path + "/" + repo._id, { token, method: "DELETE" });
            setData({ ...data, repositories: data.repositories.filter(item => item._id !== repo._id) });
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    }

    if (!allowed) return <Navigate to="/projects" replace />;
    return <div>
        <h1>GitHub repositories</h1>
        {error && <p role="alert">{error}</p>}
        {!data && !error && <p role="status">Loading repositories…</p>}
        {data && <>
            {data.configured ? <>
                <p>Install the DevTrack GitHub App on the repository first. Authorize with a GitHub repository admin account. Project members will see linked commit summaries, branches and pull requests.</p>
                <form onSubmit={connect}>
                    <label>Repository<input name="repository" required placeholder="owner/repository" maxLength={140} /></label>
                    <button disabled={busy}>Connect with GitHub</button>
                </form>
            </> : <p>GitHub App configuration is missing on the server.</p>}
            {!data.repositories.length && <p>No repositories connected.</p>}
            {data.repositories.map(repo => <div className="dt-project-panel gh-row" key={repo._id}>
                <a href={"https://github.com/" + repo.fullName} target="_blank" rel="noreferrer">{repo.fullName}</a>
                <button disabled={busy} onClick={() => disconnect(repo)}>Disconnect</button>
            </div>)}
        </>}
    </div>;
}
