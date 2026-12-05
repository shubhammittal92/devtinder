const express = require("express");
const axios = require("axios");
const jwt = require("jsonwebtoken");
const githubRouter = express.Router();

const { userAuth } = require("../middlewares/auth");
const { analyzeGithubProfile } = require("../utils/githubAnalyzer");
const {
  GITHUB_CLIENT_ID,
  GITHUB_CLIENT_SECRET,
  GITHUB_CALLBACK_URL,
  FRONTEND_URL,
  JWT_SECRET,
} = require("../config/config");

// Step 1: redirect the browser to GitHub's consent screen. The logged-in
// user's id is signed into a short-lived state token so the callback (a
// separate, unauthenticated GET from GitHub) knows whose account to attach
// the result to, without relying on a session cookie surviving the redirect.
githubRouter.get("/auth/github/connect", userAuth, (req, res) => {
  if (!GITHUB_CLIENT_ID) {
    return res
      .status(503)
      .json({ message: "GitHub integration is not configured on this server." });
  }
  const state = jwt.sign({ uid: req.user._id.toString() }, JWT_SECRET, {
    expiresIn: "10m",
  });
  const params = new URLSearchParams({
    client_id: GITHUB_CLIENT_ID,
    redirect_uri: GITHUB_CALLBACK_URL,
    scope: "read:user repo:status", // public profile + enough to read public repo metadata
    state,
  });
  res.redirect(`https://github.com/login/oauth/authorize?${params.toString()}`);
});

// Step 2: GitHub redirects back here with a ?code. Exchange it for an
// access token, run the Code DNA analysis, persist it on the user, then
// bounce the browser back to the frontend profile page.
githubRouter.get("/auth/github/callback", async (req, res) => {
  const { code, state } = req.query;
  try {
    const { uid } = jwt.verify(state, JWT_SECRET);

    const tokenRes = await axios.post(
      "https://github.com/login/oauth/access_token",
      {
        client_id: GITHUB_CLIENT_ID,
        client_secret: GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: GITHUB_CALLBACK_URL,
      },
      { headers: { Accept: "application/json" } }
    );

    const accessToken = tokenRes.data.access_token;
    if (!accessToken) {
      throw new Error(tokenRes.data.error_description || "No access token returned");
    }

    const githubData = await analyzeGithubProfile(accessToken);

    const User = require("../models/user");
    await User.findByIdAndUpdate(uid, { $set: { github: githubData } });

    res.redirect(`${FRONTEND_URL}/profile?github=connected`);
  } catch (err) {
    console.error("GitHub OAuth callback failed:", err.message);
    res.redirect(`${FRONTEND_URL}/profile?github=error`);
  }
});

// Manual re-sync (e.g. "Refresh my Code DNA" button) without redoing the
// OAuth consent dance -- only works if we still have a reasonably fresh
// link; for simplicity this MVP requires re-connecting to refresh, so this
// endpoint just reports current status.
githubRouter.get("/auth/github/status", userAuth, (req, res) => {
  const gh = req.user.github || {};
  res.json({
    connected: !!gh.verified,
    username: gh.username || null,
    lastSyncedAt: gh.lastSyncedAt || null,
  });
});

module.exports = githubRouter;
