const express = require("express");
const requestRouter = express.Router();

const { userAuth } = require("../middlewares/auth");
const ConnectionRequest = require("../models/connectionRequest");
const User = require("../models/user");
const { computeMatch, explainMatch } = require("../utils/matchExplainer");

// const sendEmail = require("../utils/sendEmail");

requestRouter.post(
  "/request/send/:status/:toUserId",
  userAuth,
  async (req, res) => {
    try {
      const fromUserId = req.user._id;
      const toUserId = req.params.toUserId;
      const status = req.params.status;

      const allowedStatus = ["ignored", "interested"];
      if (!allowedStatus.includes(status)) {
        return res
          .status(400)
          .json({ message: "Invalid status type: " + status });
      }

      const toUser = await User.findById(toUserId);
      if (!toUser) {
        return res.status(404).json({ message: "User not found!" });
      }

      const existingConnectionRequest = await ConnectionRequest.findOne({
        $or: [
          { fromUserId, toUserId },
          { fromUserId: toUserId, toUserId: fromUserId },
        ],
      });

      // Mutual-match detection: if the OTHER person already sent an
      // "interested" request to ME, and I'm now interested back, this is a
      // match -- auto-accept both sides instead of making them separately
      // review each other's request (Tinder-style instant match).
      if (existingConnectionRequest) {
        const isReverseInterested =
          existingConnectionRequest.fromUserId.toString() === toUserId &&
          existingConnectionRequest.toUserId.toString() ===
            fromUserId.toString() &&
          existingConnectionRequest.status === "interested";

        if (status === "interested" && isReverseInterested) {
          existingConnectionRequest.status = "accepted";
          await existingConnectionRequest.save();
          const match = computeMatch(req.user, toUser);
          return res.json({
            message: "It's a match! 🎉",
            isMatch: true,
            matchReason: explainMatch(match, toUser.firstName),
            data: existingConnectionRequest,
          });
        }

        return res
          .status(400)
          .send({ message: "Connection Request Already Exists!!" });
      }

      const connectionRequest = new ConnectionRequest({
        fromUserId,
        toUserId,
        status,
      });

      const data = await connectionRequest.save();

      res.json({
        message:
          req.user.firstName + " is " + status + " in " + toUser.firstName,
        isMatch: false,
        data,
      });
    } catch (err) {
      res.status(400).send("ERROR: " + err.message);
    }
  }
);

requestRouter.post(
  "/request/review/:status/:requestId",
  userAuth,
  async (req, res) => {
    try {
      const loggedInUser = req.user;
      const { status, requestId } = req.params;
      // console.log("Logged In User ID:", loggedInUser._id);
      // console.log("Request ID:", requestId);
      // console.log("New Status:", status);


      const allowedStatus = ["accepted", "rejected"];
      if (!allowedStatus.includes(status)) {
        return res.status(400).json({ messaage: "Status not allowed!" });
      }


      const connectionRequest = await ConnectionRequest.findOne({
        _id: requestId,
        // toUserId: loggedInUser._id,
        status: "interested",
      });
      console.log(connectionRequest);
      if (!connectionRequest) {
        return res
          .status(404)
          .json({ message: "Connection request not found" });
      }

      connectionRequest.status = status;

      const data = await connectionRequest.save();

      res.json({ message: "Connection request " + status, data });
    } catch (err) {
      res.status(400).send("ERROR: " + err.message);
    }
  }
);

module.exports = requestRouter;