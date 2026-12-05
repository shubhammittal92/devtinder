# DevTinder API 🛠️ — backend for DevSwipe

The REST + WebSocket backend powering [DevSwipe](https://github.com/shubhammittal92/devswipe),
a "Tinder for developers" app. Handles auth, profiles, the connection-request
graph, and real-time chat.

🔗 **Live API:** https://devtinder-4-xzbi.onrender.com
(Health check: [`/health`](https://devtinder-4-xzbi.onrender.com/health))

> Frontend repo: https://github.com/shubhammittal92/devswipe

---

## Screenshots

Screens from the [DevSwipe](https://github.com/shubhammittal92/devswipe) frontend this API powers:

| | |
|:--:|:--:|
| **Swipe feed** | **Real-time chat** |
| ![Swipe feed](screenshots/feed.png) | ![Real-time chat](screenshots/chat.png) |
| **Connection requests** | **Connections** |
| ![Connection requests](screenshots/requests.png) | ![Connections](screenshots/connections.png) |

## Features

- **JWT auth** (signup / login / logout) with secure http-only cookies and
  bcrypt password hashing.
- **Profiles** — view and edit, with field-level validation.
- **Connection requests** — send interested/ignored, review accepted/rejected,
  with guards against self-requests and duplicates.
- **Feed** — paginated discovery that hides users you've already interacted with.
- **Real-time chat** over Socket.IO: rooms, typing indicators, online/last-seen
  presence, read receipts, and persisted message history.
- **Hardened**: `helmet`, rate limiting (stricter on auth routes), CORS allowlist,
  centralized error handling, and env-based secrets (refuses to boot in
  production without a real `JWT_SECRET`).

## Tech stack

Node.js · Express · MongoDB (Mongoose) · Socket.IO · JSON Web Tokens · bcrypt

## API overview

| Method | Route | Description |
|-------|-------|-------------|
| POST | `/signup` | Create account |
| POST | `/login` | Log in |
| POST | `/logout` | Log out |
| GET | `/profile/view` | Current user |
| PATCH | `/profile/edit` | Update profile |
| POST | `/request/send/:status/:toUserId` | Send interested/ignored |
| POST | `/request/review/:status/:requestId` | Accept/reject |
| GET | `/user/requests/received` | Incoming requests |
| GET | `/user/connections` | Accepted connections |
| GET | `/feed` | Discovery feed (paginated) |
| GET | `/chat/:targetUserId` | Chat history |
| GET | `/health` | Liveness + DB status |

Socket.IO events: `register`, `joinChat`, `typing`/`stopTyping`, `sendMessage`,
`messageReceived`, `markSeen`/`messagesSeen`, `presence:update`.

## Environment

Copy `.env.example` to `.env` and fill in:

```
DB_CONNECTION_SECRET=   # MongoDB connection string
JWT_SECRET=             # long random string (required in production)
CORS_ORIGINS=           # comma-separated allowed frontend origins
PORT=3000
```

## Run locally

```bash
npm install
npm run server      # dev (nodemon)   — or: npm start
npm run seed        # optional: load 20 demo developers + a demo connection graph
```

---

Built by [Shubham Mittal](https://github.com/shubhammittal92).
