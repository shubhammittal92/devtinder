// Seeds the database with demo developer profiles so the swipe feed has
// content for a live demo. Safe to re-run: it upserts by email.
//
// Usage:
//   DB_CONNECTION_SECRET="<your mongodb uri>" node scripts/seed.js
//
// All demo accounts share the password:  DemoPass@123
require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const User = require("../src/models/user");

const DEMO_PASSWORD = "DemoPass@123";

const demoUsers = [
  {
    firstName: "Aarav",
    lastName: "Sharma",
    emailId: "aarav@demo.devswipe.app",
    age: 24,
    gender: "Male",
    photoUrl: "https://randomuser.me/api/portraits/men/32.jpg",
    about: "Backend engineer who loves clean APIs and distributed caching.",
    skills: ["Java", "Spring Boot", "PostgreSQL", "AWS"],
  },
  {
    firstName: "Isha",
    lastName: "Verma",
    emailId: "isha@demo.devswipe.app",
    age: 23,
    gender: "Female",
    photoUrl: "https://randomuser.me/api/portraits/women/44.jpg",
    about: "Frontend dev. React, animations, and design systems are my thing.",
    skills: ["React", "TypeScript", "Tailwind", "Framer Motion"],
  },
  {
    firstName: "Rohan",
    lastName: "Mehta",
    emailId: "rohan@demo.devswipe.app",
    age: 26,
    gender: "Male",
    photoUrl: "https://randomuser.me/api/portraits/men/65.jpg",
    about: "Full-stack engineer building SaaS products with Node and Next.js.",
    skills: ["Node.js", "Next.js", "MongoDB", "Docker"],
  },
  {
    firstName: "Ananya",
    lastName: "Iyer",
    emailId: "ananya@demo.devswipe.app",
    age: 25,
    gender: "Female",
    photoUrl: "https://randomuser.me/api/portraits/women/68.jpg",
    about: "ML engineer turning messy data into useful product features.",
    skills: ["Python", "PyTorch", "RAG", "FastAPI"],
  },
  {
    firstName: "Kabir",
    lastName: "Singh",
    emailId: "kabir@demo.devswipe.app",
    age: 27,
    gender: "Male",
    photoUrl: "https://randomuser.me/api/portraits/men/11.jpg",
    about: "DevOps + platform engineer. I make deploys boring (in a good way).",
    skills: ["Kubernetes", "Terraform", "Go", "AWS"],
  },
  {
    firstName: "Meera",
    lastName: "Nair",
    emailId: "meera@demo.devswipe.app",
    age: 22,
    gender: "Female",
    photoUrl: "https://randomuser.me/api/portraits/women/90.jpg",
    about: "New grad SDE. Strong in DSA, shipping my first open-source PRs.",
    skills: ["C++", "Java", "Data Structures", "Git"],
  },
  {
    firstName: "Dev",
    lastName: "Patel",
    emailId: "dev@demo.devswipe.app",
    age: 28,
    gender: "Male",
    photoUrl: "https://randomuser.me/api/portraits/men/85.jpg",
    about: "Mobile engineer. React Native by day, Flutter experiments by night.",
    skills: ["React Native", "Expo", "TypeScript", "Firebase"],
  },
  {
    firstName: "Sara",
    lastName: "Khan",
    emailId: "sara@demo.devswipe.app",
    age: 24,
    gender: "Female",
    photoUrl: "https://randomuser.me/api/portraits/women/12.jpg",
    about: "Product-minded engineer who cares about DX and good docs.",
    skills: ["JavaScript", "Express", "GraphQL", "Redis"],
  },
];

const run = async () => {
  const uri = process.env.DB_CONNECTION_SECRET;
  if (!uri) {
    console.error("DB_CONNECTION_SECRET is not set. Aborting.");
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log("Connected. Seeding %d demo users...", demoUsers.length);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  for (const u of demoUsers) {
    await User.updateOne(
      { emailId: u.emailId },
      { $set: { ...u, password: passwordHash } },
      { upsert: true }
    );
    console.log("  upserted %s <%s>", u.firstName, u.emailId);
  }

  const total = await User.countDocuments();
  console.log("Done. Users in DB: %d", total);
  console.log("All demo accounts use password: %s", DEMO_PASSWORD);
  await mongoose.disconnect();
  process.exit(0);
};

run().catch((err) => {
  console.error("Seed failed:", err.message);
  process.exit(1);
});
