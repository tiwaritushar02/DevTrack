const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config/db");
const organisationRoutes = require("./routes/organisationRoutes");
const userRoutes = require("./routes/userRoutes");
const authRoutes = require("./routes/authRoutes");
const projectRoutes = require("./routes/projectRoutes");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const app = express();
const server = require("node:http").createServer(app);
const origin = new URL(process.env.FRONTEND_URL || "http://localhost:5173").origin;
require("./utils/socket").attachSocket(server, app, origin);
const notificationRoutes =
    require("./routes/notificationRoutes");

// Middleware
app.disable("x-powered-by");

app.use(helmet());

app.use(cors({
    origin,
    methods: ["GET", "POST", "PATCH", "DELETE", "PUT"],
    allowedHeaders: ["Content-Type", "Authorization"]
}));

// The signature covers the original bytes, before JSON parsing.
app.post("/api/github/webhook", express.raw({ type: "application/json", limit: "25mb", inflate: false }),
    require("./controllers/githubWebhook"));

app.use(express.json({
    limit: "1mb"
}));

app.use((error, req, res, next) => {
    if (error.type === "entity.parse.failed" || error.type === "entity.too.large") {
        return res.status(error.status).json({
            message: error.status === 413 ? "Request too large" : "Invalid JSON request"
        });
    }
    next(error);
});

const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: "Too many requests. Try again later"
    }
});

app.use("/api", apiLimiter);
// Routes
app.use("/api/notifications", notificationRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/organisations", organisationRoutes);
app.use("/api/users", userRoutes);
app.use("/api/projects", projectRoutes);

const PORT = Number(process.env.PORT) || 3000;

app.get("/", (req, res) => {
    res.send("DevTrack Backend is running");
});

connectDB().then(async () => {
    await require("./utils/issueKeys").backfillIssueKeys();
    server.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });
});