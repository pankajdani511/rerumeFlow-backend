require("dotenv").config();
const express = require("express");
const cors = require("cors");

const requireAuth = require("./middleware/auth");

const authRouter = require("./routes/auth");
const documentsRouter = require("./routes/documents");
const applicationsRouter = require("./routes/applications");
const sharedLinksRouter = require("./routes/sharedLinks");
const dashboardRouter = require("./routes/dashboard");
const templatesRouter = require("./routes/templates");

if (!process.env.JWT_SECRET) {
  console.warn("⚠️  JWT_SECRET is not set in .env — copy .env.example to .env and fill it in.");
}

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", (req, res) => res.json({ ok: true }));

// Public — no login required to sign up or sign in
app.use("/api/auth", authRouter);

// Everything below requires a valid "Authorization: Bearer <token>" header
app.use("/api/documents", requireAuth, documentsRouter);
app.use("/api/applications", requireAuth, applicationsRouter);
app.use("/api/shared-links", requireAuth, sharedLinksRouter);
app.use("/api/dashboard", requireAuth, dashboardRouter);

// Templates are just a static list, no need to be behind auth
app.use("/api/templates", templatesRouter);

app.use((req, res) => res.status(404).json({ error: "Not found" }));

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Resume Loop API listening on http://localhost:${PORT}`));
