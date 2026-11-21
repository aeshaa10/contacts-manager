/**
 * Authentication Controller
 * Handles user login and user registration workflows
 */
document.addEventListener("DOMContentLoaded", () => {
    // -------------------------------------------------------------
    // Helper: Show Alert
    // -------------------------------------------------------------
    function showAlert(containerId, message, type = "danger") {
        const container = document.getElementById(containerId);
        if (!container) return;

        const icon = type === "success" 
            ? "bi-check-circle-fill" 
            : type === "warning" 
                ? "bi-exclamation-circle-fill" 
                : "bi-exclamation-triangle-fill";

        container.innerHTML = `
            <div class="alert alert-${type} d-flex align-items-center fade show" role="alert">
                <i class="bi ${icon} me-2 flex-shrink-0"></i>
                <div>${API.escapeHtml(message)}</div>
            </div>
        `;
    }

    function clearAlert(containerId) {
        const container = document.getElementById(containerId);
        if (container) container.innerHTML = "";
    }

    // -------------------------------------------------------------
    // Helper: Toggle Password Visibility
    // -------------------------------------------------------------
    function setupPasswordToggle(toggleBtnId, passwordInputId) {
        const toggleBtn = document.getElementById(toggleBtnId);
        const passwordInput = document.getElementById(passwordInputId);

        if (toggleBtn && passwordInput) {
            toggleBtn.addEventListener("click", () => {
                const isPassword = passwordInput.getAttribute("type") === "password";
                passwordInput.setAttribute("type", isPassword ? "text" : "password");
                const icon = toggleBtn.querySelector("i");
                if (icon) {
                    icon.classList.toggle("bi-eye", !isPassword);
                    icon.classList.toggle("bi-eye-slash", isPassword);
                }
            });
        }
    }

    // -------------------------------------------------------------
    // 1. LOGIN PAGE LOGIC
    // -------------------------------------------------------------
    const loginForm = document.getElementById("loginForm");
    if (loginForm) {
        // Redirect if already authenticated
        API.redirectIfAuthenticated();

        // Check for URL messages (e.g. registered or expired)
        const params = new URLSearchParams(window.location.search);
        if (params.get("registered") === "true") {
            showAlert("message", "Registration successful! Please log in with your credentials.", "success");
        } else if (params.get("error") === "expired") {
            showAlert("message", "Your session has expired. Please log in again.", "warning");
        }

        setupPasswordToggle("togglePasswordBtn", "password");

        loginForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            clearAlert("message");

            const emailInput = document.getElementById("email");
            const passwordInput = document.getElementById("password");
            const submitBtn = document.getElementById("loginBtn");

            const email = emailInput.value.trim();
            const password = passwordInput.value;

            // Client-side validations
            if (!email || !password) {
                showAlert("message", "Please enter both email and password.");
                return;
            }

            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                showAlert("message", "Please enter a valid email address.");
                return;
            }

            // Set Loading state
            const originalBtnHtml = submitBtn.innerHTML;
            submitBtn.disabled = true;
            submitBtn.innerHTML = `
                <span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                Logging in...
            `;

            try {
                const res = await API.login(email, password);

                if (!res.ok) {
                    const errorMsg = res.data && res.data.message ? res.data.message : "Invalid email or password";
                    showAlert("message", errorMsg, "danger");
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = originalBtnHtml;
                    return;
                }

                // Store token & user information
                API.setToken(res.data.token);
                API.setUser(res.data.user);

                showAlert("message", "Login successful! Redirecting to dashboard...", "success");

                // Smooth redirection
                setTimeout(() => {
                    window.location.href = "dashboard.html";
                }, 500);

            } catch (err) {
                showAlert("message", "An unexpected error occurred. Please try again.");
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalBtnHtml;
            }
        });
    }

    // -------------------------------------------------------------
    // 2. REGISTRATION PAGE LOGIC
    // -------------------------------------------------------------
    const registerForm = document.getElementById("registerForm");
    if (registerForm) {
        // Redirect if already authenticated
        API.redirectIfAuthenticated();

        setupPasswordToggle("togglePasswordBtn", "password");
        setupPasswordToggle("toggleConfirmPasswordBtn", "confirmPassword");

        registerForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            clearAlert("message");

            const usernameInput = document.getElementById("username");
            const emailInput = document.getElementById("email");
            const passwordInput = document.getElementById("password");
            const confirmPasswordInput = document.getElementById("confirmPassword");
            const submitBtn = document.getElementById("registerBtn");

            const username = usernameInput.value.trim();
            const email = emailInput.value.trim();
            const password = passwordInput.value;
            const confirmPassword = confirmPasswordInput.value;

            // Client-side validations
            if (!username || !email || !password || !confirmPassword) {
                showAlert("message", "All fields are required.");
                return;
            }

            if (username.length < 3) {
                showAlert("message", "Username must contain at least 3 characters.");
                usernameInput.focus();
                return;
            }

            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(email)) {
                showAlert("message", "Please enter a valid email address.");
                emailInput.focus();
                return;
            }

            if (password.length < 8) {
                showAlert("message", "Password must contain at least 8 characters.");
                passwordInput.focus();
                return;
            }

            if (password !== confirmPassword) {
                showAlert("message", "Passwords do not match.");
                confirmPasswordInput.focus();
                return;
            }

            // Set loading state
            const originalBtnHtml = submitBtn.innerHTML;
            submitBtn.disabled = true;
            submitBtn.innerHTML = `
                <span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                Creating account...
            `;

            try {
                const res = await API.register(username, email, password);

                if (!res.ok) {
                    const errorMsg = res.data && res.data.message ? res.data.message : "Registration failed";
                    showAlert("message", errorMsg, "danger");
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = originalBtnHtml;
                    return;
                }

                showAlert("message", "Account created successfully! Redirecting to login...", "success");

                // Redirect to login page with success flag
                setTimeout(() => {
                    window.location.href = "index.html?registered=true";
                }, 1200);

            } catch (err) {
                showAlert("message", "An unexpected error occurred. Please try again.");
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalBtnHtml;
            }
        });
    }
});
