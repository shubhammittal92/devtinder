const express = require("express");
const userRouter = express.Router();

const { userAuth } = require("../middlewares/auth");
const ConnectionRequest = require("../models/connectionRequest");
const User = require("../models/user");

const USER_SAFE_DATA =
  "firstName lastName photoUrl age gender about skills headline company role experienceYears education intent github";

// Compute a 0-100 match score between two users. Three signals, each
// capped so no single one dominates:
//  1. Self-reported skill overlap (Jaccard-ish) -- the baseline anyone can fake.
//  2. Code DNA overlap -- GitHub-VERIFIED language + repo-topic overlap,
//     only counted for users who connected GitHub. This is the part that
//     can't be typed in; it's derived from real commits and real repos.
//  3. Intent alignment bonus.
// Matching on verified Code DNA alone (no self-reported overlap) still
// yields a real score -- that's the point: GitHub evidence outweighs a
// typed skill list.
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

  const intentBonus = me.intent && me.intent === other.intent ? 0.15 : 0;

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
  };
};

// Get all the pending connection request for the loggedIn user
userRouter.get("/user/requests/received", userAuth, async (req, res) => {
  try {
    const loggedInUser = req.user;

    const connectionRequests = await ConnectionRequest.find({
      toUserId: loggedInUser._id,
      status: "interested",
    }).populate("fromUserId", USER_SAFE_DATA);
    // }).populate("fromUserId", ["firstName", "lastName"]);

    res.json({
      message: "Data fetched successfully",
      data: connectionRequests,
    });
  } catch (err) {
    req.statusCode(400).send("ERROR: " + err.message);
  }
});

userRouter.get("/user/connections", userAuth, async (req, res) => {
  try {
    const loggedInUser = req.user;

    const connectionRequests = await ConnectionRequest.find({
      $or: [
        { toUserId: loggedInUser._id, status: "accepted" },
        { fromUserId: loggedInUser._id, status: "accepted" },
      ],
    })
      .populate("fromUserId", USER_SAFE_DATA)
      .populate("toUserId", USER_SAFE_DATA);

    console.log(connectionRequests);

    const data = connectionRequests.map((row) => {
      if (row.fromUserId._id.toString() === loggedInUser._id.toString()) {
        return row.toUserId;
      }
      return row.fromUserId;
    });

    res.json({ data });
  } catch (err) {
    res.status(400).send({ message: err.message });
  }
});

userRouter.get("/feed", userAuth, async (req, res) => {
  try {
    const loggedInUser = req.user;

    const page = parseInt(req.query.page) || 1;
    let limit = parseInt(req.query.limit) || 10;
    limit = limit > 50 ? 50 : limit;
    const skip = (page - 1) * limit;
    const { intent } = req.query;

    const connectionRequests = await ConnectionRequest.find({
      $or: [{ fromUserId: loggedInUser._id }, { toUserId: loggedInUser._id }],
    }).select("fromUserId  toUserId");

    const hideUsersFromFeed = new Set();
    connectionRequests.forEach((req) => {
      hideUsersFromFeed.add(req.fromUserId.toString());
      hideUsersFromFeed.add(req.toUserId.toString());
    });

    const query = {
      $and: [
        { _id: { $nin: Array.from(hideUsersFromFeed) } },
        { _id: { $ne: loggedInUser._id } },
      ],
    };
    if (intent) {
      query.$and.push({ intent });
    }

    const users = await User.find(query)
      .select(USER_SAFE_DATA)
      .skip(skip)
      .limit(limit);

    const data = users.map((u) => {
      const { score, sharedSkills, sharedLanguages, sharedTopics, codeDnaMatch } =
        computeMatch(loggedInUser, u);
      return {
        ...u.toObject(),
        matchScore: score,
        sharedSkills,
        sharedLanguages,
        sharedTopics,
        codeDnaMatch,
      };
    });

    res.json({ data });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});
module.exports = userRouter;