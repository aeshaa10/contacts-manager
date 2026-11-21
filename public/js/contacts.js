/**
 * Contacts Controller
 * Handles contacts listing, dynamic phone/email rows, CRUD operations, searching, and modals
 */
const Contacts = {
    contactsList: [],
    currentEditingId: null,
    contactToDeleteId: null,
    searchDebounceTimer: null,

    init() {
        this.bindEvents();
        this.loadContacts();
    },

    bindEvents() {
        // Add Contact button (opens clean modal in create mode)
        const openAddModalBtns = document.querySelectorAll(".action-add-contact");
        openAddModalBtns.forEach(btn => {
            btn.addEventListener("click", () => this.openAddModal());
        });

        // Dynamic phone and email row buttons
        const addPhoneBtn = document.getElementById("addPhoneBtn");
        if (addPhoneBtn) {
            addPhoneBtn.addEventListener("click", () => this.addPhoneRow());
        }

        const addEmailBtn = document.getElementById("addEmailBtn");
        if (addEmailBtn) {
            addEmailBtn.addEventListener("click", () => this.addEmailRow());
        }

        // Contact Form Submission (Create / Update)
        const contactForm = document.getElementById("contactForm");
        if (contactForm) {
            contactForm.addEventListener("submit", (e) => this.handleContactFormSubmit(e));
        }

        // Search Input & Controls
        const searchInput = document.getElementById("contactSearchInput");
        const searchBtn = document.getElementById("contactSearchBtn");
        const clearSearchBtn = document.getElementById("clearSearchBtn");

        if (searchInput) {
            searchInput.addEventListener("input", (e) => {
                clearTimeout(this.searchDebounceTimer);
                this.searchDebounceTimer = setTimeout(() => {
                    this.handleSearch(e.target.value);
                }, 350);
            });

            searchInput.addEventListener("keydown", (e) => {
                if (e.key === "Enter") {
                    e.preventDefault();
                    clearTimeout(this.searchDebounceTimer);
                    this.handleSearch(searchInput.value);
                }
            });
        }

        if (searchBtn && searchInput) {
            searchBtn.addEventListener("click", () => {
                this.handleSearch(searchInput.value);
            });
        }

        if (clearSearchBtn && searchInput) {
            clearSearchBtn.addEventListener("click", () => {
                searchInput.value = "";
                clearSearchBtn.classList.add("d-none");
                this.loadContacts();
            });
        }

        // Delete Confirmation Modal Confirm Button
        const confirmDeleteBtn = document.getElementById("confirmDeleteBtn");
        if (confirmDeleteBtn) {
            confirmDeleteBtn.addEventListener("click", () => this.executeDeleteContact());
        }

        // Refresh List Button
        const refreshBtn = document.getElementById("refreshContactsBtn");
        if (refreshBtn) {
            refreshBtn.addEventListener("click", () => {
                if (searchInput) searchInput.value = "";
                if (clearSearchBtn) clearSearchBtn.classList.add("d-none");
                this.loadContacts();
            });
        }
    },

    // -------------------------------------------------------------
    // Fetch and Render Contacts
    // -------------------------------------------------------------
    async loadContacts() {
        this.renderLoading(true);

        const res = await API.getContacts();
        this.renderLoading(false);

        if (!res.ok) {
            this.renderError(res.data?.message || "Failed to load contacts.");
            return;
        }

        this.contactsList = res.data.contacts || [];
        this.updateStats(this.contactsList.length);
        this.renderContactsTable(this.contactsList);
    },

    async handleSearch(query) {
        const trimmed = (query || "").trim();
        const clearSearchBtn = document.getElementById("clearSearchBtn");

        if (!trimmed) {
            if (clearSearchBtn) clearSearchBtn.classList.add("d-none");
            this.loadContacts();
            return;
        }

        if (clearSearchBtn) clearSearchBtn.classList.remove("d-none");
        this.renderLoading(true);

        const res = await API.searchContacts(trimmed);
        this.renderLoading(false);

        if (!res.ok) {
            this.renderError(res.data?.message || "Search failed.");
            return;
        }

        const results = res.data.contacts || [];
        this.renderContactsTable(results, trimmed);
    },

    updateStats(totalCount) {
        const totalCountEl = document.getElementById("totalContactsCount");
        const totalStatBadge = document.getElementById("statTotalContacts");

        if (totalCountEl) totalCountEl.textContent = totalCount;
        if (totalStatBadge) totalStatBadge.textContent = totalCount;
    },

    renderLoading(isLoading) {
        const loadingIndicator = document.getElementById("contactsLoading");
        const tableCard = document.getElementById("contactsTableCard");
        const emptyState = document.getElementById("contactsEmptyState");

        if (isLoading) {
            if (loadingIndicator) loadingIndicator.classList.remove("d-none");
            if (tableCard) tableCard.classList.add("d-none");
            if (emptyState) emptyState.classList.add("d-none");
        } else {
            if (loadingIndicator) loadingIndicator.classList.add("d-none");
        }
    },

    renderError(errorMessage) {
        const tbody = document.getElementById("contactsTableBody");
        const tableCard = document.getElementById("contactsTableCard");
        const emptyState = document.getElementById("contactsEmptyState");

        if (tableCard) tableCard.classList.remove("d-none");
        if (emptyState) emptyState.classList.add("d-none");

        if (tbody) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="5" class="text-center py-5">
                        <div class="text-danger mb-2"><i class="bi bi-exclamation-triangle-fill fs-2"></i></div>
                        <h6 class="fw-semibold text-danger">${API.escapeHtml(errorMessage)}</h6>
                        <button class="btn btn-sm btn-outline-primary mt-2" onclick="Contacts.loadContacts()">
                            <i class="bi bi-arrow-clockwise me-1"></i> Try Again
                        </button>
                    </td>
                </tr>
            `;
        }
    },

    renderContactsTable(contacts, searchQuery = null) {
        const tableCard = document.getElementById("contactsTableCard");
        const emptyState = document.getElementById("contactsEmptyState");
        const tbody = document.getElementById("contactsTableBody");

        if (!tbody) return;

        if (!contacts || contacts.length === 0) {
            if (tableCard) tableCard.classList.add("d-none");
            if (emptyState) {
                emptyState.classList.remove("d-none");
                if (searchQuery) {
                    emptyState.innerHTML = `
                        <div class="empty-state">
                            <div class="empty-state-icon">
                                <i class="bi bi-search"></i>
                            </div>
                            <h5 class="fw-bold mb-1">No Contacts Found</h5>
                            <p class="text-muted mb-3">No contacts matched your search for "${API.escapeHtml(searchQuery)}".</p>
                            <button class="btn btn-outline-primary" onclick="document.getElementById('contactSearchInput').value = ''; Contacts.loadContacts();">
                                <i class="bi bi-arrow-counterclockwise me-1"></i> Clear Search
                            </button>
                        </div>
                    `;
                } else {
                    emptyState.innerHTML = `
                        <div class="empty-state">
                            <div class="empty-state-icon">
                                <i class="bi bi-people"></i>
                            </div>
                            <h5 class="fw-bold mb-1">No Contacts Yet</h5>
                            <p class="text-muted mb-3">Start building your contact list by adding your first contact or importing a CSV file.</p>
                            <div class="d-flex justify-content-center gap-2">
                                <button class="btn btn-primary action-add-contact" onclick="Contacts.openAddModal()">
                                    <i class="bi bi-person-plus-fill me-1"></i> Add Contact
                                </button>
                                <button class="btn btn-outline-secondary" onclick="document.getElementById('navImportExport')?.click()">
                                    <i class="bi bi-upload me-1"></i> Import CSV
                                </button>
                            </div>
                        </div>
                    `;
                }
            }
            return;
        }

        if (tableCard) tableCard.classList.remove("d-none");
        if (emptyState) emptyState.classList.add("d-none");

        tbody.innerHTML = contacts.map(contact => {
            const initials = API.getInitials(contact.name);
            const avatarBg = API.getAvatarColor(contact.name);

            // Phone numbers list
            const phones = contact.phone_numbers || [];
            const phoneHtml = phones.length > 0
                ? phones.map(p => `
                    <div class="contact-item-row">
                        <span class="badge-label">${API.escapeHtml(p.label || "Phone")}</span>
                        <a href="tel:${API.escapeHtml(p.phoneNumber)}" class="text-dark text-decoration-none small">
                            ${API.escapeHtml(p.phoneNumber)}
                        </a>
                    </div>
                `).join("")
                : `<span class="text-muted small">—</span>`;

            // Email addresses list
            const emails = contact.email_addresses || [];
            const emailHtml = emails.length > 0
                ? emails.map(e => `
                    <div class="contact-item-row">
                        <span class="badge-label">${API.escapeHtml(e.label || "Email")}</span>
                        <a href="mailto:${API.escapeHtml(e.emailAddress)}" class="text-dark text-decoration-none small">
                            ${API.escapeHtml(e.emailAddress)}
                        </a>
                    </div>
                `).join("")
                : `<span class="text-muted small">—</span>`;

            // Address
            const addressHtml = contact.address 
                ? `<span class="small text-secondary"><i class="bi bi-geo-alt me-1 text-muted"></i>${API.escapeHtml(contact.address)}</span>`
                : `<span class="text-muted small">—</span>`;

            return `
                <tr data-contact-id="${contact.id}">
                    <td>
                        <div class="d-flex align-items-center gap-3">
                            <div class="contact-avatar" style="background-color: ${avatarBg};">
                                ${initials}
                            </div>
                            <div>
                                <div class="fw-semibold text-dark">${API.escapeHtml(contact.name)}</div>
                            </div>
                        </div>
                    </td>
                    <td>${phoneHtml}</td>
                    <td>${emailHtml}</td>
                    <td>${addressHtml}</td>
                    <td class="text-end">
                        <div class="btn-group btn-group-sm">
                            <button 
                                class="btn btn-outline-secondary" 
                                title="Edit Contact" 
                                onclick="Contacts.openEditModal(${contact.id})"
                                aria-label="Edit contact"
                            >
                                <i class="bi bi-pencil"></i>
                            </button>
                            <button 
                                class="btn btn-outline-danger" 
                                title="Delete Contact" 
                                onclick="Contacts.openDeleteModal(${contact.id}, '${API.escapeHtml(contact.name).replace(/'/g, "\\'")}')"
                                aria-label="Delete contact"
                            >
                                <i class="bi bi-trash"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join("");
    },

    // -------------------------------------------------------------
    // Dynamic Form Rows (Phone Numbers & Email Addresses)
    // -------------------------------------------------------------
    addPhoneRow(phoneNumber = "", label = "Mobile") {
        const container = document.getElementById("phoneNumbersContainer");
        if (!container) return;

        const row = document.createElement("div");
        row.className = "dynamic-row phone-row d-flex align-items-center gap-2";
        row.innerHTML = `
            <div class="flex-grow-1">
                <input 
                    type="tel" 
                    class="form-control form-control-sm phone-input" 
                    placeholder="e.g. 9876543210" 
                    value="${API.escapeHtml(phoneNumber)}"
                >
            </div>
            <div style="width: 120px;">
                <select class="form-select form-select-sm phone-label-select">
                    <option value="Mobile" ${label === "Mobile" ? "selected" : ""}>Mobile</option>
                    <option value="Work" ${label === "Work" ? "selected" : ""}>Work</option>
                    <option value="Home" ${label === "Home" ? "selected" : ""}>Home</option>
                    <option value="Other" ${!["Mobile", "Work", "Home"].includes(label) ? "selected" : ""}>Other</option>
                </select>
            </div>
            <button type="button" class="btn btn-outline-danger btn-sm btn-remove-row" title="Remove" aria-label="Remove phone number">
                <i class="bi bi-x-lg"></i>
            </button>
        `;

        row.querySelector(".btn-remove-row").addEventListener("click", () => {
            // Keep at least one phone row if desired, or let user delete
            row.remove();
        });

        container.appendChild(row);
    },

    addEmailRow(emailAddress = "", label = "Personal") {
        const container = document.getElementById("emailAddressesContainer");
        if (!container) return;

        const row = document.createElement("div");
        row.className = "dynamic-row email-row d-flex align-items-center gap-2";
        row.innerHTML = `
            <div class="flex-grow-1">
                <input 
                    type="email" 
                    class="form-control form-control-sm email-input" 
                    placeholder="e.g. name@example.com" 
                    value="${API.escapeHtml(emailAddress)}"
                >
            </div>
            <div style="width: 120px;">
                <select class="form-select form-select-sm email-label-select">
                    <option value="Personal" ${label === "Personal" ? "selected" : ""}>Personal</option>
                    <option value="Work" ${label === "Work" ? "selected" : ""}>Work</option>
                    <option value="Other" ${!["Personal", "Work"].includes(label) ? "selected" : ""}>Other</option>
                </select>
            </div>
            <button type="button" class="btn btn-outline-danger btn-sm btn-remove-row" title="Remove" aria-label="Remove email address">
                <i class="bi bi-x-lg"></i>
            </button>
        `;

        row.querySelector(".btn-remove-row").addEventListener("click", () => {
            row.remove();
        });

        container.appendChild(row);
    },

    resetContactForm() {
        this.currentEditingId = null;
        const form = document.getElementById("contactForm");
        const modalTitle = document.getElementById("contactModalTitle");
        const errorContainer = document.getElementById("contactModalError");
        const phoneContainer = document.getElementById("phoneNumbersContainer");
        const emailContainer = document.getElementById("emailAddressesContainer");

        if (form) form.reset();
        if (modalTitle) modalTitle.innerHTML = `<i class="bi bi-person-plus me-2 text-primary"></i>Add New Contact`;
        if (errorContainer) errorContainer.innerHTML = "";

        if (phoneContainer) {
            phoneContainer.innerHTML = "";
            this.addPhoneRow(); // default 1 row
        }

        if (emailContainer) {
            emailContainer.innerHTML = "";
            this.addEmailRow(); // default 1 row
        }
    },

    openAddModal() {
        this.resetContactForm();
        const modalEl = document.getElementById("contactModal");
        if (modalEl) {
            const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
            modal.show();
        }
    },

    openEditModal(contactId) {
        const contact = this.contactsList.find(c => c.id === contactId);
        if (!contact) {
            Dashboard.showToast("Contact information not found.", "danger");
            return;
        }

        this.currentEditingId = contactId;
        const modalTitle = document.getElementById("contactModalTitle");
        const errorContainer = document.getElementById("contactModalError");
        const nameInput = document.getElementById("contactName");
        const addressInput = document.getElementById("contactAddress");
        const phoneContainer = document.getElementById("phoneNumbersContainer");
        const emailContainer = document.getElementById("emailAddressesContainer");

        if (modalTitle) modalTitle.innerHTML = `<i class="bi bi-pencil me-2 text-primary"></i>Edit Contact`;
        if (errorContainer) errorContainer.innerHTML = "";
        if (nameInput) nameInput.value = contact.name || "";
        if (addressInput) addressInput.value = contact.address || "";

        // Populate phone numbers
        if (phoneContainer) {
            phoneContainer.innerHTML = "";
            const phones = contact.phone_numbers || [];
            if (phones.length > 0) {
                phones.forEach(p => this.addPhoneRow(p.phoneNumber, p.label || "Mobile"));
            } else {
                this.addPhoneRow();
            }
        }

        // Populate email addresses
        if (emailContainer) {
            emailContainer.innerHTML = "";
            const emails = contact.email_addresses || [];
            if (emails.length > 0) {
                emails.forEach(e => this.addEmailRow(e.emailAddress, e.label || "Personal"));
            } else {
                this.addEmailRow();
            }
        }

        const modalEl = document.getElementById("contactModal");
        if (modalEl) {
            const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
            modal.show();
        }
    },

    // -------------------------------------------------------------
    // Save Contact (Create / Update)
    // -------------------------------------------------------------
    async handleContactFormSubmit(e) {
        e.preventDefault();

        const errorContainer = document.getElementById("contactModalError");
        const submitBtn = document.getElementById("saveContactBtn");
        const nameInput = document.getElementById("contactName");
        const addressInput = document.getElementById("contactAddress");

        if (errorContainer) errorContainer.innerHTML = "";

        const name = (nameInput?.value || "").trim();
        const address = (addressInput?.value || "").trim();

        if (!name) {
            this.showModalError("Contact name is required.");
            nameInput?.focus();
            return;
        }

        // Collect phone numbers
        const phoneRows = document.querySelectorAll("#phoneNumbersContainer .phone-row");
        const phoneNumbers = [];
        for (const row of phoneRows) {
            const num = row.querySelector(".phone-input")?.value.trim();
            const label = row.querySelector(".phone-label-select")?.value;
            if (num) {
                phoneNumbers.push({
                    phoneNumber: num,
                    label: label || null
                });
            }
        }

        // Collect email addresses
        const emailRows = document.querySelectorAll("#emailAddressesContainer .email-row");
        const emailAddresses = [];
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        for (const row of emailRows) {
            const email = row.querySelector(".email-input")?.value.trim();
            const label = row.querySelector(".email-label-select")?.value;
            if (email) {
                if (!emailPattern.test(email)) {
                    this.showModalError(`"${email}" is not a valid email address.`);
                    row.querySelector(".email-input")?.focus();
                    return;
                }
                emailAddresses.push({
                    emailAddress: email.toLowerCase(),
                    label: label || null
                });
            }
        }

        // Prepare payload according to backend format
        const payload = {
            name: name,
            address: address || null,
            phoneNumbers: phoneNumbers,
            emailAddresses: emailAddresses
        };

        // Loading state
        const originalBtnHtml = submitBtn.innerHTML;
        submitBtn.disabled = true;
        submitBtn.innerHTML = `
            <span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
            Saving...
        `;

        try {
            let res;
            if (this.currentEditingId) {
                // Update Contact
                res = await API.updateContact(this.currentEditingId, payload);
            } else {
                // Create Contact
                res = await API.createContact(payload);
            }

            if (!res.ok) {
                this.showModalError(res.data?.message || "Failed to save contact. Please check your inputs.");
                submitBtn.disabled = false;
                submitBtn.innerHTML = originalBtnHtml;
                return;
            }

            // Close modal
            const modalEl = document.getElementById("contactModal");
            if (modalEl) {
                const modal = bootstrap.Modal.getInstance(modalEl);
                if (modal) modal.hide();
            }

            submitBtn.disabled = false;
            submitBtn.innerHTML = originalBtnHtml;

            Dashboard.showToast(
                this.currentEditingId ? "Contact updated successfully!" : "Contact created successfully!",
                "success"
            );

            // Reload contacts
            this.loadContacts();

        } catch (err) {
            console.error("Save Contact Error:", err);
            this.showModalError("An unexpected error occurred while saving.");
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalBtnHtml;
        }
    },

    showModalError(msg) {
        const errorContainer = document.getElementById("contactModalError");
        if (errorContainer) {
            errorContainer.innerHTML = `
                <div class="alert alert-danger d-flex align-items-center mb-3">
                    <i class="bi bi-exclamation-triangle-fill me-2 flex-shrink-0"></i>
                    <div>${API.escapeHtml(msg)}</div>
                </div>
            `;
        }
    },

    // -------------------------------------------------------------
    // Delete Contact Flow
    // -------------------------------------------------------------
    openDeleteModal(contactId, contactName) {
        this.contactToDeleteId = contactId;
        const nameEl = document.getElementById("deleteContactName");
        if (nameEl) nameEl.textContent = contactName || "this contact";

        const modalEl = document.getElementById("deleteConfirmModal");
        if (modalEl) {
            const modal = bootstrap.Modal.getOrCreateInstance(modalEl);
            modal.show();
        }
    },

    async executeDeleteContact() {
        if (!this.contactToDeleteId) return;

        const confirmBtn = document.getElementById("confirmDeleteBtn");
        const originalHtml = confirmBtn.innerHTML;
        confirmBtn.disabled = true;
        confirmBtn.innerHTML = `
            <span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
            Deleting...
        `;

        try {
            const res = await API.deleteContact(this.contactToDeleteId);

            confirmBtn.disabled = false;
            confirmBtn.innerHTML = originalHtml;

            // Hide modal
            const modalEl = document.getElementById("deleteConfirmModal");
            if (modalEl) {
                const modal = bootstrap.Modal.getInstance(modalEl);
                if (modal) modal.hide();
            }

            if (!res.ok) {
                Dashboard.showToast(res.data?.message || "Failed to delete contact.", "danger");
                return;
            }

            Dashboard.showToast("Contact deleted successfully!", "success");
            this.contactToDeleteId = null;
            this.loadContacts();

        } catch (err) {
            console.error("Delete Error:", err);
            confirmBtn.disabled = false;
            confirmBtn.innerHTML = originalHtml;
            Dashboard.showToast("An unexpected error occurred during deletion.", "danger");
        }
    }
};

window.Contacts = Contacts;

document.addEventListener("DOMContentLoaded", () => {
    Contacts.init();
});
