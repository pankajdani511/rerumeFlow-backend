const express = require("express");
const router = express.Router();
const pool = require("../db");



// GET /api/dashboard -> counts used by the dashboard stat cards + pipeline
router.get("/", async (req, res) => {
  try {
    const [[{ documentCount }]] = await pool.query(
      "SELECT COUNT(*) AS documentCount FROM documents WHERE user_id = ?", [req.userId]
    );
    const [[{ applicationCount }]] = await pool.query(
      "SELECT COUNT(*) AS applicationCount FROM applications WHERE user_id = ?", [req.userId]
    );
    const [[{ exportCount }]] = await pool.query(
      `SELECT COUNT(*) AS exportCount FROM exports e
       JOIN documents d ON d.id = e.document_id WHERE d.user_id = ?`, [req.userId]
    );
    const [pipelineRows] = await pool.query(
      "SELECT status, COUNT(*) AS count FROM applications WHERE user_id = ? GROUP BY status", [req.userId]
    );
    const [recentDocs] = await pool.query(
      "SELECT id, title, template, updated_at FROM documents WHERE user_id = ? ORDER BY updated_at DESC LIMIT 4",
      [req.userId]
    );

    res.json({
      documentCount,
      applicationCount,
      savedVersionCount: 0,
      exportCount,
      pipeline: pipelineRows,
      recentDocuments: recentDocs,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load dashboard" });
  }
});

module.exports = router;
