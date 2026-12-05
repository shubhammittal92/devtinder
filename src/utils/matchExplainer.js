// Computes a 0-100 match score between two users AND a plain-English
// explanation of *why* -- composed entirely from the same signals that drove
// the score (no AI call, no extra API cost; it's a sentence template over
// data we already have). This is what turns "73% match" into something a
// user actually trusts.

const INTENT_PHRASES = {
  hackathon: "you're both looking for a hackathon teammate",
  oss: "you're both open to open-source collaboration",
  mentor: "you're both open to mentoring",
  mentee: "you're both looking for a mentor",
  cofounder: "you're both exploring co-founder matches",
  "pair-programming": "you're both looking for a pair-programming buddy",
  networking: "you're both just here to network",
};

// Human label for a UTC hour bucket, grouped into coarse "coding shifts"
// rather than exact hours -- more readable and more robust to small
// histogram noise than comparing hour-by-hour.
const SHIFT_LABELS = [
  { name: "early morning", hours: [4, 5, 6, 7] },
  { name: "morning", hours: [8, 9, 10, 11] },
  { name: "afternoon", hours: [12, 13, 14, 15] },
  { name: "evening", hours: [16, 17, 18, 19] },
  { name: "night", hours: [20, 21, 22, 23] },
  { name: "late night", hours: [0, 1, 2, 3] },
];

const dominantShift = (histogram) => {
  if (!histogram || histogram.every((c) => c === 0)) return null;
  let best = null;
  let bestCount = -1;
  for (const shift of SHIFT_LABELS) {
    const count = shift.hours.reduce((sum, h) => sum + (histogram[h] || 0), 0);
    if (count > bestCount) {
      bestCount = count;
      best = shift.name;
    }
  }
  return bestCount > 0 ? best : null;
};

// Compare two commit-hour histograms and say whether the two people tend to
// code at the same time of day -- a real, if lightweight, signal for
// whether live pairing/collaboration will actually be convenient.
const commitTimeOverlap = (me, other) => {
  const myShift = dominantShift(me?.commitHourHistogram);
  const otherShift = dominantShift(other?.commitHourHistogram);
  if (!myShift || !otherShift) return null;
  return { aligned: myShift === otherShift, myShift, otherShift };
};

const computeMatch = (me, other) => {
  const mySkills = new Set((me.skills || []).map((s) => s.toLowerCase()));
  const otherSkills = other.skills || [];
  const sharedSkills = otherSkills.filter((s) => mySkills.has(s.toLowerCase()));
  const skillUnion = new Set([
    ...mySkills,
    ...otherSkills.map((s) => s.toLowerCase()),
  ]).size;
  const skillScore = skillUnion ? sharedSkills.length / skillUnion : 0;

  let codeDnaScore = 0;
  let sharedLanguages = [];
  let sharedTopics = [];
  const myGh = me.github;
  const otherGh = other.github;
  if (myGh?.verified && otherGh?.verified) {
    const myLangs = new Set((myGh.topLanguages || []).map((l) => l.toLowerCase()));
    const otherLangs = otherGh.topLanguages || [];
    sharedLanguages = otherLangs.filter((l) => myLangs.has(l.toLowerCase()));

    const myTopics = new Set((myGh.topics || []).map((t) => t.toLowerCase()));
    const otherTopics = otherGh.topics || [];
    sharedTopics = otherTopics.filter((t) => myTopics.has(t.toLowerCase()));

    const langUnion = new Set([
      ...myLangs,
      ...otherLangs.map((l) => l.toLowerCase()),
    ]).size;
    const topicUnion = new Set([
      ...myTopics,
      ...otherTopics.map((t) => t.toLowerCase()),
    ]).size;

    const langOverlap = langUnion ? sharedLanguages.length / langUnion : 0;
    const topicOverlap = topicUnion ? sharedTopics.length / topicUnion : 0;
    codeDnaScore = langOverlap * 0.6 + topicOverlap * 0.4;
  }

  const sameIntent = Boolean(me.intent && me.intent === other.intent);
  const intentBonus = sameIntent ? 0.15 : 0;

  const timing = commitTimeOverlap(myGh, otherGh);

  // Weighted blend: verified Code DNA counts for more than typed skills.
  const score = Math.min(
    1,
    skillScore * 0.35 + codeDnaScore * 0.5 + intentBonus
  );

  return {
    score: Math.round(score * 100),
    sharedSkills,
    sharedLanguages,
    sharedTopics,
    codeDnaMatch: codeDnaScore > 0,
    sameIntent,
    timing,
  };
};

// Compose a one-line, human-readable explanation from the match breakdown.
// Picks up to 3 of the strongest signals so it reads as a sentence, not a
// data dump. Returns null if there's genuinely nothing to say (score is 0
// and no signals fired) rather than forcing a generic line.
const explainMatch = (match, otherFirstName) => {
  const clauses = [];

  if (match.sharedLanguages?.length > 0) {
    const langs = match.sharedLanguages.slice(0, 2).join(" and ");
    clauses.push(`you both ship ${langs}`);
  }
  if (match.sharedTopics?.length > 0) {
    const topics = match.sharedTopics.slice(0, 2).join(" and ");
    clauses.push(`you're both into ${topics} projects`);
  }
  if (match.sharedSkills?.length > 0 && clauses.length < 2) {
    const skills = match.sharedSkills.slice(0, 2).join(" and ");
    clauses.push(`you both know ${skills}`);
  }
  if (match.timing?.aligned) {
    clauses.push(`you both tend to code in the ${match.timing.myShift}`);
  }
  if (match.sameIntent && clauses.length < 3) {
    // Intent phrase is generic by design (no intent key passed in here),
    // callers that want it can read match.sameIntent directly.
  }

  if (clauses.length === 0) return null;

  const picked = clauses.slice(0, 3);
  const sentence =
    picked.length === 1
      ? picked[0]
      : picked.slice(0, -1).join(", ") + ", and " + picked[picked.length - 1];

  const subject = otherFirstName ? `You and ${otherFirstName}: ` : "";
  return subject + sentence.charAt(0).toUpperCase() + sentence.slice(1) + ".";
};

module.exports = { computeMatch, explainMatch, INTENT_PHRASES };
