
const express = require("express");
const pool = require("../config/db");
const authenticateToken = require("../middleware/authMiddleware");

const multer = require("multer");
const csvParser = require("csv-parser");
const { Readable } = require("stream");

const router = express.Router();

// Configure CSV file upload
const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 2 * 1024 * 1024
    },
    fileFilter: (req, file, cb) => {
        if (
            file.originalname.toLowerCase().endsWith(".csv") &&
            (
                file.mimetype === "text/csv" ||
                file.mimetype === "application/vnd.ms-excel" ||
                file.mimetype === "application/octet-stream"
            )
        ) {
            cb(null, true);
        } else {
            cb(new Error("Only CSV files are allowed"));
        }
    }
});

// Protect all contact routes
router.use(authenticateToken);


// POST: Add a new contact
router.post("/", async (req, res) => {
    const client = await pool.connect();

    try {
        // 1. Get contact details from request body
        const { name, address, phoneNumbers, emailAddresses } = req.body;

        // 2. Validate contact name
        if (typeof name !== "string" || !name.trim()) {
            return res.status(400).json({
                message: "Contact name is required"
            });
        }

        // 3. Validate phone numbers and email addresses
        if (
            (phoneNumbers !== undefined && !Array.isArray(phoneNumbers)) ||
            (emailAddresses !== undefined && !Array.isArray(emailAddresses))
        ) {
            return res.status(400).json({
                message: "Phone numbers and email addresses must be arrays"
            });
        }

        const phones = phoneNumbers || [];
        const emails = emailAddresses || [];

        if (
            phones.some(phone =>
                !phone ||
                typeof phone.phoneNumber !== "string" ||
                !phone.phoneNumber.trim()
            )
        ) {
            return res.status(400).json({
                message: "Each phone number must contain a valid phoneNumber"
            });
        }

        if (
            emails.some(email =>
                !email ||
                typeof email.emailAddress !== "string" ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.emailAddress.trim())
            )
        ) {
            return res.status(400).json({
                message: "Each email address must be valid"
            });
        }

        // 4. Get logged-in user's ID from JWT
        const userId = req.user.userId;

        // 5. Start database transaction
        await client.query("BEGIN");

        // 6. Insert contact into contacts table
        const contactResult = await client.query(
            `INSERT INTO contacts (user_id, name, address)
             VALUES ($1, $2, $3)
             RETURNING id, user_id, name, address, created_at`,
            [userId, name.trim(), address || null]
        );

        const contact = contactResult.rows[0];

        // 7. Insert phone numbers
        for (const phone of phones) {
            await client.query(
                `INSERT INTO contact_phone_numbers
                 (contact_id, phone_number, label)
                 VALUES ($1, $2, $3)`,
                [
                    contact.id,
                    phone.phoneNumber.trim(),
                    phone.label || null
                ]
            );
        }

        // 8. Insert email addresses
        for (const email of emails) {
            await client.query(
                `INSERT INTO contact_email_addresses
                 (contact_id, email_address, label)
                 VALUES ($1, $2, $3)`,
                [
                    contact.id,
                    email.emailAddress.trim().toLowerCase(),
                    email.label || null
                ]
            );
        }

        // 9. Save all database changes
        await client.query("COMMIT");

        // 10. Send successful response
        res.status(201).json({
            message: "Contact created successfully!",
            contact: contact
        });

    } catch (error) {

        // Undo changes if something fails
        await client.query("ROLLBACK");

        console.error("Add contact error:", error.message);

        res.status(500).json({
            message: "Something went wrong while creating contact"
        });

    } finally {
        // Release database connection
        client.release();
    }
});



 // GET: View all contacts of logged-in user
router.get("/", async (req, res) => {
    try {
        // 1. Get logged-in user's ID from JWT
        const userId = req.user.userId;

        // 2. Fetch contacts with their phone numbers and emails
        const result = await pool.query(
            `SELECT
                c.id,
                c.name,
                c.address,
                c.created_at,
                c.updated_at,

                COALESCE(
                    (
                        SELECT json_agg(
                            json_build_object(
                                'id', p.id,
                                'phoneNumber', p.phone_number,
                                'label', p.label
                            )
                        )
                        FROM contact_phone_numbers p
                        WHERE p.contact_id = c.id
                    ),
                    '[]'::json
                ) AS phone_numbers,

                COALESCE(
                    (
                        SELECT json_agg(
                            json_build_object(
                                'id', e.id,
                                'emailAddress', e.email_address,
                                'label', e.label
                            )
                        )
                        FROM contact_email_addresses e
                        WHERE e.contact_id = c.id
                    ),
                    '[]'::json
                ) AS email_addresses

            FROM contacts c
            WHERE c.user_id = $1
            ORDER BY c.id DESC`,
            [userId]
        );

        // 3. Send contacts as response
        res.status(200).json({
            message: "Contacts fetched successfully!",
            totalContacts: result.rows.length,
            contacts: result.rows
        });

    } catch (error) {
        console.error("Fetch contacts error:", error.message);

        res.status(500).json({
            message: "Something went wrong while fetching contacts"
        });
    }
});




 // GET: Search contacts by name, phone number or email
router.get("/search", async (req, res) => {
    try {
        // 1. Get search keyword from URL
        const searchTerm = req.query.q;

        // 2. Validate search keyword
        if (
            typeof searchTerm !== "string" ||
            !searchTerm.trim()
        ) {
            return res.status(400).json({
                message: "Please provide a search keyword using ?q="
            });
        }

        const userId = req.user.userId;
        const keyword = `%${searchTerm.trim()}%`;

        // 3. Search only the logged-in user's contacts
        const result = await pool.query(
            `SELECT DISTINCT
                c.id,
                c.name,
                c.address,
                c.created_at,
                c.updated_at,

                COALESCE(
                    (
                        SELECT json_agg(
                            json_build_object(
                                'id', p.id,
                                'phoneNumber', p.phone_number,
                                'label', p.label
                            )
                        )
                        FROM contact_phone_numbers p
                        WHERE p.contact_id = c.id
                    ),
                    '[]'::json
                ) AS phone_numbers,

                COALESCE(
                    (
                        SELECT json_agg(
                            json_build_object(
                                'id', e.id,
                                'emailAddress', e.email_address,
                                'label', e.label
                            )
                        )
                        FROM contact_email_addresses e
                        WHERE e.contact_id = c.id
                    ),
                    '[]'::json
                ) AS email_addresses

            FROM contacts c

            LEFT JOIN contact_phone_numbers p
                ON p.contact_id = c.id

            LEFT JOIN contact_email_addresses e
                ON e.contact_id = c.id

            WHERE c.user_id = $1
            AND (
                c.name ILIKE $2
                OR p.phone_number ILIKE $2
                OR e.email_address ILIKE $2
            )

            ORDER BY c.id DESC`,
            [userId, keyword]
        );

        // 4. Return search results
        res.status(200).json({
            message: "Search completed successfully!",
            totalResults: result.rows.length,
            contacts: result.rows
        });

    } catch (error) {
        console.error("Search contacts error:", error.message);

        res.status(500).json({
            message: "Something went wrong while searching contacts"
        });
    }
});



 // PUT: Update an existing contact
router.put("/:id", async (req, res) => {
    const client = await pool.connect();

    try {
        // 1. Get contact ID from URL
        const contactId = Number(req.params.id);

        // 2. Get logged-in user's ID from JWT
        const userId = req.user.userId;

        // 3. Get updated details
        const { name, address, phoneNumbers, emailAddresses } = req.body;

        // 4. Validate contact ID
        if (!Number.isInteger(contactId) || contactId <= 0) {
            return res.status(400).json({
                message: "Invalid contact ID"
            });
        }

        // 5. Validate required name
        if (typeof name !== "string" || !name.trim()) {
            return res.status(400).json({
                message: "Contact name is required"
            });
        }

        // 6. Validate arrays
        if (
            !Array.isArray(phoneNumbers) ||
            !Array.isArray(emailAddresses)
        ) {
            return res.status(400).json({
                message: "Phone numbers and email addresses must be arrays"
            });
        }

        // 7. Validate phone numbers
        if (
            phoneNumbers.some(phone =>
                !phone ||
                typeof phone.phoneNumber !== "string" ||
                !phone.phoneNumber.trim()
            )
        ) {
            return res.status(400).json({
                message: "Each phone number must contain a valid phoneNumber"
            });
        }

        // 8. Validate email addresses
        if (
            emailAddresses.some(email =>
                !email ||
                typeof email.emailAddress !== "string" ||
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.emailAddress.trim())
            )
        ) {
            return res.status(400).json({
                message: "Each email address must be valid"
            });
        }

        await client.query("BEGIN");

        // 9. Update only if contact belongs to logged-in user
        const updateResult = await client.query(
            `UPDATE contacts
             SET name = $1,
                 address = $2,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $3 AND user_id = $4
             RETURNING id`,
            [name.trim(), address || null, contactId, userId]
        );

        // 10. Check whether contact exists
        if (updateResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                message: "Contact not found"
            });
        }

        // 11. Delete old phone numbers
        await client.query(
            "DELETE FROM contact_phone_numbers WHERE contact_id = $1",
            [contactId]
        );

        // 12. Delete old email addresses
        await client.query(
            "DELETE FROM contact_email_addresses WHERE contact_id = $1",
            [contactId]
        );

        // 13. Insert updated phone numbers
        for (const phone of phoneNumbers) {
            await client.query(
                `INSERT INTO contact_phone_numbers
                 (contact_id, phone_number, label)
                 VALUES ($1, $2, $3)`,
                [
                    contactId,
                    phone.phoneNumber.trim(),
                    phone.label || null
                ]
            );
        }

        // 14. Insert updated email addresses
        for (const email of emailAddresses) {
            await client.query(
                `INSERT INTO contact_email_addresses
                 (contact_id, email_address, label)
                 VALUES ($1, $2, $3)`,
                [
                    contactId,
                    email.emailAddress.trim().toLowerCase(),
                    email.label || null
                ]
            );
        }

        await client.query("COMMIT");

        res.status(200).json({
            message: "Contact updated successfully!"
        });

    } catch (error) {
        await client.query("ROLLBACK");

        console.error("Update contact error:", error.message);

        res.status(500).json({
            message: "Something went wrong while updating contact"
        });

    } finally {
        client.release();
    }
});



 // DELETE: Delete a contact
router.delete("/:id", async (req, res) => {
    try {
        // 1. Get contact ID from URL
        const contactId = Number(req.params.id);

        // 2. Get logged-in user's ID from JWT
        const userId = req.user.userId;

        // 3. Validate contact ID
        if (!Number.isInteger(contactId) || contactId <= 0) {
            return res.status(400).json({
                message: "Invalid contact ID"
            });
        }

        // 4. Delete only if contact belongs to logged-in user
        const result = await pool.query(
            `DELETE FROM contacts
             WHERE id = $1 AND user_id = $2
             RETURNING id, name`,
            [contactId, userId]
        );

        // 5. Check whether contact was found
        if (result.rows.length === 0) {
            return res.status(404).json({
                message: "Contact not found"
            });
        }

        // 6. Send success response
        res.status(200).json({
            message: "Contact deleted successfully!",
            deletedContact: result.rows[0]
        });

    } catch (error) {
        console.error("Delete contact error:", error.message);

        res.status(500).json({
            message: "Something went wrong while deleting contact"
        });
    }
});


 // POST: Import contacts from CSV
