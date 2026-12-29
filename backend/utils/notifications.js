const Notification = require("../models/notificationModel");
const User = require("../models/userModel");
const ProjectMember = require("../models/projectMemberModel");
const { inboxChanged } = require("./socket");

async function deliver(req, project, ids, message, issueId) {
    const organisationId = req.user.organisationId;
    const projectId = project._id;
    const recipients = ids.filter(id => id && String(id) !== String(req.user._id));
    if (!recipients.length) return;
    try {
        const users = await User.find({ _id: { $in: recipients }, organisationId, isActive: true })
            .select("organisationId role authVersion");
        // Membership removal itself must reach the former member. Issue events
        // require current access, even if the user originally created the issue.
        let allowed = users;
        if (issueId) {
            const members = await ProjectMember.distinct("userId", {
                organisationId, projectId, userId: { $in: recipients }
            });
            const team = new Set(members.map(String));
            allowed = users.filter(user => user.role === "admin" ||
                (user.role === "manager" && user._id.equals(project.managerId)) ||
                (["developer", "tester"].includes(user.role) && team.has(String(user._id))));
        }
        if (!allowed.length) return;
        await Notification.insertMany(allowed.map(user => ({
            organisationId, projectId, issueId, recipientId: user._id, message
        })));
        for (const user of allowed) inboxChanged(req, user);
    } catch (error) {
        console.error("Notification delivery failed", error.name);
    }
}

function notifyIssue(req, issue, ids, message) {
    return deliver(req, req.project, ids, message, issue._id);
}

function notifyMembership(req, project, userId, change) {
    return deliver(req, project, [userId], `You were ${change} project “${project.name}”`);
}

module.exports = { notifyIssue, notifyMembership };
