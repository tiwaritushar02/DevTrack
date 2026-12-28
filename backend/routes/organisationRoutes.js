const express = require("express");

const {
    getOrganisations,
    updateOrganisation
} = require("../controllers/organisationController");

const {
    authenticate,
    authorizeRoles
} = require("../middleware/authMiddleware");

const router = express.Router();

router.get(
    "/",
    authenticate,
    getOrganisations
);

router.patch(
    "/:id",
    authenticate,
    authorizeRoles("admin"),
    updateOrganisation
);

module.exports = router;