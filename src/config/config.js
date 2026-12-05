// Centralized configuration. Reads from environment with safe fallbacks so
// existing deployments keep working even if the env vars are not yet set.
const PORT = process.env.PORT || 3000;

// JWT signing secret. In production ALWAYS set JWT_SECRET in the environment.
const JWT_SECRET = process.env.JWT_SECRET || "dev@ttinder@7789";

// Comma-separated list of allowed browser origins. Falls back to the known
// production frontend plus common local Vite dev ports.
const allowedOrigins = (
  process.env.CORS_ORIGINS ||
  "https://devtinder-web-opqj.onrender.com,http://localhost:5173,http://localhost:5174"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

module.exports = { PORT, JWT_SECRET, allowedOrigins };
