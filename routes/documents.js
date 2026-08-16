// Routes for documents, and the sections/bullets that live inside them.
// Every route here runs behind requireAuth (mounted in server.js), so
// req.userId is always the logged-in user's id. We double-check ownership
// on every section/bullet write too, so one user can never edit another
// user's document even if they guess an id.
const express = require("express");
const router = express.Router();
const pool = require("../db");

// Small helper: confirms a document belongs to the current user before
// letting a section/bullet mutation go through.
async function assertOwnsDocument(documentId, userId) {
  const [[doc]] = await pool.query("SELECT id FROM documents WHERE id = ? AND user_id = ?", [documentId, userId]);
  return !!doc;
}

async function assertOwnsSection(sectionId, userId) {
  const [[row]] = await pool.query(
    `SELECT s.id FROM sections s
     JOIN documents d ON d.id = s.document_id
     WHERE s.id = ? AND d.user_id = ?`,
    [sectionId, userId]
  );
  return !!row;
}

async function assertOwnsBullet(bulletId, userId) {
  const [[row]] = await pool.query(
    `SELECT b.id FROM bullets b
     JOIN sections s ON s.id = b.section_id
     JOIN documents d ON d.id = s.document_id
     WHERE b.id = ? AND d.user_id = ?`,
    [bulletId, userId]
  );
  return !!row;
}

// GET /api/documents  -> list (without sections, for the Documents page)
router.get("/", async (req, res) => {
  try {
    const [rows] = await pool.query(
      "SELECT id, title, type, template, updated_at FROM documents WHERE user_id = ? ORDER BY updated_at DESC",
      [req.userId]
    );
    res.json(rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load documents" });
  }
});

// GET /api/documents/:id -> full document with sections + bullets, for the editor
router.get("/:id", async (req, res) => {
  try {
    const [[doc]] = await pool.query(
      "SELECT id, title, type, template, updated_at FROM documents WHERE id = ? AND user_id = ?",
      [req.params.id, req.userId]
    );
    if (!doc) return res.status(404).json({ error: "Document not found" });

    const [sections] = await pool.query(
      "SELECT id, heading, position FROM sections WHERE document_id = ? ORDER BY position",
      [doc.id]
    );
    for (const section of sections) {
      const [bullets] = await pool.query(
        "SELECT id, content, position FROM bullets WHERE section_id = ? ORDER BY position",
        [section.id]
      );
      section.bullets = bullets;
    }
    doc.sections = sections;
    res.json(doc);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to load document" });
  }
});

// POST /api/documents -> create a new document (with a starter "Profile" section)
router.post("/", async (req, res) => {
  const { title, type, template } = req.body;
  if (!title) return res.status(400).json({ error: "title is required" });
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [result] = await conn.query(
      "INSERT INTO documents (user_id, title, type, template) VALUES (?, ?, ?, ?)",
      [req.userId, title, type || "resume", template || "classic"]
    );
    const [secResult] = await conn.query(
      "INSERT INTO sections (document_id, heading, position) VALUES (?, 'Profile', 0)",
      [result.insertId]
    );
    await conn.query(
      "INSERT INTO bullets (section_id, content, position) VALUES (?, 'Write a short summary about yourself.', 0)",
      [secResult.insertId]
    );
    await conn.commit();
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    await conn.rollback();
    console.error(err);
    res.status(500).json({ error: "Failed to create document" });
  } finally {
    conn.release();
  }
});

// PUT /api/documents/:id -> rename / change type / template
router.put("/:id", async (req, res) => {
  const { title, type, template } = req.body;
  try {
    await pool.query(
      "UPDATE documents SET title = COALESCE(?, title), type = COALESCE(?, type), template = COALESCE(?, template) WHERE id = ? AND user_id = ?",
      [title, type, template, req.params.id, req.userId]
    );
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update document" });
  }
});

