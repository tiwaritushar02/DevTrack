import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
    BarChart, Bar, CartesianGrid, LineChart, Line, ResponsiveContainer,
    Tooltip, XAxis, YAxis, Legend, LabelList
} from "recharts";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import { statuses } from "../services/issueStatus";
import "../styles/analytics.css";

const blue = "#1965ce";
const green = "#087d68";
const axis = { axisLine: false, tickLine: false, tick: { fill: "#536580", fontSize: 12 } };

function duration(ms) {
    if (ms == null) return "—";
    if (ms < 60000) return "<1 min";
    if (ms < 3600000) return Math.round(ms / 60000) + " min";
    if (ms < 86400000) return (ms / 3600000).toFixed(1) + " h";
    return (ms / 86400000).toFixed(1) + " days";
}

function Distribution({ title, values, color }) {
    const rows = Object.entries(values).map(([key, count]) => ({
        name: statuses[key] || key[0].toUpperCase() + key.slice(1), count
    }));
    return <section className="pa-panel">
        <h2>{title}</h2>
        <ResponsiveContainer width="100%" height={205}>
            <BarChart data={rows} layout="vertical" margin={{ right: 38 }} barSize={15}>
                <XAxis type="number" hide domain={[0, max => Math.max(max, 1)]} />
                <YAxis {...axis} type="category" dataKey="name" width={88} />
                <Tooltip cursor={{ fill: "#f1f5fa" }} />
                <Bar dataKey="count" name="Issues" fill={color} radius={[0, 5, 5, 0]} isAnimationActive={false}>
                    <LabelList dataKey="count" position="right" fontSize={13} />
                </Bar>
            </BarChart>
        </ResponsiveContainer>
    </section>;
}

// Keep missing periods at zero rather than drawing a line through gaps.
function fillPeriods(rows, weekly) {
    if (rows.length < 2) return rows;
    const values = new Map(rows.map(row => [row.date, row]));
    const cursor = new Date(rows[0].date);
    const end = new Date(rows.at(-1).date);
    const points = [];
    while (cursor <= end) {
        const date = cursor.toISOString().slice(0, 10);
        points.push(values.get(date) || { date, created: 0, resolved: 0 });
        if (weekly) cursor.setUTCDate(cursor.getUTCDate() + 7);
        else cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    }
    return points;
}

function Trends({ data }) {
    const [weekly, setWeekly] = useState(true);
    const rows = fillPeriods(weekly ? data.weekly : data.monthly, weekly);
    const format = new Intl.DateTimeFormat("en", {
        timeZone: "UTC", month: "short", ...(weekly ? { day: "numeric" } : { year: "2-digit" })
    });
    return <section className="pa-panel">
        <div className="pa-heading">
            <h2>Issue trends</h2>
            <div className="pa-switch">
                <button aria-pressed={weekly} onClick={() => setWeekly(true)}>Weekly</button>
                <button aria-pressed={!weekly} onClick={() => setWeekly(false)}>Monthly</button>
            </div>
        </div>
        <ResponsiveContainer width="100%" height={265}>
            <LineChart data={rows} margin={{ top: 16, right: 24, bottom: 8 }}>
                <CartesianGrid stroke="#e3eaf3" vertical={false} />
                <XAxis {...axis} dataKey="date" minTickGap={24} tickFormatter={date => format.format(new Date(date))} />
                <YAxis {...axis} allowDecimals={false} width={38} />
                <Tooltip labelFormatter={date => weekly ? "Week of " + date : date.slice(0, 7)} />
                <Legend />
                <Line name="Created" dataKey="created" stroke={blue} strokeWidth={3} dot={rows.length < 25} isAnimationActive={false} />
                <Line name="First resolved" dataKey="resolved" stroke={green} strokeWidth={3} strokeDasharray="6 3" dot={rows.length < 25} isAnimationActive={false} />
            </LineChart>
        </ResponsiveContainer>
        <small>Each issue counts once per series, on its creation and first recorded resolution dates. Weeks start Monday.</small>
    </section>;
}

