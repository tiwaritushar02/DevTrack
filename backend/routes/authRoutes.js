const express = require("express");
const router = express.Router();

const { loginUser, getMe } = require("../controllers/authController");
const {authenticate}=require("../middleware/authMiddleware");
router.post("/login", loginUser);
router.get("/me", authenticate, getMe);

module.exports = router;
