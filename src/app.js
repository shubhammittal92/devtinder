require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const http = require("http");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");

const { PORT, allowedOrigins } = require("./config/config");

const app = express();

// Trust the Render/other reverse proxy so secure cookies and rate limiting
// see the real client protocol and IP.
app.set("trust proxy", 1);

// Secure HTTP headers.
app.use(helmet());

// CORS: allow only the configured origins. Requests without an Origin header
// (server-to-server, health checks, curl) are allowed through.
const corsOptions = {
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error("Not allowed by CORS: " + origin));
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};
app.use(cors(corsOptions));

app.use(express.json({ limit: "1mb" }));
app.use(cookieParser());

// Rate limiting. A generous global limiter plus a stricter one on auth routes
// to slow down credential-stuffing / brute-force attempts.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
});
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts, please try again later." },
});
app.use(apiLimiter);
app.use("/login", authLimiter);
app.use("/signup", authLimiter);

// Health check — used by uptime monitors to keep the free dyno warm and to
// surface DB connectivity without requiring auth.
app.get("/health", (req, res) => {
  const connected = mongoose.connection.readyState === 1;
  res.status(200).json({
    status: "ok",
    db: connected ? "connected" : "disconnected",
    uptime: Math.round(process.uptime()),
  });
});

// Routes
const authRouter = require("./routes/auth");
const profileRouter = require("./routes/profile");
const requestRouter = require("./routes/request");
const userRouter = require("./routes/user");
const chatRouter = require("./routes/chat");
const githubRouter = require("./routes/github");
const roomRouter = require("./routes/room");
const initializeSocket = require("./utils/socket");

app.use("/", authRouter);
app.use("/", profileRouter);
app.use("/", requestRouter);
app.use("/", userRouter);
app.use("/", chatRouter);
app.use("/", githubRouter);
app.use("/", roomRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ message: "Route not found" });
});

// Centralized error handler
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({ message: err.message || "Internal Server Error" });
});

// Create HTTP server and attach WebSocket layer.
const server = http.createServer(app);
initializeSocket(server);

// Connect to MongoDB then start listening.
const connectDB = async () => {
  await mongoose.connect(process.env.DB_CONNECTION_SECRET);
};

connectDB()
  .then(() => {
    console.log("Database connected");
    server.listen(PORT, () => {
      console.log(`Server listening on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error("Failed to start server:", err.message);
    process.exit(1);
  });
