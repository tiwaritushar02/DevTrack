const express = require("express");
const router = express.Router();


// Middleware Imports

const {
    authenticate,
    authorizeRoles
} = require("../middleware/authMiddleware");

const {
    authorizeProjectAccess
} = require("../middleware/projectMiddleware");

const {
    uploadScreenshot
} = require("../middleware/uploadMiddleware");


// Project Controller

const {
    createProject,
    getProjects,
    updateProject,
    getProjectById,
    getProjectProgress
} = require("../controllers/projectController");


// Project Member Controller

const {
    addProjectMember,
    getProjectMembers,
    getAvailableMembers,
    removeProjectMember
} = require("../controllers/projectMemberController");


// Issue Controller

const {
    createIssue,
    assignIssue,
    getIssues,
    getIssueById,
    updateIssueStatus,
    updateIssuePriority
} = require("../controllers/issueController");


// Comment Controller

const {
    addComment,
    getComments
} = require("../controllers/commentController");


// Attachment Controller

const {
    addAttachment,
    getAttachments,
    getAttachmentImage
} = require("../controllers/attachmentController");


// Activity Controller

const {
    getProjectActivity,
    getIssueActivity
} = require("../controllers/activityController");


const { getAnalytics } = require("../controllers/analyticsController");

router.get("/:projectId/analytics", authenticate, authorizeProjectAccess, getAnalytics);

// Project Routes

router.post(
    "/",
    authenticate,
    authorizeRoles("admin", "manager"),
    createProject
);

router.get(
    "/",
    authenticate,
    authorizeRoles("admin", "manager", "developer", "tester"),
    getProjects
);

router.get(
    "/:projectId",
    authenticate,
    authorizeProjectAccess,
    getProjectById
);

router.patch(
    "/:id",
    authenticate,
    authorizeRoles("admin", "manager"),
    updateProject
);

router.get(
    "/:projectId/progress",
    authenticate,
    authorizeProjectAccess,
    getProjectProgress
);


// Project Member Routes

router.post(
    "/:projectId/members",
    authenticate,
    authorizeRoles("admin", "manager"),
    addProjectMember
);

router.get(
    "/:projectId/members",
    authenticate,
    authorizeRoles("admin", "manager"),
    getProjectMembers
);

router.delete(
    "/:projectId/members/:userId",
    authenticate,
    authorizeRoles("admin", "manager"),
    removeProjectMember
);


// Issue Routes

router.post(
    "/:projectId/issues",
    authenticate,
    authorizeRoles("admin", "manager", "tester"),
    authorizeProjectAccess,
    createIssue
);

router.get(
    "/:projectId/issues",
    authenticate,
    authorizeProjectAccess,
    getIssues
);

router.get(
    "/:projectId/issues/:issueId",
    authenticate,
    authorizeProjectAccess,
    getIssueById
);

router.patch(
    "/:projectId/issues/:issueId/assign",
    authenticate,
    authorizeRoles("admin", "manager"),
    authorizeProjectAccess,
    assignIssue
);

router.patch(
    "/:projectId/issues/:issueId/status",
    authenticate,
    authorizeRoles("developer", "tester"),
    authorizeProjectAccess,
    updateIssueStatus
);


router.patch(
    "/:projectId/issues/:issueId/priority",
    authenticate,
    authorizeRoles("admin", "manager"),
    authorizeProjectAccess,
    updateIssuePriority
);

router.get(
    "/:projectId/issues/:issueId/activity",
    authenticate,
    authorizeProjectAccess,
    getIssueActivity
);

// Comment Routes

router.post(
    "/:projectId/issues/:issueId/comments",
    authenticate,
    authorizeProjectAccess,
    addComment
);

router.get(
    "/:projectId/issues/:issueId/comments",
    authenticate,
    authorizeProjectAccess,
    getComments
);


// Attachment Routes

router.post(
    "/:projectId/issues/:issueId/attachments",
    authenticate,
    authorizeProjectAccess,
    uploadScreenshot,
    addAttachment
);

router.get(
    "/:projectId/issues/:issueId/attachments",
    authenticate,
    authorizeProjectAccess,
    getAttachments
);

router.get(
    "/:projectId/issues/:issueId/attachments/:attachmentId",
    authenticate,
    authorizeProjectAccess,
    getAttachmentImage
);


// Activity Log Routes

router.get(
    "/:projectId/activity",
    authenticate,
    authorizeProjectAccess,
    getProjectActivity
);
router.get(
    "/:projectId/available-members",
    authenticate,
    authorizeRoles("admin", "manager"),
    authorizeProjectAccess,
    getAvailableMembers
);

module.exports = router;
