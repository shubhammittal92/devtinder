// Seeds a rich demo dataset so every page in the app has content:
//  - 20 developer profiles with LinkedIn-style professional fields + an intent
//  - incoming connection requests to the "hero" demo account (Requests page)
//  - accepted connections for the hero (Connections page) with chat history
//  - plenty of untouched devs left in the feed, with overlapping skills/intents
//    so match scores on the feed are non-trivial
//
// Hero account (log in with this for the full demo):
//   aarav@demo.devswipe.app  /  DemoPass@123
//
// Usage:
//   DB_CONNECTION_SECRET="<uri>" node scripts/seed.js
require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const User = require("../src/models/user");
const ConnectionRequest = require("../src/models/connectionRequest");
const { Chat } = require("../src/models/chat");
const { Room } = require("../src/models/room");

const DEMO_PASSWORD = "DemoPass@123";
const HERO = "aarav@demo.devswipe.app";

const img = (g, n) => `https://randomuser.me/api/portraits/${g}/${n}.jpg`;

const demoUsers = [
  { firstName: "Aarav", lastName: "Sharma", emailId: HERO, age: 24, gender: "Male", photoUrl: img("men", 32), about: "Backend engineer who loves clean APIs and caching.", skills: ["Java", "Spring Boot", "PostgreSQL", "AWS"], headline: "Backend Engineer @ Fintech Startup", company: "PayStack Labs", role: "Backend Engineer", experienceYears: 2, education: "BTech CS, IIT Hyderabad", intent: "oss" },
  { firstName: "Isha", lastName: "Verma", emailId: "isha@demo.devswipe.app", age: 23, gender: "Female", photoUrl: img("women", 44), about: "Frontend dev. React, animations and design systems are my thing.", skills: ["React", "TypeScript", "Tailwind", "Framer Motion"], headline: "Frontend Engineer @ DesignOps Co", company: "DesignOps Co", role: "Frontend Engineer", experienceYears: 2, education: "BTech CS, BITS Pilani", intent: "oss" },
  { firstName: "Rohan", lastName: "Mehta", emailId: "rohan@demo.devswipe.app", age: 26, gender: "Male", photoUrl: img("men", 65), about: "Full-stack engineer building SaaS with Node and Next.js.", skills: ["Node.js", "Next.js", "MongoDB", "Docker", "AWS"], headline: "Full-Stack Engineer @ Early-stage SaaS", company: "Loopwork", role: "Full-Stack Engineer", experienceYears: 3, education: "BTech CS, VIT Vellore", intent: "cofounder" },
  { firstName: "Ananya", lastName: "Iyer", emailId: "ananya@demo.devswipe.app", age: 25, gender: "Female", photoUrl: img("women", 68), about: "ML engineer turning messy data into product features.", skills: ["Python", "PyTorch", "RAG", "FastAPI"], headline: "ML Engineer @ Applied AI Lab", company: "Cortex AI", role: "ML Engineer", experienceYears: 3, education: "MTech AI, IIIT Hyderabad", intent: "hackathon" },
  { firstName: "Kabir", lastName: "Singh", emailId: "kabir@demo.devswipe.app", age: 27, gender: "Male", photoUrl: img("men", 11), about: "DevOps + platform engineer. I make deploys boring.", skills: ["Kubernetes", "Terraform", "Go", "AWS"], headline: "Platform Engineer @ CloudScale", company: "CloudScale", role: "Platform Engineer", experienceYears: 4, education: "BTech CS, NIT Trichy", intent: "mentor" },
  { firstName: "Meera", lastName: "Nair", emailId: "meera@demo.devswipe.app", age: 22, gender: "Female", photoUrl: img("women", 90), about: "New grad SDE. Strong in DSA, shipping OSS PRs.", skills: ["C++", "Java", "Data Structures", "Git"], headline: "SDE-1 @ Amazon", company: "Amazon", role: "SDE-1", experienceYears: 0, education: "BTech CS, JIIT Noida", intent: "mentee" },
  { firstName: "Dev", lastName: "Patel", emailId: "dev@demo.devswipe.app", age: 28, gender: "Male", photoUrl: img("men", 85), about: "Mobile engineer. React Native by day, Flutter by night.", skills: ["React Native", "Expo", "TypeScript", "Firebase"], headline: "Mobile Engineer @ ConsumerTech", company: "Orbit Apps", role: "Mobile Engineer", experienceYears: 4, education: "BTech CS, Manipal", intent: "hackathon" },
  { firstName: "Sara", lastName: "Khan", emailId: "sara@demo.devswipe.app", age: 24, gender: "Female", photoUrl: img("women", 12), about: "Product-minded engineer who cares about DX and docs.", skills: ["JavaScript", "Express", "GraphQL", "Redis"], headline: "Backend Engineer @ DevTools Startup", company: "Hookline", role: "Backend Engineer", experienceYears: 2, education: "BTech IT, Pune University", intent: "pair-programming" },
  { firstName: "Vivaan", lastName: "Reddy", emailId: "vivaan@demo.devswipe.app", age: 25, gender: "Male", photoUrl: img("men", 22), about: "Distributed data nerd. Streaming pipelines are fun.", skills: ["Scala", "Kafka", "Spark", "AWS"], headline: "Data Engineer @ Streaming Platform", company: "Flowstate", role: "Data Engineer", experienceYears: 3, education: "BTech CS, IIIT Bangalore", intent: "networking" },
  { firstName: "Diya", lastName: "Kapoor", emailId: "diya@demo.devswipe.app", age: 23, gender: "Female", photoUrl: img("women", 33), about: "Design-focused frontend engineer. Accessibility first.", skills: ["React", "CSS", "Figma", "a11y"], headline: "Frontend Engineer @ Design Systems team", company: "Formcraft", role: "Frontend Engineer", experienceYears: 1, education: "BTech CS, Thapar Institute", intent: "oss" },
  { firstName: "Arjun", lastName: "Rao", emailId: "arjun@demo.devswipe.app", age: 29, gender: "Male", photoUrl: img("men", 45), about: "Staff engineer. Love mentoring and system design.", skills: ["Go", "gRPC", "Postgres", "Kubernetes"], headline: "Staff Engineer @ Infra team", company: "Baseline Systems", role: "Staff Engineer", experienceYears: 7, education: "BTech CS, IIT Delhi", intent: "mentor" },
  { firstName: "Nisha", lastName: "Gupta", emailId: "nisha@demo.devswipe.app", age: 26, gender: "Female", photoUrl: img("women", 55), about: "Security engineer. I break things so others can't.", skills: ["Python", "Burp", "AWS", "Threat Modeling"], headline: "Security Engineer @ AppSec team", company: "Warden Security", role: "Security Engineer", experienceYears: 4, education: "BTech CS, DTU Delhi", intent: "networking" },
  { firstName: "Karan", lastName: "Malhotra", emailId: "karan@demo.devswipe.app", age: 27, gender: "Male", photoUrl: img("men", 51), about: "Payments backend. Idempotency is my love language.", skills: ["Java", "Kafka", "MySQL", "Spring"], headline: "Backend Engineer @ Payments team", company: "Finwire", role: "Backend Engineer", experienceYears: 4, education: "BTech CS, NSIT Delhi", intent: "oss" },
  { firstName: "Priya", lastName: "Menon", emailId: "priya@demo.devswipe.app", age: 24, gender: "Female", photoUrl: img("women", 66), about: "Data engineer building reliable ETL at scale.", skills: ["Python", "Airflow", "dbt", "Snowflake"], headline: "Data Engineer @ Analytics Platform", company: "Metricly", role: "Data Engineer", experienceYears: 2, education: "BTech CS, Amrita Vishwa", intent: "hackathon" },
  { firstName: "Aditya", lastName: "Joshi", emailId: "aditya@demo.devswipe.app", age: 30, gender: "Male", photoUrl: img("men", 77), about: "Cloud architect. I draw boxes and arrows for a living.", skills: ["AWS", "Terraform", "Lambda", "DynamoDB"], headline: "Cloud Architect @ Enterprise Cloud team", company: "Nimbus Systems", role: "Cloud Architect", experienceYears: 8, education: "BTech CS, BITS Goa", intent: "mentor" },
  { firstName: "Riya", lastName: "Shah", emailId: "riya@demo.devswipe.app", age: 22, gender: "Female", photoUrl: img("women", 20), about: "Fresh grad into web dev and competitive programming.", skills: ["C++", "JavaScript", "React", "Node.js"], headline: "SDE-1 @ Product Startup", company: "Nestlings", role: "SDE-1", experienceYears: 0, education: "BTech CS, IIIT Lucknow", intent: "mentee" },
  { firstName: "Siddharth", lastName: "Nanda", emailId: "sid@demo.devswipe.app", age: 28, gender: "Male", photoUrl: img("men", 60), about: "AI app builder. LLMs, agents, and MCP tooling.", skills: ["TypeScript", "LangChain", "MCP", "Node.js"], headline: "AI Engineer @ Agent Tooling team", company: "Mindforge", role: "AI Engineer", experienceYears: 3, education: "BTech CS, IIT Bombay", intent: "hackathon" },
  { firstName: "Tara", lastName: "Bose", emailId: "tara@demo.devswipe.app", age: 25, gender: "Female", photoUrl: img("women", 76), about: "Backend + a bit of everything. Pragmatic shipper.", skills: ["Java", "Spring Boot", "Kafka", "Redis"], headline: "Backend Engineer @ Platform team", company: "Gridline", role: "Backend Engineer", experienceYears: 3, education: "BTech CS, Jadavpur University", intent: "oss" },
  { firstName: "Yash", lastName: "Agarwal", emailId: "yash@demo.devswipe.app", age: 26, gender: "Male", photoUrl: img("men", 13), about: "Game dev turned web engineer. Performance obsessed.", skills: ["C++", "WebGL", "React", "Rust"], headline: "Frontend Engineer @ Graphics-heavy web app", company: "Voxel Labs", role: "Frontend Engineer", experienceYears: 4, education: "BTech CS, PES University", intent: "pair-programming" },
  { firstName: "Zoya", lastName: "Mirza", emailId: "zoya@demo.devswipe.app", age: 23, gender: "Female", photoUrl: img("women", 85), about: "Full-stack dev who loves clean UI and clean code.", skills: ["React", "TypeScript", "Node.js", "MongoDB"], headline: "Full-Stack Engineer @ Early-stage startup", company: "Tiller", role: "Full-Stack Engineer", experienceYears: 1, education: "BTech CS, SRM Chennai", intent: "cofounder" },
];

