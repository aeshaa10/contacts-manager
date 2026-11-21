/**
 * Import & Export Controller
 * Manages CSV import with validation, error breakdown, drag-and-drop, and CSV export
 */
const ImportExport = {
    selectedFile: null,

    init() {
        this.bindEvents();
    },

    bindEvents() {
        // File input change
        const fileInput = document.getElementById("csvFileInput");
        if (fileInput) {
            fileInput.addEventListener("change", (e) => {
                if (e.target.files && e.target.files.length > 0) {
                    this.handleFileSelected(e.target.files[0]);
                }
            });
        }

        // Drag and Drop support
        const dropZone = document.getElementById("csvDropZone");
        if (dropZone && fileInput) {
            dropZone.addEventListener("click", () => fileInput.click());

            ["dragenter", "dragover"].forEach(eventName => {
                dropZone.addEventListener(eventName, (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    dropZone.classList.add("dragover");
                });
            });

            ["dragleave", "drop"].forEach(eventName => {
                dropZone.addEventListener(eventName, (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    dropZone.classList.remove("dragover");
                });
            });

            dropZone.addEventListener("drop", (e) => {
                const files = e.dataTransfer.files;
                if (files && files.length > 0) {
                    this.handleFileSelected(files[0]);
                }
            });
        }

        // Remove selected file button
        const removeFileBtn = document.getElementById("removeCsvFileBtn");
        if (removeFileBtn) {
            removeFileBtn.addEventListener("click", () => this.clearSelectedFile());
        }

        // Import Submit Button
        const submitImportBtn = document.getElementById("submitImportBtn");
        if (submitImportBtn) {
            submitImportBtn.addEventListener("click", () => this.executeImport());
        }

        // Export Button (can be in multiple places: topbar, sidebar, table header)
        const exportBtns = document.querySelectorAll(".action-export-csv");
        exportBtns.forEach(btn => {
            btn.addEventListener("click", (e) => {
                e.preventDefault();
                this.executeExport(btn);
            });
        });

        // Download sample CSV template
        const downloadSampleBtn = document.getElementById("downloadSampleCsvBtn");
        if (downloadSampleBtn) {
            downloadSampleBtn.addEventListener("click", (e) => {
                e.preventDefault();
                this.downloadSampleCSV();
            });
        }
    },

    handleFileSelected(file) {
        const errorContainer = document.getElementById("importErrorContainer");
        const fileInfoCard = document.getElementById("selectedFileInfoCard");
        const fileNameEl = document.getElementById("selectedFileName");
        const fileSizeEl = document.getElementById("selectedFileSize");
        const submitBtn = document.getElementById("submitImportBtn");
        const resultsContainer = document.getElementById("importResultsContainer");

        if (errorContainer) errorContainer.innerHTML = "";
        if (resultsContainer) resultsContainer.classList.add("d-none");

        // Validate extension
        if (!file.name.toLowerCase().endsWith(".csv")) {
            this.showError("Only CSV files (.csv) are supported.");
            this.clearSelectedFile();
            return;
        }

        // Validate size (max 2MB = 2 * 1024 * 1024 bytes)
        const maxSizeBytes = 2 * 1024 * 1024;
        if (file.size > maxSizeBytes) {
            this.showError("File size exceeds 2 MB. Please choose a smaller CSV file.");
            this.clearSelectedFile();
            return;
        }

        this.selectedFile = file;

        if (fileInfoCard) fileInfoCard.classList.remove("d-none");
        if (fileNameEl) fileNameEl.textContent = file.name;
        if (fileSizeEl) fileSizeEl.textContent = `${(file.size / 1024).toFixed(1)} KB`;
        if (submitBtn) submitBtn.disabled = false;
    },

    clearSelectedFile() {
        this.selectedFile = null;
        const fileInput = document.getElementById("csvFileInput");
        const fileInfoCard = document.getElementById("selectedFileInfoCard");
        const submitBtn = document.getElementById("submitImportBtn");

        if (fileInput) fileInput.value = "";
        if (fileInfoCard) fileInfoCard.classList.add("d-none");
        if (submitBtn) submitBtn.disabled = true;
    },

    showError(message) {
        const errorContainer = document.getElementById("importErrorContainer");
        if (errorContainer) {
            errorContainer.innerHTML = `
                <div class="alert alert-danger d-flex align-items-center mb-3">
                    <i class="bi bi-exclamation-triangle-fill me-2 flex-shrink-0"></i>
                    <div>${API.escapeHtml(message)}</div>
                </div>
            `;
        }
    },

    async executeImport() {
        if (!this.selectedFile) {
            this.showError("Please select a valid CSV file to upload.");
            return;
        }

        const submitBtn = document.getElementById("submitImportBtn");
        const resultsContainer = document.getElementById("importResultsContainer");
        const errorContainer = document.getElementById("importErrorContainer");

        if (errorContainer) errorContainer.innerHTML = "";
        if (resultsContainer) resultsContainer.classList.add("d-none");

        const originalHtml = submitBtn.innerHTML;
        submitBtn.disabled = true;
        submitBtn.innerHTML = `
            <span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
            Importing...
        `;

        try {
            const res = await API.importCSV(this.selectedFile);

            submitBtn.disabled = false;
            submitBtn.innerHTML = originalHtml;

            if (!res.ok) {
                this.showError(res.data?.message || "CSV import failed. Please check the file format.");
                return;
            }

            const data = res.data;
            this.renderImportResults(data);

            // Notify user
            if (data.importedCount > 0) {
                Dashboard.showToast(`Imported ${data.importedCount} contact(s) successfully!`, "success");
                // Refresh contacts list in background
                if (window.Contacts) {
                    Contacts.loadContacts();
                }
            } else {
                Dashboard.showToast("No contacts could be imported.", "warning");
            }

        } catch (err) {
            console.error("Import Error:", err);
            submitBtn.disabled = false;
            submitBtn.innerHTML = originalHtml;
            this.showError("An unexpected error occurred during CSV import.");
        }
    },

    renderImportResults(data) {
        const resultsContainer = document.getElementById("importResultsContainer");
        if (!resultsContainer) return;

        const total = data.totalRows || 0;
        const imported = data.importedCount || 0;
        const failed = data.failedCount || 0;
        const failedRows = data.failedRows || [];

        let failedRowsHtml = "";
        if (failedRows.length > 0) {
            failedRowsHtml = `
                <div class="mt-3">
                    <h6 class="fw-semibold text-danger mb-2">Failed Rows Details (${failedRows.length})</h6>
                    <div class="table-responsive border rounded" style="max-height: 220px; overflow-y: auto;">
                        <table class="table table-sm table-striped mb-0 small">
                            <thead class="table-light">
                                <tr>
                                    <th style="width: 70px;">Row #</th>
                                    <th>Contact Name</th>
                                    <th>Reason / Error</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${failedRows.map(r => `
                                    <tr>
                                        <td class="fw-bold">${r.row}</td>
                                        <td>${API.escapeHtml(r.name || "—")}</td>
                                        <td class="text-danger">${API.escapeHtml(r.reason || "Validation failed")}</td>
                                    </tr>
                                `).join("")}
                            </tbody>
                        </table>
                    </div>
                </div>
            `;
        }

        resultsContainer.innerHTML = `
            <div class="card border-0 bg-light p-3 mt-3">
                <div class="d-flex align-items-center justify-content-between mb-2">
                    <h6 class="fw-bold mb-0">Import Summary</h6>
                    <span class="badge ${failed === 0 ? "bg-success" : "bg-warning text-dark"}">
                        ${imported} / ${total} Successful
                    </span>
                </div>
                <div class="row g-2 text-center my-2">
                    <div class="col-4">
                        <div class="p-2 border rounded bg-white">
                            <div class="text-muted small">Total Rows</div>
                            <div class="fw-bold fs-5">${total}</div>
                        </div>
                    </div>
                    <div class="col-4">
                        <div class="p-2 border rounded bg-white">
                            <div class="text-success small">Imported</div>
                            <div class="fw-bold fs-5 text-success">${imported}</div>
                        </div>
                    </div>
                    <div class="col-4">
                        <div class="p-2 border rounded bg-white">
                            <div class="text-danger small">Failed</div>
                            <div class="fw-bold fs-5 text-danger">${failed}</div>
                        </div>
                    </div>
                </div>
                ${failedRowsHtml}
            </div>
        `;

        resultsContainer.classList.remove("d-none");
    },

    async executeExport(btnTrigger) {
        let originalHtml = "";
        if (btnTrigger) {
            originalHtml = btnTrigger.innerHTML;
            btnTrigger.disabled = true;
            btnTrigger.innerHTML = `<span class="spinner-border spinner-border-sm me-1" role="status"></span> Exporting...`;
        }

        try {
            const res = await API.exportCSV();

            if (btnTrigger) {
                btnTrigger.disabled = false;
                btnTrigger.innerHTML = originalHtml;
            }

            if (!res.ok) {
                Dashboard.showToast(res.error || "Failed to export contacts.", "danger");
                return;
            }

            Dashboard.showToast("Contacts exported successfully!", "success");

        } catch (err) {
            console.error("Export Error:", err);
            if (btnTrigger) {
                btnTrigger.disabled = false;
                btnTrigger.innerHTML = originalHtml;
            }
            Dashboard.showToast("An unexpected error occurred during export.", "danger");
        }
    },

    downloadSampleCSV() {
        const sampleContent = 
            'name,address,phoneNumbers,emailAddresses\r\n' +
            'Rahul Sharma,"Rajkot, Gujarat","9876543210;9123456780","rahul@gmail.com;rahul@company.com"\r\n' +
            'Priya Patel,"Ahmedabad, Gujarat","9876543211","priya@gmail.com"\r\n' +
            'Amit Shah,"Rajkot, Gujarat","9876543212","amit@gmail.com"';

        const blob = new Blob(["\uFEFF" + sampleContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "sample_contacts.csv";
        document.body.appendChild(a);
        a.click();
        URL.revokeObjectURL(url);
        document.body.removeChild(a);
    }
};

window.ImportExport = ImportExport;

document.addEventListener("DOMContentLoaded", () => {
    ImportExport.init();
});
