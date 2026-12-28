const express = require('express');
const router = express.Router();
const {createUser, getUsers}=require("../controllers/userController");
const { authenticate, authorizeRoles } = require("../middleware/authMiddleware");

// Create a new user
router.post('/', authenticate, authorizeRoles('admin'), createUser);

// Get all users
router.get('/', authenticate, authorizeRoles('admin'), getUsers);

module.exports = router;