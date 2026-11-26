# 📇 Contacts Manager

A full-stack, responsive Contacts Manager web application built with **Node.js**, **Express.js**, **PostgreSQL**, and **Bootstrap 5**. It enables users to securely manage their contacts network with dynamic multi-field support, real-time search, and bulk CSV import/export.

---

## 🌟 Key Features

- **🔐 User Authentication & Authorization**
  - Secure registration and login using **bcrypt** password hashing.
  - Stateless **JWT (JSON Web Token)** authentication stored in `localStorage`.
  - Client-side validation, password visibility toggles, and protected routes.

- **📊 Modern SaaS Dashboard**
  - Clean, responsive dashboard designed with **Bootstrap 5** and **Bootstrap Icons**.
  - Desktop sidebar and mobile-friendly navigation.
  - Live statistics summary (total contacts, synced status).
  - Toast notifications and interactive confirmation modals.

- **👥 Contact Management (Full CRUD)**
  - **Dynamic Multiple Phone Numbers:** Add, edit, or remove multiple phone numbers per contact with customizable labels (Mobile, Work, Home, Other).
  - **Dynamic Multiple Email Addresses:** Add, edit, or remove multiple email addresses per contact with custom labels (Personal, Work, Other).
  - Automatic avatar generation with contact initials and color coding.
  - Safe editing with pre-filled forms and delete confirmation modals.

- **🔍 Real-Time Search**
  - Search contacts instantly by **Name**, **Phone Number**, or **Email Address**.
  - Debounced input queries to minimize backend requests.

- **📂 CSV Import & Export**
  - **Bulk Import:** Upload `.csv` files via file picker or drag-and-drop.
  - **Row-by-Row Reporting:** Displays total rows processed, successfully imported rows, and failed rows with exact error reasons.
  - **Authenticated Export:** Download all stored contacts into an Excel-ready UTF-8 CSV file with one click.
  - Includes sample CSV format template helper.

---

## 🛠️ Tech Stack

- **Backend:** Node.js, Express.js
- **Database:** PostgreSQL (`pg` connection pool with transactions)
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+), Bootstrap 5, Bootstrap Icons
- **Security:** JSON Web Tokens (`jsonwebtoken`), `bcrypt`, CORS
- **File Processing:** `multer` (memory storage), `csv-parser`

---

## 🗄️ Database Architecture

The application uses PostgreSQL with relational integrity across four primary tables:

- **`users`**: User credentials (`id`, `username`, `email`, `password_hash`, `created_at`).
- **`contacts`**: Contacts owned by users (`id`, `user_id`, `name`, `address`, `created_at`, `updated_at`).
- **`contact_phone_numbers`**: Multiple numbers per contact (`id`, `contact_id`, `phone_number`, `label`).
- **`contact_email_addresses`**: Multiple emails per contact (`id`, `contact_id`, `email_address`, `label`).

---

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v16 or higher)
- [PostgreSQL](https://www.postgresql.org/) installed and running

### 1. Clone the Repository

```bash
git clone https://github.com/aeshaa10/contacts-manager.git
cd contacts-manager
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Environment Variables Configuration

Create a `.env` file in the root directory:

```env
PORT=5000

DB_HOST=localhost
DB_PORT=5432
DB_USER=your_postgres_username
DB_PASSWORD=your_postgres_password
DB_NAME=contacts_manager

JWT_SECRET=your_jwt_secret_key_here
JWT_EXPIRES_IN=1d
```

### 4. Setup Database Tables

Execute the following SQL commands in your PostgreSQL database (`contacts_manager`):

```sql
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE contacts (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    address TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE contact_phone_numbers (
    id SERIAL PRIMARY KEY,
    contact_id INTEGER NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
    phone_number VARCHAR(50) NOT NULL,
    label VARCHAR(50)
);

CREATE TABLE contact_email_addresses (
    id SERIAL PRIMARY KEY,
    contact_id INTEGER NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
    email_address VARCHAR(255) NOT NULL,
    label VARCHAR(50)
);
```

### 5. Start the Application

```bash
# Start server
npm start

# Or run with auto-reload (development)
npm run dev
```

Open your browser and navigate to:
