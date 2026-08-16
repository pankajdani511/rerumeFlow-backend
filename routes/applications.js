const express = require("express");
const router = express.Router();
const pool = require("../db");



// GET /api/applications
router.get("/", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT a.id, a.company, a.role, a.status, a.updated_at, a.document_id, d.title AS document_title
       FROM applications a
       LEFT JOIN documents d ON d.id = a.document_id
       WHERE a.user_id = ?
       ORDER BY a.updated_at DESC`,
      [req.userId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load applications" });
  }
});

// POST /api/applications
router.post("/", async (req, res) => {
  const { company, role, status, documentId } = req.body;
  if (!company || !role) return res.status(400).json({ error: "company and role are required" });
  try {
    const [result] = await pool.query(
      "INSERT INTO applications (user_id, document_id, company, role, status) VALUES (?, ?, ?, ?, ?)",
      [req.userId, documentId || null, company, role, status || "saved"]
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create application" });
  }
});

// PUT /api/applications/:id -> mainly used to move it between kanban columns
router.put("/:id", async (req, res) => {
  const { status, company, role } = req.body;
  try {
    await pool.query(
      "UPDATE applications SET status = COALESCE(?, status), company = COALESCE(?, company), role = COALESCE(?, role) WHERE id = ? AND user_id = ?",
      [status, company, role, req.params.id, req.userId]
    );
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update application" });
  }
});

// DELETE /api/applications/:id
router.delete("/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM applications WHERE id = ? AND user_id = ?", [req.params.id, req.userId]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete application" });
  }
});

module.exports = router;