const run = async () => {
  const uri = process.env.DB_CONNECTION_SECRET;
  if (!uri) {
    console.error("DB_CONNECTION_SECRET is not set. Aborting.");
    process.exit(1);
  }
  await mongoose.connect(uri);
  console.log("Connected. Rebuilding demo dataset...");

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  // Upsert all users.
  for (const u of demoUsers) {
    await User.updateOne(
      { emailId: u.emailId },
      { $set: { ...u, password: passwordHash } },
      { upsert: true }
    );
  }
  const users = await User.find({ emailId: /@demo\.devswipe\.app$/ });
  const byEmail = Object.fromEntries(users.map((u) => [u.emailId, u]));
  const id = (email) => byEmail[email]._id;
  console.log("  %d demo users upserted", users.length);

  // Reset the demo relationship graph (demo DB only).
  await ConnectionRequest.deleteMany({});
  await Chat.deleteMany({});

  const hero = id(HERO);

  // Incoming "interested" requests TO the hero -> populates Requests page.
  const incoming = ["kabir", "ananya", "dev", "sara"].map(
    (p) => `${p}@demo.devswipe.app`
  );
  for (const email of incoming) {
    await ConnectionRequest.create({
      fromUserId: id(email),
      toUserId: hero,
      status: "interested",
    });
  }
  console.log("  %d incoming requests to hero", incoming.length);

  // Accepted connections for the hero -> populates Connections page + chat.
  const connected = ["isha", "rohan", "meera"].map(
    (p) => `${p}@demo.devswipe.app`
  );
  for (const email of connected) {
    await ConnectionRequest.create({
      fromUserId: hero,
      toUserId: id(email),
      status: "accepted",
    });
  }
  console.log("  %d accepted connections for hero", connected.length);

  // One pending OUTGOING request from the hero, to a user who has NOT yet
  // responded -- swiping "interested" on this same person again from another
  // account would trigger the mutual-match path. (karan is left free in the
  // feed for live match-flow testing.)
  await ConnectionRequest.create({
    fromUserId: hero,
    toUserId: id("tara@demo.devswipe.app"),
    status: "interested",
  });
  console.log("  1 outgoing pending request from hero (to Tara)");

  // Seed chat history with two connections.
  const mkChat = async (email, msgs) => {
    const other = id(email);
    await Chat.create({
      participants: [hero, other],
      messages: msgs.map((m) => ({
        senderId: m.me ? hero : other,
        text: m.text,
        seen: true,
      })),
    });
  };
  await mkChat("isha@demo.devswipe.app", [
    { me: false, text: "Hey Aarav! Loved your backend work 👋" },
    { me: true, text: "Thanks Isha! Your frontend portfolio is 🔥" },
    { me: false, text: "We should pair on a side project sometime." },
    { me: true, text: "Definitely. Free this weekend?" },
  ]);
  await mkChat("rohan@demo.devswipe.app", [
    { me: true, text: "Rohan, are you still on that Next.js SaaS?" },
    { me: false, text: "Yeah! Could use a backend brain actually." },
  ]);
  console.log("  seeded 2 chat threads");

  // --- Topic Rooms: group chat, no match required ---
  await Room.deleteMany({});
  const roomDefs = [
    {
      name: "Hackathon teammates — Dec 2026",
      description: "Looking for teammates for upcoming hackathons.",
      topic: "hackathon",
      emoji: "⚡",
      members: ["aarav", "ananya", "dev", "priya", "sid"],
      seedMessages: [
        ["dev", "Anyone building for the HackIndia finals this month?"],
        ["ananya", "I'm in! Have an ML idea, need a frontend + backend pair."],
        ["aarav", "I can do backend. What's the stack looking like?"],
      ],
    },
    {
      name: "Open-source collaborators",
      description: "Find a PR buddy, review each other's contributions.",
      topic: "oss",
      emoji: "🛠️",
      members: ["aarav", "isha", "diya", "karan", "tara"],
      seedMessages: [
        ["isha", "Just opened a PR on a React a11y issue, would love a review 👀"],
        ["karan", "Send it over, I'll take a look today."],
      ],
    },
    {
      name: "Mentors & mentees",
      description: "For people offering or looking for mentorship.",
      topic: "mentor",
      emoji: "🎓",
      members: ["kabir", "arjun", "aditya", "meera", "riya"],
      seedMessages: [
        ["arjun", "Happy to do a system-design mock interview for anyone prepping."],
        ["meera", "I'd love that! DMing you."],
      ],
    },
    {
      name: "Co-founder search",
      description: "Pre-idea or early-stage, looking for a technical co-founder.",
      topic: "cofounder",
      emoji: "🚀",
      members: ["rohan", "zoya"],
      seedMessages: [
        ["rohan", "Working on a dev-tools idea, looking for a frontend-strong co-founder."],
      ],
    },
    {
      name: "General — say hi 👋",
      description: "No agenda, just a place to meet other devs.",
      topic: "general",
      emoji: "💬",
      members: ["aarav", "isha", "rohan", "meera", "yash"],
      seedMessages: [["yash", "New here — excited to find people to build with!"]],
    },
  ];

  for (const def of roomDefs) {
    const memberIds = def.members.map((p) => id(`${p}@demo.devswipe.app`));
    const room = await Room.create({
      name: def.name,
      description: def.description,
      topic: def.topic,
      emoji: def.emoji,
      members: memberIds,
      messages: def.seedMessages.map(([person, text]) => ({
        senderId: id(`${person}@demo.devswipe.app`),
        text,
      })),
    });
    console.log(`  room "${room.name}" (${room.members.length} members)`);
  }

  const counts = {
    users: await User.countDocuments(),
    requests: await ConnectionRequest.countDocuments(),
    chats: await Chat.countDocuments(),
    rooms: await Room.countDocuments(),
  };
  console.log("Done:", JSON.stringify(counts));
  console.log("Hero login: %s / %s", HERO, DEMO_PASSWORD);
  await mongoose.disconnect();
  process.exit(0);
};

run().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
