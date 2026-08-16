const express = require("express");
const router = express.Router();
const pool = require("../db");

function slugify(title) {
  return (
    title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "") +
    "-" +
    Math.random().toString(36).slice(2, 8)
  );
}

// GET /api/shared-links -> only links for documents owned by the logged-in user
router.get("/", async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT sl.id, sl.slug, sl.created_at, sl.document_id, d.title AS document_title
       FROM shared_links sl
       JOIN documents d ON d.id = sl.document_id
       WHERE d.user_id = ?
       ORDER BY sl.created_at DESC`,
      [req.userId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load shared links" });
  }
});

// POST /api/shared-links  { documentId }
router.post("/", async (req, res) => {
  const { documentId } = req.body;
  try {
    const [[doc]] = await pool.query(
      "SELECT title FROM documents WHERE id = ? AND user_id = ?",
      [documentId, req.userId]
    );
    if (!doc) return res.status(404).json({ error: "Document not found" });
    const slug = slugify(doc.title);
    const [result] = await pool.query(
      "INSERT INTO shared_links (document_id, slug) VALUES (?, ?)",
      [documentId, slug]
    );
    res.status(201).json({ id: result.insertId, slug });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to create shared link" });
  }
});

// DELETE /api/shared-links/:id -> only if the underlying document belongs to this user
router.delete("/:id", async (req, res) => {
  try {
    await pool.query(
      `DELETE sl FROM shared_links sl
       JOIN documents d ON d.id = sl.document_id
       WHERE sl.id = ? AND d.user_id = ?`,
      [req.params.id, req.userId]
    );
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete shared link" });
  }
});

module.exports = router;
