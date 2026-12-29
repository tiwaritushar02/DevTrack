export const statuses = {
    open: "Open",
    in_progress: "In progress",
    resolved: "Resolved",
    closed: "Closed",
    reopened: "Reopened"
};

export function allowedMoves(issue, user) {
    const developer = issue.assignedTo?._id ?? issue.assignedTo;
    if (user.role === "developer" && developer === user._id) {
        if (["open", "reopened"].includes(issue.status)) return ["in_progress"];
        if (issue.status === "in_progress") return ["resolved"];
    }
    if (user.role === "tester" && issue.status === "resolved") return ["closed", "reopened"];
    return [];
}
