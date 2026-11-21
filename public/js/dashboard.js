/**
 * Dashboard Controller
 * Manages layout, authentication guard, user display, navigation, and toast notifications
 */
const Dashboard = {
    user: null,

    init() {
        // 1. Guard route: redirect if not logged in
        if (!API.requireAuth()) return;

        // 2. Load stored user data
        this.user = API.getUser();
        this.renderUser();

        // 3. Setup event listeners
        this.setupNavigation();
        this.setupMobileSidebar();
        this.setupLogout();
    },

    renderUser() {
        if (!this.user) return;

        const displayName = this.user.username || this.user.email || "User";
        const email = this.user.email || "";
        const initials = API.getInitials(displayName);
        const avatarColor = API.getAvatarColor(displayName);

        // Update welcome message
        const welcomeEl = document.getElementById("welcomeUser");
        if (welcomeEl) {
            welcomeEl.textContent = displayName;
        }

        // Update sidebar user display
        const sidebarNameEl = document.getElementById("sidebarUserName");
        const sidebarEmailEl = document.getElementById("sidebarUserEmail");
        const sidebarAvatarEl = document.getElementById("sidebarUserAvatar");

        if (sidebarNameEl) sidebarNameEl.textContent = displayName;
        if (sidebarEmailEl) sidebarEmailEl.textContent = email;
        if (sidebarAvatarEl) {
            sidebarAvatarEl.textContent = initials;
            sidebarAvatarEl.style.backgroundColor = avatarColor;
        }

        // Topbar avatar
        const topbarAvatarEl = document.getElementById("topbarUserAvatar");
        if (topbarAvatarEl) {
            topbarAvatarEl.textContent = initials;
            topbarAvatarEl.style.backgroundColor = avatarColor;
        }
    },

    setupNavigation() {
        // Tab links if switching between contacts view and import/export view
        const navContacts = document.getElementById("navContacts");
        const navImportExport = document.getElementById("navImportExport");

        const contactsSection = document.getElementById("contactsSection");
        const importExportSection = document.getElementById("importExportSection");

        if (navContacts && navImportExport && contactsSection && importExportSection) {
            navContacts.addEventListener("click", (e) => {
                e.preventDefault();
                navContacts.classList.add("active");
                navImportExport.classList.remove("active");
                contactsSection.classList.remove("d-none");
                importExportSection.classList.add("d-none");
                this.closeMobileSidebar();
            });

            navImportExport.addEventListener("click", (e) => {
                e.preventDefault();
                navImportExport.classList.add("active");
                navContacts.classList.remove("active");
                importExportSection.classList.remove("d-none");
                contactsSection.classList.add("d-none");
                this.closeMobileSidebar();
            });
        }
    },

    setupMobileSidebar() {
        const toggleBtn = document.getElementById("sidebarToggleBtn");
        const sidebar = document.getElementById("appSidebar");
        const overlay = document.getElementById("sidebarOverlay");

        if (toggleBtn && sidebar) {
            toggleBtn.addEventListener("click", () => {
                sidebar.classList.toggle("show");
                if (overlay) overlay.classList.toggle("d-none");
            });
        }

        if (overlay) {
            overlay.addEventListener("click", () => {
                this.closeMobileSidebar();
            });
        }
    },

    closeMobileSidebar() {
        const sidebar = document.getElementById("appSidebar");
        const overlay = document.getElementById("sidebarOverlay");
        if (sidebar) sidebar.classList.remove("show");
        if (overlay) overlay.classList.add("d-none");
    },

    setupLogout() {
        const logoutBtns = document.querySelectorAll(".action-logout");
        logoutBtns.forEach(btn => {
            btn.addEventListener("click", (e) => {
                e.preventDefault();
                API.logout();
            });
        });
    },

    // Toast Notification Utility
    showToast(message, type = "success", title = "") {
        const toastEl = document.getElementById("liveToast");
        const toastTitle = document.getElementById("toastTitle");
        const toastBody = document.getElementById("toastBody");
        const toastIcon = document.getElementById("toastIcon");

        if (!toastEl) return;

        // Reset classes
        toastEl.className = "toast align-items-center border-0 text-white";
        let iconClass = "bi-check-circle-fill";
        let defaultTitle = "Success";

        if (type === "success") {
            toastEl.classList.add("bg-success");
            iconClass = "bi-check-circle-fill";
            defaultTitle = "Success";
        } else if (type === "danger" || type === "error") {
            toastEl.classList.add("bg-danger");
            iconClass = "bi-exclamation-triangle-fill";
            defaultTitle = "Error";
        } else if (type === "warning") {
            toastEl.classList.add("bg-warning", "text-dark");
            iconClass = "bi-exclamation-circle-fill";
            defaultTitle = "Warning";
        } else {
            toastEl.classList.add("bg-primary");
            iconClass = "bi-info-circle-fill";
            defaultTitle = "Notification";
        }

        if (toastTitle) toastTitle.textContent = title || defaultTitle;
        if (toastBody) toastBody.textContent = message;
        if (toastIcon) toastIcon.className = `bi ${iconClass} me-2`;

        const bsToast = bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 4000 });
        bsToast.show();
    }
};

window.Dashboard = Dashboard;

document.addEventListener("DOMContentLoaded", () => {
    Dashboard.init();
});
