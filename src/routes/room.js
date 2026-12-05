const express = require("express");
const roomRouter = express.Router();

const { userAuth } = require("../middlewares/auth");
const { Room } = require("../models/room");

const ROOM_LIST_PROJECTION = "name description topic emoji members createdAt";

// List all rooms, with a lightweight member count and whether the current
// user has already joined -- enough for a room-picker UI without pulling
// every message.
roomRouter.get("/rooms", userAuth, async (req, res) => {
  try {
    const rooms = await Room.find({}).select(ROOM_LIST_PROJECTION).lean();
    const myId = req.user._id.toString();
    const data = rooms.map((r) => ({
      _id: r._id,
      name: r.name,
      description: r.description,
      topic: r.topic,
      emoji: r.emoji,
      memberCount: r.members.length,
      joined: r.members.some((m) => m.toString() === myId),
      createdAt: r.createdAt,
    }));
    res.json({ data });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

roomRouter.post("/rooms/:roomId/join", userAuth, async (req, res) => {
  try {
    const room = await Room.findById(req.params.roomId);
    if (!room) return res.status(404).json({ message: "Room not found" });

    if (!room.members.some((m) => m.equals(req.user._id))) {
      room.members.push(req.user._id);
      await room.save();
    }
    res.json({ message: "Joined " + room.name, memberCount: room.members.length });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

roomRouter.post("/rooms/:roomId/leave", userAuth, async (req, res) => {
  try {
    const room = await Room.findById(req.params.roomId);
    if (!room) return res.status(404).json({ message: "Room not found" });

    room.members = room.members.filter((m) => !m.equals(req.user._id));
    await room.save();
    res.json({ message: "Left " + room.name });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

// Message history for a room. Anyone can read (lowers the barrier to
// deciding whether to join), but posting (over the socket) requires being
// a member -- enforced in utils/socket.js.
roomRouter.get("/rooms/:roomId/messages", userAuth, async (req, res) => {
  try {
    const room = await Room.findById(req.params.roomId).populate({
      path: "messages.senderId",
      select: "firstName lastName photoUrl",
    });
    if (!room) return res.status(404).json({ message: "Room not found" });

    res.json({
      roomId: room._id,
      name: room.name,
      topic: room.topic,
      messages: room.messages,
    });
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
});

module.exports = roomRouter;
