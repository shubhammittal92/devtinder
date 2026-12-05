const express = require("express");
const userRouter = express.Router();

const { userAuth } = require("../middlewares/auth");
const ConnectionRequest = require("../models/connectionRequest");
const User = require("../models/user");

const USER_SAFE_DATA =
  "firstName lastName photoUrl age gender about skills headline company role experienceYears education intent";

// Compute a 0-100 match score between two users based on shared skills
// (Jaccard-ish overlap) with a small bonus when intents align. Pure function,
// no AI call -- a lightweight, explainable signal for "why you matched".
const computeMatch = (me, other) => {
  const mySkills = new Set((me.skills || []).map((s) => s.toLowerCase()));
  const otherSkills = other.skills || [];
  const shared = otherSkills.filter((s) => mySkills.has(s.toLowerCase()));

  const unionCount = new Set([
    ...mySkills,
    ...otherSkills.map((s) => s.toLowerCase()),
  ]).size;
  const overlapScore = unionCount ? shared.length / unionCount : 0;

  const intentBonus = me.intent && me.intent === other.intent ? 0.15 : 0;
  const score = Math.min(1, overlapScore + intentBonus);

  return { score: Math.round(score * 100), sharedSkills: shared };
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
      const { score, sharedSkills } = computeMatch(loggedInUser, u);
      return { ...u.toObject(), matchScore: score, sharedSkills };
    });

    res.json({ data });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});
module.exports = userRouter;