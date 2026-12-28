const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config/db");
const organisationRoutes = require("./routes/organisationRoutes");
const userRoutes = require("./routes/userRoutes");
const authRoutes = require("./routes/authRoutes");
const projectRoutes = require("./routes/projectRoutes");

const app = express();
const notificationRoutes =
    require("./routes/notificationRoutes");

app.use("/api/notifications", notificationRoutes);
// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/organisations", organisationRoutes);
app.use("/api/users", userRoutes);
app.use("/api/projects", projectRoutes);

const PORT = Number(process.env.PORT) || 3000;

app.get("/", (req, res) => {
    res.send("DevTrack Backend is running");
});

connectDB().then(() => {
    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });
});