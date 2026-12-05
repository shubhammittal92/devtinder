// Seeds a rich demo dataset so every page in the app has content:
//  - 20 developer profiles
//  - incoming connection requests to the "hero" demo account (Requests page)
//  - accepted connections for the hero (Connections page) with chat history
//  - plenty of untouched devs left in the feed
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

const DEMO_PASSWORD = "DemoPass@123";
const HERO = "aarav@demo.devswipe.app";

const img = (g, n) => `https://randomuser.me/api/portraits/${g}/${n}.jpg`;

const demoUsers = [
  { firstName: "Aarav", lastName: "Sharma", emailId: HERO, age: 24, gender: "Male", photoUrl: img("men", 32), about: "Backend engineer who loves clean APIs and caching.", skills: ["Java", "Spring Boot", "PostgreSQL", "AWS"] },
  { firstName: "Isha", lastName: "Verma", emailId: "isha@demo.devswipe.app", age: 23, gender: "Female", photoUrl: img("women", 44), about: "Frontend dev. React, animations and design systems are my thing.", skills: ["React", "TypeScript", "Tailwind", "Framer Motion"] },
  { firstName: "Rohan", lastName: "Mehta", emailId: "rohan@demo.devswipe.app", age: 26, gender: "Male", photoUrl: img("men", 65), about: "Full-stack engineer building SaaS with Node and Next.js.", skills: ["Node.js", "Next.js", "MongoDB", "Docker"] },
  { firstName: "Ananya", lastName: "Iyer", emailId: "ananya@demo.devswipe.app", age: 25, gender: "Female", photoUrl: img("women", 68), about: "ML engineer turning messy data into product features.", skills: ["Python", "PyTorch", "RAG", "FastAPI"] },
  { firstName: "Kabir", lastName: "Singh", emailId: "kabir@demo.devswipe.app", age: 27, gender: "Male", photoUrl: img("men", 11), about: "DevOps + platform engineer. I make deploys boring.", skills: ["Kubernetes", "Terraform", "Go", "AWS"] },
  { firstName: "Meera", lastName: "Nair", emailId: "meera@demo.devswipe.app", age: 22, gender: "Female", photoUrl: img("women", 90), about: "New grad SDE. Strong in DSA, shipping OSS PRs.", skills: ["C++", "Java", "Data Structures", "Git"] },
  { firstName: "Dev", lastName: "Patel", emailId: "dev@demo.devswipe.app", age: 28, gender: "Male", photoUrl: img("men", 85), about: "Mobile engineer. React Native by day, Flutter by night.", skills: ["React Native", "Expo", "TypeScript", "Firebase"] },
  { firstName: "Sara", lastName: "Khan", emailId: "sara@demo.devswipe.app", age: 24, gender: "Female", photoUrl: img("women", 12), about: "Product-minded engineer who cares about DX and docs.", skills: ["JavaScript", "Express", "GraphQL", "Redis"] },
  { firstName: "Vivaan", lastName: "Reddy", emailId: "vivaan@demo.devswipe.app", age: 25, gender: "Male", photoUrl: img("men", 22), about: "Distributed data nerd. Streaming pipelines are fun.", skills: ["Scala", "Kafka", "Spark", "AWS"] },
  { firstName: "Diya", lastName: "Kapoor", emailId: "diya@demo.devswipe.app", age: 23, gender: "Female", photoUrl: img("women", 33), about: "Design-focused frontend engineer. Accessibility first.", skills: ["React", "CSS", "Figma", "a11y"] },
  { firstName: "Arjun", lastName: "Rao", emailId: "arjun@demo.devswipe.app", age: 29, gender: "Male", photoUrl: img("men", 45), about: "Staff engineer. Love mentoring and system design.", skills: ["Go", "gRPC", "Postgres", "Kubernetes"] },
  { firstName: "Nisha", lastName: "Gupta", emailId: "nisha@demo.devswipe.app", age: 26, gender: "Female", photoUrl: img("women", 55), about: "Security engineer. I break things so others can't.", skills: ["Python", "Burp", "AWS", "Threat Modeling"] },
  { firstName: "Karan", lastName: "Malhotra", emailId: "karan@demo.devswipe.app", age: 27, gender: "Male", photoUrl: img("men", 51), about: "Payments backend. Idempotency is my love language.", skills: ["Java", "Kafka", "MySQL", "Spring"] },
  { firstName: "Priya", lastName: "Menon", emailId: "priya@demo.devswipe.app", age: 24, gender: "Female", photoUrl: img("women", 66), about: "Data engineer building reliable ETL at scale.", skills: ["Python", "Airflow", "dbt", "Snowflake"] },
  { firstName: "Aditya", lastName: "Joshi", emailId: "aditya@demo.devswipe.app", age: 30, gender: "Male", photoUrl: img("men", 77), about: "Cloud architect. I draw boxes and arrows for a living.", skills: ["AWS", "Terraform", "Lambda", "DynamoDB"] },
  { firstName: "Riya", lastName: "Shah", emailId: "riya@demo.devswipe.app", age: 22, gender: "Female", photoUrl: img("women", 20), about: "Fresh grad into web dev and competitive programming.", skills: ["C++", "JavaScript", "React", "Node.js"] },
  { firstName: "Siddharth", lastName: "Nanda", emailId: "sid@demo.devswipe.app", age: 28, gender: "Male", photoUrl: img("men", 60), about: "AI app builder. LLMs, agents, and MCP tooling.", skills: ["TypeScript", "LangChain", "MCP", "Node.js"] },
  { firstName: "Tara", lastName: "Bose", emailId: "tara@demo.devswipe.app", age: 25, gender: "Female", photoUrl: img("women", 76), about: "Backend + a bit of everything. Pragmatic shipper.", skills: ["Java", "Spring Boot", "Kafka", "Redis"] },
  { firstName: "Yash", lastName: "Agarwal", emailId: "yash@demo.devswipe.app", age: 26, gender: "Male", photoUrl: img("men", 13), about: "Game dev turned web engineer. Performance obsessed.", skills: ["C++", "WebGL", "React", "Rust"] },
  { firstName: "Zoya", lastName: "Mirza", emailId: "zoya@demo.devswipe.app", age: 23, gender: "Female", photoUrl: img("women", 85), about: "Full-stack dev who loves clean UI and clean code.", skills: ["React", "TypeScript", "Node.js", "MongoDB"] },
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

  const counts = {
    users: await User.countDocuments(),
    requests: await ConnectionRequest.countDocuments(),
    chats: await Chat.countDocuments(),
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