router.post("/import", upload.single("file"), async (req, res) => {

    try {
        // 1. Check whether a file was uploaded
        if (!req.file) {
            return res.status(400).json({
                message: "Please upload a CSV file"
            });
        }

        // 2. Get logged-in user's ID
        const userId = req.user.userId;

        // 3. Read CSV file
        const rows = await new Promise((resolve, reject) => {
            const data = [];

            Readable.from(req.file.buffer)
                .pipe(csvParser())
                .on("data", row => data.push(row))
                .on("end", () => resolve(data))
                .on("error", reject);
        });

        // 4. Check whether CSV contains data
        if (rows.length === 0) {
            return res.status(400).json({
                message: "CSV file is empty"
            });
        }

        let importedCount = 0;
        const failedRows = [];

        // 5. Process each CSV row
        for (let i = 0; i < rows.length; i++) {

            const row = rows[i];
            const rowNumber = i + 2;

            let client;

            try {
                // 6. Validate contact name
                if (
                    typeof row.name !== "string" ||
                    !row.name.trim()
                ) {
                    throw new Error("Contact name is required");
                }

                // 7. Read phone numbers
                const phones = row.phoneNumbers
                    ? row.phoneNumbers.split(";").map(p => p.trim()).filter(Boolean)
                    : [];

                // 8. Read email addresses
                const emails = row.emailAddresses
                    ? row.emailAddresses.split(";").map(e => e.trim().toLowerCase()).filter(Boolean)
                    : [];

                // 9. Validate phone numbers
                if (phones.some(phone => phone.length > 20)) {
                    throw new Error("Phone number must not exceed 20 characters");
                }

                // 10. Validate email addresses
                const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

                if (emails.some(email => !emailPattern.test(email))) {
                    throw new Error("Invalid email address");
                }

                // 11. Connect to database
                client = await pool.connect();

                await client.query("BEGIN");

                // 12. Insert contact
                const contactResult = await client.query(
                    `INSERT INTO contacts
                     (user_id, name, address)
                     VALUES ($1, $2, $3)
                     RETURNING id`,
                    [
                        userId,
                        row.name.trim(),
                        row.address?.trim() || null
                    ]
                );

                const contactId = contactResult.rows[0].id;

                // 13. Insert phone numbers
                for (const phone of phones) {
                    await client.query(
                        `INSERT INTO contact_phone_numbers
                         (contact_id, phone_number)
                         VALUES ($1, $2)`,
                        [contactId, phone]
                    );
                }

                // 14. Insert email addresses
                for (const email of emails) {
                    await client.query(
                        `INSERT INTO contact_email_addresses
                         (contact_id, email_address)
                         VALUES ($1, $2)`,
                        [contactId, email]
                    );
                }

                // 15. Save current row
                await client.query("COMMIT");

                importedCount++;

            } catch (error) {

                // Undo current row if something fails
                if (client) {
                    await client.query("ROLLBACK");
                }

                failedRows.push({
                    row: rowNumber,
                    name: row.name || null,
                    reason: error.message
                });

            } finally {
                if (client) {
                    client.release();
                }
            }
        }

        // 16. Send import report
        res.status(200).json({
            message: "CSV import completed",
            totalRows: rows.length,
            importedCount: importedCount,
            failedCount: failedRows.length,
            failedRows: failedRows
        });

    } catch (error) {

        console.error("CSV import error:", error.message);

        res.status(500).json({
            message: "Something went wrong during CSV import"
        });
    }
});



 // GET: Export user's contacts as CSV
router.get("/export", async (req, res) => {
    try {
        // 1. Get logged-in user's ID
        const userId = req.user.userId;

        // 2. Fetch contacts with phone numbers and emails
        const result = await pool.query(
            `SELECT
                c.id,
                c.name,
                c.address,

                COALESCE(
                    (
                        SELECT string_agg(p.phone_number, ';')
                        FROM contact_phone_numbers p
                        WHERE p.contact_id = c.id
                    ),
                    ''
                ) AS phone_numbers,

                COALESCE(
                    (
                        SELECT string_agg(e.email_address, ';')
                        FROM contact_email_addresses e
                        WHERE e.contact_id = c.id
                    ),
                    ''
                ) AS email_addresses

            FROM contacts c
            WHERE c.user_id = $1
            ORDER BY c.id ASC`,
            [userId]
        );

        // 3. Create CSV column headings
        const headers = [
            "id",
            "name",
            "address",
            "phoneNumbers",
            "emailAddresses"
        ];

        // 4. Escape CSV values safely
        const escapeCSV = (value) => {
            const text = String(value ?? "");
            return `"${text.replace(/"/g, '""')}"`;
        };

        // 5. Convert database rows into CSV rows
        const csvRows = result.rows.map(contact => [
            contact.id,
            contact.name,
            contact.address,
            contact.phone_numbers,
            contact.email_addresses
        ]);

        // 6. Combine headings and data
        const csvContent = [
            headers.map(escapeCSV).join(","),
            ...csvRows.map(row =>
                row.map(escapeCSV).join(",")
            )
        ].join("\r\n");

        // 7. Set download response headers
        res.setHeader("Content-Type", "text/csv; charset=utf-8");

        res.setHeader(
            "Content-Disposition",
            'attachment; filename="contacts.csv"'
        );

        // 8. Send CSV file
        res.status(200).send("\uFEFF" + csvContent);

    } catch (error) {
        console.error("CSV export error:", error.message);

        res.status(500).json({
            message: "Something went wrong while exporting contacts"
        });
    }
});


module.exports = router;
