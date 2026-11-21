
const express = require("express");
const cors = require("cors");
require("dotenv").config();

const pool = require("./config/db");
const authRoutes = require("./routes/authRoutes");
const authenticateToken = require("./middleware/authMiddleware");
const contactRoutes = require("./routes/contactRoutes");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static("public"));

// Authentication routes
app.use("/api/auth", authRoutes);
app.use("/api/contacts", contactRoutes);

// Home route
app.get("/", (req, res) => {
    res.send("Contacts Manager API is Running!");
});

// Database connection test
app.get("/db-test", async (req, res) => {
    try {
        const result = await pool.query(
            "SELECT NOW() AS current_time, current_database() AS database_name"
        );

        res.status(200).json({
            message: "Database connected successfully!",
            database: result.rows[0].database_name,
            currentTime: result.rows[0].current_time
        });

    } catch (error) {
        console.error("Database test error:", error.message);

        res.status(500).json({
            message: "Database connection failed"
        });
    }
});

// Start server
const PORT = process.env.PORT || 5000;


// Protected route - requires valid JWT
app.get("/api/protected", authenticateToken, (req, res) => {
    res.status(200).json({
        message: "You have accessed a protected route!",
        user: req.user
    });
});

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
