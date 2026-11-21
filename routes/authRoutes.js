
const express = require("express");
const bcrypt = require("bcrypt");
const pool = require("../config/db");
const jwt = require("jsonwebtoken");

const router = express.Router();

// POST: Register a new user
router.post("/register", async (req, res) => {
    try {
        // 1. Get data from request body
        const { username, email, password } = req.body;

        // 2. Check whether all fields are provided
        if (!username || !email || !password) {
            return res.status(400).json({
                message: "Username, email and password are required"
            });
        }

        // 3. Clean and normalize input
        const cleanUsername = username.trim();
        const cleanEmail = email.trim().toLowerCase();

        // 4. Validate input
        if (cleanUsername.length < 3) {
            return res.status(400).json({
                message: "Username must contain at least 3 characters"
            });
        }

        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(cleanEmail)) {
            return res.status(400).json({
                message: "Please enter a valid email address"
            });
        }

        if (password.length < 8) {
            return res.status(400).json({
                message: "Password must contain at least 8 characters"
            });
        }

        // 5. Check whether email already exists
        const existingUser = await pool.query(
            "SELECT id FROM users WHERE email = $1",
            [cleanEmail]
        );

        if (existingUser.rows.length > 0) {
            return res.status(409).json({
                message: "Email is already registered"
            });
        }

        // 6. Hash the password
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(
            password,
            saltRounds
        );

        // 7. Insert user into PostgreSQL
        const result = await pool.query(
            `INSERT INTO users
             (username, email, password_hash)
             VALUES ($1, $2, $3)
             RETURNING id, username, email, created_at`,
            [cleanUsername, cleanEmail, hashedPassword]
        );

        // 8. Send successful response
        res.status(201).json({
            message: "User registered successfully!",
            user: result.rows[0]
        });

    } catch (error) {
        // Handle duplicate username/email database errors
        if (error.code === "23505") {
            return res.status(409).json({
                message: "Username or email is already registered"
            });
        }

        console.error("Registration error:", error.message);

        res.status(500).json({
            message: "Something went wrong during registration"
        });
    }
});




// POST: Login an existing user
router.post("/login", async (req, res) => {
    try {
        // 1. Get email and password from request
        const { email, password } = req.body;

        // 2. Check required fields
        if (
            typeof email !== "string" ||
            typeof password !== "string" ||
            !email.trim() ||
            !password
        ) {
            return res.status(400).json({
                message: "Email and password are required"
            });
        }

        // 3. Normalize email
        const cleanEmail = email.trim().toLowerCase();

        // 4. Find user in PostgreSQL
        const result = await pool.query(
            "SELECT id, username, email, password_hash FROM users WHERE email = $1",
            [cleanEmail]
        );

        // 5. Check whether user exists
        if (result.rows.length === 0) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const user = result.rows[0];

        // 6. Compare entered password with stored hash
        const isPasswordValid = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!isPasswordValid) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // 7. Generate JWT token
        const token = jwt.sign(
            {
                userId: user.id,
                email: user.email
            },
            process.env.JWT_SECRET,
            {
                expiresIn: process.env.JWT_EXPIRES_IN || "1d"
            }
        );

        // 8. Send successful response
        res.status(200).json({
            message: "Login successful!",
            token: token,
            user: {
                id: user.id,
                username: user.username,
                email: user.email
            }
        });

    } catch (error) {
        console.error("Login error:", error.message);

        res.status(500).json({
            message: "Something went wrong during login"
        });
    }
});



module.exports = router;
