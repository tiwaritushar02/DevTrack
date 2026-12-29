import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { DndContext, DragOverlay, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor } from "@dnd-kit/core";
import { GripVertical, UserRound } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { apiRequest } from "../services/api";
import { allowedMoves, statuses } from "../services/issueStatus";
import "../styles/board.css";

function Column({ status, count, active, children }) {
    const { setNodeRef, isOver } = useDroppable({ id: status });
    const target = active?.includes(status);
    return (
        <section ref={setNodeRef} aria-label={statuses[status]} data-status={status}
            className={`kb-column ${target ? "target" : ""} ${target && isOver ? "over" : ""}`}>
            <h2>{statuses[status]} <span>{count}</span></h2>
            {children}
            {!count && <p>{target ? "Drop here" : "No issues"}</p>}
        </section>
    );
}

function Card({ issue, path, moves, move, pending }) {
    const { listeners, setNodeRef, isDragging } = useDraggable({
        id: issue._id, disabled: !moves.length || pending
    });
    return (
        <article ref={setNodeRef} className="kb-card" data-dragging={isDragging}
            {...(!pending && moves.length ? listeners : {})}>
            <header>
                <span>{issue.issueType}</span>
                <strong data-priority={issue.priority}>{issue.priority}</strong>
                {!!moves.length && !pending && <GripVertical aria-hidden="true" size={17} />}
            </header>
            <span className="dt-issue-key">{issue.issueKey}</span>
            <Link to={`${path}/issues/${issue._id}`} onPointerDown={e => e.stopPropagation()}>{issue.title}</Link>
            <footer><UserRound size={15} />{issue.assignedTo?.name || "Unassigned"}</footer>
            {pending ? <small role="status">Saving…</small> : !!moves.length &&
                <select aria-label={`Move ${issue.title}`} value="" onPointerDown={e => e.stopPropagation()}
                    onChange={e => move(issue, e.target.value)}>
                    <option value="" disabled>Move to…</option>
                    {moves.map(id => <option key={id} value={id}>{statuses[id]}</option>)}
                </select>}
        </article>
    );
}

function Board({ path }) {
    const { user, token } = useAuth();
    const [project, setProject] = useState(null);
    const [issues, setIssues] = useState([]);
    const [error, setError] = useState("");
    const [retry, setRetry] = useState(0);
    const [active, setActive] = useState(null);
    const sensor = useSensor(PointerSensor, { activationConstraint: { distance: 6 } });

    useEffect(() => {
        let cancelled = false;
        async function load() {
            const { project } = await apiRequest(path, { token });
            const all = new Map();
            for (let page = 1; !cancelled; page++) {
                const data = await apiRequest(`${path}/issues?view=board&limit=50&page=${page}`, { token });
                for (const issue of data.issues) all.set(issue._id, issue);
                if (page >= data.pagination.totalPages) break;
            }
            if (!cancelled) {
                setIssues([...all.values()]);
                setProject(project);
            }
        }
        load().catch(err => { if (!cancelled) setError(err.message); });
        return () => { cancelled = true; };
    }, [path, token, retry]);

    if (!project) return error ? <div><p role="alert">{error}</p>
        <button onClick={() => { setError(""); setRetry(n => n + 1); }}>Retry</button></div>
        : <p role="status">Loading board…</p>;

    const archived = project.status === "archived";
    const moves = issue => archived || issue.pending ? [] : allowedMoves(issue, user);

    async function move(issue, status) {
        if (!status || status === issue.status) return;
        if (!moves(issue).includes(status)) {
            setError(`Cannot move this issue from ${statuses[issue.status]} to ${statuses[status]}.`);
            return;
        }
        const replace = next => setIssues(rows => rows.map(row => row._id === issue._id ? next : row));
        setError("");
        replace({ ...issue, status, pending: true });
        try {
            const result = await apiRequest(`${path}/issues/${issue._id}/status`, {
                token, method: "PATCH", body: { status }
            });
            replace({ ...issue, status: result.issue.status });
        } catch (err) {
            replace(issue);
            setError(`Could not move “${issue.title}”. ${err.message}`);
        }
    }

    return (
        <div className="kb">
            <h1>{project.name} · Kanban Board</h1>
            {error && <p role="alert">{error}</p>}
            <p>{archived ? "Archived project · Read only" :
                !issues.length ? <>No issues yet. <Link to={path + "/issues"}>Open issue list</Link></> :
                user.role === "developer" ? "Drag your assigned issues to start or resolve them." :
                user.role === "tester" ? "Drag resolved issues to Closed or Reopened." :
                "Read only · Developers and testers update issue status."}</p>
            <DndContext sensors={[sensor]} collisionDetection={pointerWithin}
                onDragStart={e => setActive(issues.find(i => i._id === e.active.id))}
                onDragCancel={() => setActive(null)}
                onDragEnd={({ over }) => { setActive(null); if (active) move(active, over?.id); }}>
                <div className="kb-columns">
                    {Object.keys(statuses).map(status => {
                        const rows = issues.filter(i => i.status === status);
                        return <Column key={status} status={status} count={rows.length} active={active && moves(active)}>
                            {rows.map(issue => <Card key={issue._id} issue={issue} path={path}
                                moves={moves(issue)} move={move} pending={issue.pending} />)}
                        </Column>;
                    })}
                </div>
                <DragOverlay dropAnimation={null}>
                    {active && <div className="kb-card kb-preview">{active.title}</div>}
                </DragOverlay>
            </DndContext>
        </div>
    );
}

export default function ProjectBoard() {
    const { projectId } = useParams();
    return <Board key={projectId} path={`/projects/${projectId}`} />;
}
