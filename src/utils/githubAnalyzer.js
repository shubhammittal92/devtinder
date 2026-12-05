const axios = require("axios");

const GITHUB_API = "https://api.github.com";

// A tiny wrapper so every GitHub call carries the right headers and, if the
// user authorized via OAuth, their access token (raises the rate limit from
// 60/hr unauthenticated to 5000/hr).
const client = (accessToken) =>
  axios.create({
    baseURL: GITHUB_API,
    headers: {
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    timeout: 10000,
  });

// Fetch the authenticated GitHub user's basic profile + their repos, then
// derive a "Code DNA" fingerprint: top languages by actual bytes of code,
// repo topics, how many repos were pushed to recently, and WHEN (hour of
// day, UTC) they tend to commit -- a real signal for collaboration fit that
// no self-reported skill tag can give you.
//
// This intentionally stays within what the GitHub REST API + a handful of
// requests can do without hitting secondary rate limits -- no deep commit
// walking, just repo-level metadata (pushed_at, language stats endpoint).
const analyzeGithubProfile = async (accessToken) => {
  const gh = client(accessToken);

  const { data: profile } = await gh.get("/user");

  const { data: repos } = await gh.get("/user/repos", {
    params: { per_page: 100, sort: "pushed", affiliation: "owner" },
  });

  const now = Date.now();
  const ninetyDaysMs = 90 * 24 * 60 * 60 * 1000;
  const activeRepos = repos.filter(
    (r) => !r.fork && now - new Date(r.pushed_at).getTime() < ninetyDaysMs
  );

  // Aggregate bytes-of-code per language across (at most) the 15 most
  // recently pushed non-fork repos -- bounded so this stays a handful of
  // API calls, not one per repo in a 200-repo account.
  const reposForLanguages = repos.filter((r) => !r.fork).slice(0, 15);
  const languageBytes = {};
  for (const repo of reposForLanguages) {
    try {
      const { data: langs } = await gh.get(
        `/repos/${repo.owner.login}/${repo.name}/languages`
      );
      for (const [lang, bytes] of Object.entries(langs)) {
        languageBytes[lang] = (languageBytes[lang] || 0) + bytes;
      }
    } catch {
      // A single repo's language endpoint failing (deleted/private/rate
      // limited mid-loop) shouldn't abort the whole sync.
    }
  }

  const topLanguages = Object.entries(languageBytes)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([lang]) => lang);

  const topicCounts = {};
  repos.forEach((r) => {
    (r.topics || []).forEach((t) => {
      topicCounts[t] = (topicCounts[t] || 0) + 1;
    });
  });
  const topics = Object.entries(topicCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([t]) => t);

  // Commit-hour histogram from push events (last ~90 public events GitHub
  // exposes) -- a lightweight "when do they tend to code" signal, bucketed
  // by UTC hour. Not a full commit-log walk, just the public events feed.
  const commitHourHistogram = new Array(24).fill(0);
  try {
    const { data: events } = await gh.get(
      `/users/${profile.login}/events/public`,
      { params: { per_page: 100 } }
    );
    events
      .filter((e) => e.type === "PushEvent")
      .forEach((e) => {
        const hour = new Date(e.created_at).getUTCHours();
        commitHourHistogram[hour] += 1;
      });
  } catch {
    // Events feed can 404 for orgs or be empty for quiet accounts -- fine,
    // histogram just stays all-zero.
  }

  return {
    username: profile.login,
    verified: true,
    publicRepos: profile.public_repos,
    followers: profile.followers,
    topLanguages,
    languageBytes,
    topics,
    commitHourHistogram,
    activeRepoCount: activeRepos.length,
    lastSyncedAt: new Date(),
  };
};

module.exports = { analyzeGithubProfile };