function Report({ data }) {
    const { status, total, completion, resolutionCount } = data;
    if (!total && !resolutionCount) return <p role="status" className="pa-panel">No issues created or resolved in this period.</p>;
    const cards = [
        ["Total issues", total, "Created in range"],
        ["Open", status.open, `Plus ${status.reopened} reopened`],
        ["In progress", status.in_progress, "Under development"],
        ["Testing", status.resolved, "Awaiting verification"],
        ["Resolved", status.resolved + status.closed, "Testing + closed"]
    ];
    return <>
        <div className="pa-stats">
            {cards.map(([name, count, hint]) => <section className="pa-panel" key={name}>
                <h3>{name}</h3><strong>{count}</strong><small>{hint}</small>
            </section>)}
        </div>
        <div className="pa-overview">
            <Trends data={data} />
            <section className="pa-panel pa-summary">
                <h2>Completion</h2>
                <strong>{total ? completion + "%" : "—"}</strong>
                <progress aria-label="Completion" value={completion} max={100} />
                <small>{status.closed} of {total} issues closed</small>
                <h2>Average resolution time</h2>
                <strong>{duration(data.averageResolutionMs)}</strong>
                <small>{resolutionCount ? `From creation to first resolution · ${resolutionCount} issues` : "No recorded resolutions in range"}</small>
            </section>
        </div>
        {total > 0 && <>
            <div className="pa-breakdown">
                <Distribution title="Issues by status" values={status} color={blue} />
                <Distribution title="Issues by priority" values={data.priority} color="#704fc6" />
            </div>
            <section className="pa-panel">
                <h2>Developer workload</h2>
                <p>Active includes open, reopened and in-progress issues. Assigned includes all statuses.</p>
                <div className="pa-table">
                    <table>
                        <thead><tr><th>Developer</th><th>Assigned</th><th>Active</th><th>Testing</th><th>Closed</th></tr></thead>
                        <tbody>{data.workload.map((row, index) => <tr key={row._id || index}>
                            <td>{row.name}</td><td>{row.assigned}</td><td>{row.active}</td>
                            <td>{row.testing}</td><td>{row.assigned - row.active - row.testing}</td>
                        </tr>)}</tbody>
                    </table>
                </div>
            </section>
        </>}
    </>;
}

function Results({ path }) {
    const { token } = useAuth();
    const [data, setData] = useState(null);
    const [error, setError] = useState("");
    const [attempt, setAttempt] = useState(0);
    useEffect(() => {
        let active = true;
        apiRequest(path, { token }).then(result => {
            if (active) setData(result);
        }).catch(err => { if (active) setError(err.message); });
        return () => { active = false; };
    }, [path, token, attempt]);
    if (error) return <div><p role="alert">{error}</p>
        <button onClick={() => { setError(""); setAttempt(n => n + 1); }}>Retry</button></div>;
    return data ? <Report data={data} /> : <p role="status">Loading analytics…</p>;
}

export default function ProjectAnalytics() {
    const { token } = useAuth();
    const { projectId } = useParams();
    const [query, setQuery] = useSearchParams();
    const navigate = useNavigate();
    const [projects, setProjects] = useState([]);
    const [error, setError] = useState("");
    const path = `/projects/${projectId}/analytics?${query}`;
    useEffect(() => {
        let active = true;
        apiRequest("/projects", { token }).then(data => {
            if (active) setProjects(data.projects);
        }).catch(err => { if (active) setError(err.message); });
        return () => { active = false; };
    }, [token]);

    function apply(event) {
        event.preventDefault();
        const params = new URLSearchParams();
        for (const [key, value] of new FormData(event.currentTarget)) {
            if (value) params.set(key, value);
        }
        setQuery(params);
    }

    return <div className="pa">
        <h1>Project analytics</h1>
        {error && <p role="alert">{error}</p>}
        <form key={"filters-" + path} onSubmit={apply}>
            <label>Project
                <select value={projectId} onChange={event => navigate(`/projects/${event.target.value}/analytics?${query}`)}>
                    {!projects.some(p => p._id === projectId) && <option value={projectId}>Select project</option>}
                    {projects.map(p => <option key={p._id} value={p._id}>{p.name}</option>)}
                </select>
            </label>
            <label>From<input type="date" name="from" defaultValue={query.get("from") || ""} /></label>
            <label>To<input type="date" name="to" defaultValue={query.get("to") || ""} /></label>
            <button>Apply</button>
            <button type="reset" onClick={() => setQuery({})}>All time</button>
        </form>
        <p>Counts and workload show the current state of issues created in range. Resolution metrics use the first resolution date. Dates are inclusive and in UTC.</p>
        <Results key={path} path={path} />
    </div>;
}