// DELETE /api/documents/:id
router.delete("/:id", async (req, res) => {
  try {
    await pool.query("DELETE FROM documents WHERE id = ? AND user_id = ?", [req.params.id, req.userId]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete document" });
  }
});

/* ---------------- Sections ---------------- */

// POST /api/documents/:id/sections -> add a section
router.post("/:id/sections", async (req, res) => {
  const { heading } = req.body;
  try {
    if (!(await assertOwnsDocument(req.params.id, req.userId))) {
      return res.status(404).json({ error: "Document not found" });
    }
    const [[{ maxPos }]] = await pool.query(
      "SELECT COALESCE(MAX(position), -1) + 1 AS maxPos FROM sections WHERE document_id = ?",
      [req.params.id]
    );
    const [result] = await pool.query(
      "INSERT INTO sections (document_id, heading, position) VALUES (?, ?, ?)",
      [req.params.id, heading || "New section", maxPos]
    );
    await pool.query("UPDATE documents SET updated_at = NOW() WHERE id = ?", [req.params.id]);
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to add section" });
  }
});

// PUT /api/documents/sections/:sectionId -> rename a section
router.put("/sections/:sectionId", async (req, res) => {
  const { heading } = req.body;
  try {
    if (!(await assertOwnsSection(req.params.sectionId, req.userId))) {
      return res.status(404).json({ error: "Section not found" });
    }
    await pool.query("UPDATE sections SET heading = ? WHERE id = ?", [heading, req.params.sectionId]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update section" });
  }
});

// DELETE /api/documents/sections/:sectionId
router.delete("/sections/:sectionId", async (req, res) => {
  try {
    if (!(await assertOwnsSection(req.params.sectionId, req.userId))) {
      return res.status(404).json({ error: "Section not found" });
    }
    await pool.query("DELETE FROM sections WHERE id = ?", [req.params.sectionId]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete section" });
  }
});

/* ---------------- Bullets ---------------- */

// POST /api/documents/sections/:sectionId/bullets -> add a bullet
router.post("/sections/:sectionId/bullets", async (req, res) => {
  const { content } = req.body;
  try {
    if (!(await assertOwnsSection(req.params.sectionId, req.userId))) {
      return res.status(404).json({ error: "Section not found" });
    }
    const [[{ maxPos }]] = await pool.query(
      "SELECT COALESCE(MAX(position), -1) + 1 AS maxPos FROM bullets WHERE section_id = ?",
      [req.params.sectionId]
    );
    const [result] = await pool.query(
      "INSERT INTO bullets (section_id, content, position) VALUES (?, ?, ?)",
      [req.params.sectionId, content || "", maxPos]
    );
    res.status(201).json({ id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to add bullet" });
  }
});

// PUT /api/documents/bullets/:bulletId -> edit bullet text
router.put("/bullets/:bulletId", async (req, res) => {
  const { content } = req.body;
  try {
    if (!(await assertOwnsBullet(req.params.bulletId, req.userId))) {
      return res.status(404).json({ error: "Bullet not found" });
    }
    await pool.query("UPDATE bullets SET content = ? WHERE id = ?", [content, req.params.bulletId]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to update bullet" });
  }
});

// DELETE /api/documents/bullets/:bulletId
router.delete("/bullets/:bulletId", async (req, res) => {
  try {
    if (!(await assertOwnsBullet(req.params.bulletId, req.userId))) {
      return res.status(404).json({ error: "Bullet not found" });
    }
    await pool.query("DELETE FROM bullets WHERE id = ?", [req.params.bulletId]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to delete bullet" });
  }
});

// POST /api/documents/:id/export -> record that an export happened (for the stat counter)
router.post("/:id/export", async (req, res) => {
  try {
    if (!(await assertOwnsDocument(req.params.id, req.userId))) {
      return res.status(404).json({ error: "Document not found" });
    }
    await pool.query("INSERT INTO exports (document_id) VALUES (?)", [req.params.id]);
    res.status(201).json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to record export" });
  }
});

module.exports = router;
