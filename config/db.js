
const { Pool } = require("pg");
require("dotenv").config();

// Create a connection pool
const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

// Check database connection
pool.on("connect", () => {
    console.log("A new client connected to PostgreSQL");
});

pool.on("error", (err) => {
    console.error("Unexpected PostgreSQL error:", err.message);
});

// Export pool so other files can use it
module.exports = pool;
