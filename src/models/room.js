const mongoose = require("mongoose");

// A group chat space scoped by topic/intent -- e.g. "Hackathon teammates",
// "Open-source collaborators". Unlike 1:1 chat (which requires a mutual
// match first), anyone can join a room and post without matching anyone --
// this is the low-friction "just post in the channel" layer, borrowed from
// how Discord/Slack communities work, layered on top of the match-based
// 1:1 chat that already exists.
const roomMessageSchema = new mongoose.Schema(
  {
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    text: {
      type: String,
      required: true,
      maxLength: 2000,
    },
  },
  { timestamps: true }
);

const roomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      maxLength: 80,
    },
    description: {
      type: String,
      maxLength: 240,
      default: "",
    },
    // Loosely tied to the same intent vocabulary used for 1:1 matching, so
    // "Looking for: hackathon" on your profile can surface the matching room.
    topic: {
      type: String,
      enum: {
        values: [
          "hackathon",
          "oss",
          "mentor",
          "mentee",
          "cofounder",
          "pair-programming",
          "networking",
          "general",
        ],
        message: `{VALUE} is not a valid room topic`,
      },
      required: true,
    },
    emoji: {
      type: String,
      default: "💬",
    },
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    messages: [roomMessageSchema],
  },
  { timestamps: true }
);

roomSchema.index({ topic: 1 });

const Room = mongoose.model("Room", roomSchema);

module.exports = { Room };
