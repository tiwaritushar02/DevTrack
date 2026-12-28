const express = require("express");
const router = express.Router();
const { authorizeProjectAccess } =
    require("../middleware/projectMiddleware");

const {
    createProject,
    getProjects, updateProject
} = require("../controllers/projectController");

const {
    authenticate,
    authorizeRoles
} = require("../middleware/authMiddleware");
const {addProjectMember, getProjectMember, removeProjectMember}=require("../controllers/projectController");
const {
    createIssue,
    assignIssue,
    getIssues
} = require("../controllers/issueController");
const {
    addComment,
    getComments
} = require("../controllers/commentController");
const { uploadScreenshot } =
    require("../middleware/uploadMiddleware");

const {
    addAttachment,
    getAttachments,
    getAttachmentImage
} = require("../controllers/attachmentController");
router.post(
    "/",
    authenticate,
    authorizeRoles("admin", "manager"),
    createProject
);

router.get(
    "/:projectId",
    authenticate,
    authorizeProjectAccess,
    getProjectById
);
router.get(
    "/:projectId/progress",
    authenticate,
    authorizeProjectAccess,
    getProjectProgress
);
router.patch(
    "/:id",
    authenticate,
    authorizeRoles("admin", "manager"),
    updateProject
);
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
    getProjectMember
);  
router.delete(
    "/:projectId/members/:userId",
    authenticate,
    authorizeRoles("admin", "manager"),
    removeProjectMember
);
router.post(
    "/:projectId/issues",
    authenticate,
    authorizeRoles("admin", "manager", "tester"),
    authorizeProjectAccess,
    createIssue
);

router.patch(
    "/:projectId/issues/:issueId/assign",
    authenticate,
    authorizeRoles("admin", "manager"),
    authorizeProjectAccess,
    assignIssue
);

router.get(
    "/:projectId/issues",
    authenticate,
    authorizeProjectAccess,
    getIssues
);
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

module.exports = router;