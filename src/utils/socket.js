const socket = require("socket.io");
const crypto = require("crypto");
const { Chat } = require("../models/chat");
const { Room } = require("../models/room");
const { allowedOrigins } = require("../config/config");

const getSecretRoomId = (userId, targetUserId) => {
  return crypto
    .createHash("sha256")
    .update([userId, targetUserId].sort().join("$"))
    .digest("hex");
};

const initializeSocket = (server) => {
  const io = socket(server, {
    cors: {
      origin: allowedOrigins,
      credentials: true,
    },
    path: "/api/socket.io",
  });

  // In-memory presence tracking. Maps userId -> Set of active socket ids, and
  // userId -> last-seen timestamp (used once the user goes fully offline).
  const onlineUsers = new Map();
  const lastSeen = new Map();

  const isOnline = (userId) => onlineUsers.has(userId);

  io.on("connection", (socket) => {
    // Client announces who it is right after connecting.
    socket.on("register", ({ userId }) => {
      if (!userId) return;
      socket.data.userId = userId;
      if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
      onlineUsers.get(userId).add(socket.id);
      // Tell everyone this user is now online.
      io.emit("presence:update", { userId, online: true });
    });

    // Answer a direct presence query for one user.
    socket.on("presence:get", ({ targetUserId }, callback) => {
      if (typeof callback !== "function") return;
      callback({
        online: isOnline(targetUserId),
        lastSeen: lastSeen.get(targetUserId) || null,
      });
    });

    socket.on("joinChat", ({ firstName, userId, targetUserId }) => {
      const roomId = getSecretRoomId(userId, targetUserId);
      socket.join(roomId);
    });

    // Typing indicators — relayed to the other participant only.
    socket.on("typing", ({ userId, targetUserId, firstName }) => {
      const roomId = getSecretRoomId(userId, targetUserId);
      socket.to(roomId).emit("typing", { userId, firstName });
    });

    socket.on("stopTyping", ({ userId, targetUserId }) => {
      const roomId = getSecretRoomId(userId, targetUserId);
      socket.to(roomId).emit("stopTyping", { userId });
    });

    socket.on(
      "sendMessage",
      async ({ firstName, lastName, userId, targetUserId, text }) => {
        try {
          if (!text || !text.trim()) return;
          const roomId = getSecretRoomId(userId, targetUserId);

          let chat = await Chat.findOne({
            participants: { $all: [userId, targetUserId] },
          });

          if (!chat) {
            chat = new Chat({
              participants: [userId, targetUserId],
              messages: [],
            });
          }

          chat.messages.push({ senderId: userId, text: text.trim() });
          await chat.save();

          const saved = chat.messages[chat.messages.length - 1];

          io.to(roomId).emit("messageReceived", {
            _id: saved._id,
            senderId: userId,
            firstName,
            lastName,
            text: saved.text,
            createdAt: saved.createdAt,
            seen: false,
          });
        } catch (err) {
          console.log(err);
        }
      }
    );

    // Recipient opened/read the chat — mark the other party's messages seen.
    socket.on("markSeen", async ({ userId, targetUserId }) => {
      try {
        const roomId = getSecretRoomId(userId, targetUserId);
        const chat = await Chat.findOne({
          participants: { $all: [userId, targetUserId] },
        });
        if (!chat) return;

        let changed = false;
        chat.messages.forEach((msg) => {
          if (msg.senderId.toString() === targetUserId && !msg.seen) {
            msg.seen = true;
            changed = true;
          }
        });
        if (changed) {
          await chat.save();
          // Notify the room that `userId` has read messages from `targetUserId`.
          io.to(roomId).emit("messagesSeen", { by: userId });
        }
      } catch (err) {
        console.log(err);
      }
    });

    socket.on("disconnect", () => {
      const userId = socket.data.userId;
      if (!userId) return;
      const sockets = onlineUsers.get(userId);
      if (sockets) {
        sockets.delete(socket.id);
        if (sockets.size === 0) {
          onlineUsers.delete(userId);
          const ts = Date.now();
          lastSeen.set(userId, ts);
          io.emit("presence:update", { userId, online: false, lastSeen: ts });
        }
      }
    });

    // --- Topic Rooms: group chat scoped by intent/topic ---
    // Lower-friction than 1:1 chat -- no match required, just membership.
    const roomSocketId = (roomId) => `room:${roomId}`;

    socket.on("room:join", ({ roomId }) => {
      if (!roomId) return;
      socket.join(roomSocketId(roomId));
    });

    socket.on("room:leave", ({ roomId }) => {
      if (!roomId) return;
      socket.leave(roomSocketId(roomId));
    });

    socket.on(
      "room:sendMessage",
      async ({ roomId, userId, firstName, lastName, photoUrl, text }) => {
        try {
          if (!roomId || !text || !text.trim()) return;

          const room = await Room.findById(roomId);
          if (!room) return;

          const isMember = room.members.some((m) => m.toString() === userId);
          if (!isMember) {
            socket.emit("room:error", {
              message: "Join the room before posting.",
            });
            return;
          }

          room.messages.push({ senderId: userId, text: text.trim() });
          await room.save();
          const saved = room.messages[room.messages.length - 1];

          io.to(roomSocketId(roomId)).emit("room:messageReceived", {
            _id: saved._id,
            roomId,
            senderId: userId,
            firstName,
            lastName,
            photoUrl,
            text: saved.text,
            createdAt: saved.createdAt,
          });
        } catch (err) {
          console.log(err);
        }
      }
    );
  });
};

module.exports = initializeSocket;
