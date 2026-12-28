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

module.exports = router;