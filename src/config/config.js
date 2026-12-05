// Centralized configuration. Reads from environment with safe fallbacks so
// existing deployments keep working even if the env vars are not yet set.
const PORT = process.env.PORT || 3000;

// JWT signing secret. In production ALWAYS set JWT_SECRET in the environment.
const JWT_SECRET = process.env.JWT_SECRET || "dev@ttinder@7789";
if (!process.env.JWT_SECRET) {
  if (process.env.NODE_ENV === "production") {
    throw new Error(
      "JWT_SECRET must be set in production — refusing to start with the insecure default."
    );
  }
  console.warn(
    "[config] JWT_SECRET not set; using an insecure development fallback. Do NOT use this in production."
  );
}

// Comma-separated list of allowed browser origins. Falls back to the known
// production frontend plus common local Vite dev ports.
const allowedOrigins = (
  process.env.CORS_ORIGINS ||
  "https://devtinder-web-opqj.onrender.com,http://localhost:5173,http://localhost:5174"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// GitHub OAuth app credentials (for "Code DNA" GitHub-verified matching).
// Create an app at https://github.com/settings/applications/new with
// callback URL "<this API's public URL>/auth/github/callback".
const GITHUB_CLIENT_ID = process.env.GITHUB_CLIENT_ID || "";
const GITHUB_CLIENT_SECRET = process.env.GITHUB_CLIENT_SECRET || "";
const GITHUB_CALLBACK_URL =
  process.env.GITHUB_CALLBACK_URL ||
  "https://devtinder-4-xzbi.onrender.com/auth/github/callback";
// Where to send the browser back to after the OAuth dance completes.
const FRONTEND_URL =
  process.env.FRONTEND_URL || "https://devtinder-web-opqj.onrender.com";

module.exports = {
  PORT,
  JWT_SECRET,
  allowedOrigins,
  GITHUB_CLIENT_ID,
  GITHUB_CLIENT_SECRET,
  GITHUB_CALLBACK_URL,
  FRONTEND_URL,
};
