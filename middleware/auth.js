// Checks for a valid "Authorization: Bearer <token>" header on every
// request to a protected route. If the token is valid, req.userId is set
// to the logged-in user's id and the request continues; otherwise we
// respond with 401 before the route handler ever runs.
const jwt = require("jsonwebtoken");

function requireAuth(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) return res.status(401).json({ error: "Missing or invalid Authorization header" });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = payload.userId;
    next();
  } catch (err) {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

module.exports = requireAuth;
