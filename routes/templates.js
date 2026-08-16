// Templates are just a fixed list for this basic clone — no table needed.
const express = require("express");
const router = express.Router();

const TEMPLATES = [
  { id: "classic", name: "Classic", kind: "simple", color: "#6366f1" },
  { id: "modern", name: "Modern", kind: "simple", color: "#2dd4bf" },
  { id: "technical", name: "Technical", kind: "sidebar", color: "#f97316" },
  { id: "test", name: "test", kind: "sidebar", color: "#2dd4bf" },
  { id: "sidebar-gold", name: "Sidebar Gold", kind: "sidebar", color: "#f5b942" },
  { id: "sidebar-teal", name: "Sidebar Teal", kind: "sidebar", color: "#2dd4bf" },
  { id: "sidebar-blue", name: "Sidebar Blue", kind: "sidebar", color: "#3b82f6" },
  { id: "simple", name: "Simple", kind: "simple", color: "#9ca3af" },
];

router.get("/", (req, res) => res.json(TEMPLATES));

module.exports = router;
