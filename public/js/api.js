/**
 * API Service & Storage Handler
 * Centralizes all communication with the backend API
 */
const API = {
    BASE_URL: "",

    // Authentication & Storage Helpers
    getToken() {
        return localStorage.getItem("token");
    },

    setToken(token) {
        localStorage.setItem("token", token);
    },

    getUser() {
        try {
            const raw = localStorage.getItem("user");
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            return null;
        }
    },

    setUser(user) {
        localStorage.setItem("user", JSON.stringify(user));
    },

    clearAuth() {
        localStorage.removeItem("token");
        localStorage.removeItem("user");
    },

    isAuthenticated() {
        return !!this.getToken();
    },

    logout() {
        this.clearAuth();
        window.location.href = "index.html";
    },

    requireAuth() {
        if (!this.isAuthenticated()) {
            window.location.href = "index.html";
            return false;
        }
        return true;
    },

    redirectIfAuthenticated() {
        if (this.isAuthenticated()) {
            window.location.href = "dashboard.html";
            return true;
        }
        return false;
    },

    // Centralized Fetch Wrapper
    async request(endpoint, options = {}) {
        const url = `${this.BASE_URL}${endpoint}`;
        const headers = options.headers ? { ...options.headers } : {};

        // Attach JWT token if available
        const token = this.getToken();
        if (token) {
            headers["Authorization"] = `Bearer ${token}`;
        }

        // Set Content-Type to application/json by default unless it's FormData
        if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
            headers["Content-Type"] = "application/json";
        }

        try {
            const response = await fetch(url, {
                ...options,
                headers
            });

            // Handle unauthorized / expired token
            if (response.status === 401 && !endpoint.includes("/api/auth/login")) {
                console.warn("Session expired or unauthorized. Logging out...");
                this.clearAuth();
                window.location.href = "index.html?error=expired";
                return {
                    ok: false,
                    status: 401,
                    data: { message: "Session expired. Please log in again." }
                };
            }

            // Parse response data based on content type
            const contentType = response.headers.get("content-type") || "";
            let data = null;

            if (contentType.includes("application/json")) {
                data = await response.json();
            } else if (contentType.includes("text/")) {
                data = await response.text();
            }

            return {
                ok: response.ok,
                status: response.status,
                data: data
            };
        } catch (error) {
            console.error("Network or API Error:", error);
            return {
                ok: false,
                status: 0,
                data: { message: "Unable to connect to the server. Please check your network or server status." }
            };
        }
    },

    // -------------------------------------------------------------
    // Auth Endpoints
    // -------------------------------------------------------------
    async login(email, password) {
        return this.request("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({ email, password })
        });
    },

    async register(username, email, password) {
        return this.request("/api/auth/register", {
            method: "POST",
            body: JSON.stringify({ username, email, password })
        });
    },

    // -------------------------------------------------------------
    // Contacts Endpoints
    // -------------------------------------------------------------
    async getContacts() {
        return this.request("/api/contacts", {
            method: "GET"
        });
    },

    async searchContacts(query) {
        const encoded = encodeURIComponent(query.trim());
        return this.request(`/api/contacts/search?q=${encoded}`, {
            method: "GET"
        });
    },

    async createContact(contactData) {
        return this.request("/api/contacts", {
            method: "POST",
            body: JSON.stringify(contactData)
        });
    },

    async updateContact(id, contactData) {
        return this.request(`/api/contacts/${id}`, {
            method: "PUT",
            body: JSON.stringify(contactData)
        });
    },

    async deleteContact(id) {
        return this.request(`/api/contacts/${id}`, {
            method: "DELETE"
        });
    },

    // -------------------------------------------------------------
    // CSV Import / Export Endpoints
    // -------------------------------------------------------------
    async importCSV(file) {
        const formData = new FormData();
        formData.append("file", file);

        return this.request("/api/contacts/import", {
            method: "POST",
            body: formData
        });
    },

    async exportCSV() {
        const token = this.getToken();
        try {
            const response = await fetch(`${this.BASE_URL}/api/contacts/export`, {
                method: "GET",
                headers: {
                    "Authorization": `Bearer ${token}`
                }
            });

            if (response.status === 401) {
                this.clearAuth();
                window.location.href = "index.html?error=expired";
                throw new Error("Session expired. Please log in again.");
            }

            if (!response.ok) {
                const errData = await response.json().catch(() => ({}));
                throw new Error(errData.message || "Failed to export contacts");
            }

            const blob = await response.blob();
            const downloadUrl = window.URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = downloadUrl;
            a.download = "contacts.csv";
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(downloadUrl);
            document.body.removeChild(a);

            return { ok: true, message: "Export successful" };
        } catch (error) {
            console.error("Export Error:", error);
            return { ok: false, error: error.message };
        }
    },

    // -------------------------------------------------------------
    // Security & Presentation Utilities
    // -------------------------------------------------------------
    escapeHtml(str) {
        if (str === null || str === undefined) return "";
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    },

    getInitials(name) {
        if (!name) return "?";
        const parts = name.trim().split(/\s+/);
        if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    },

    getAvatarColor(name) {
        const colors = [
            "#2563eb", "#7c3aed", "#059669", "#dc2626",
            "#d97706", "#0891b2", "#4f46e5", "#e11d48"
        ];
        if (!name) return colors[0];
        let hash = 0;
        for (let i = 0; i < name.length; i++) {
            hash = name.charCodeAt(i) + ((hash << 5) - hash);
        }
        const index = Math.abs(hash) % colors.length;
        return colors[index];
    }
};

window.API = API;
