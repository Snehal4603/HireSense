import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { createApp } from "./app.js";
import { User } from "./models.js";
import { email, password } from "./security.js";
async function main() {
  for (const key of ["MONGO_URI", "JWT_SECRET", "AI_URL", "AI_SERVICE_KEY"])
    if (!process.env[key])
      throw new Error("Missing environment variable: " + key);
  if (
    process.env.JWT_SECRET.length < 32 ||
    process.env.AI_SERVICE_KEY.length < 32
  )
    throw new Error(
      "JWT_SECRET and AI_SERVICE_KEY must be at least 32 characters.",
    );
  const serviceUrl = new URL(process.env.AI_URL);
  if (!["http:", "https:"].includes(serviceUrl.protocol))
    throw new Error("AI_URL must be HTTP(S)");
  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 15000,
  });
  console.log("MongoDB connected:", mongoose.connection.name);
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  if (process.env.ADMIN_EMAIL || process.env.ADMIN_PASSWORD) {
    const a = email.parse(process.env.ADMIN_EMAIL);
    const pass = password.parse(process.env.ADMIN_PASSWORD);
    const existing = await User.findOne({ email: a });
    if (!existing) {
      await User.create({
        name: "Platform Admin",
        email: a,
        passwordHash: await bcrypt.hash(pass, 12),
        role: "admin",
        verified: true,
      });
      console.log(
        "Admin account initialized. Remove ADMIN_PASSWORD and ADMIN_EMAIL after first successful deploy.",
      );
    } else if (existing.role !== "admin")
      throw new Error(
        "ADMIN_EMAIL belongs to a non-admin account; choose a different email.",
      );
  }
  const server = createApp().listen(process.env.PORT || 5000, "0.0.0.0", () =>
    console.log("HireSense listening on port", process.env.PORT || 5000),
  );
  const stop = () =>
    server.close(async () => {
      await mongoose.disconnect();
      process.exit(0);
    });
  process.on("SIGTERM", stop);
  process.on("SIGINT", stop);
}
main().catch((e) => {
  console.error(
    "Startup failed:",
    e.name,
    e.code || "",
    e.name === "MongoServerSelectionError"
      ? "Check Atlas URI, database user and Network Access."
      : e.message.replace(/mongodb(?:\+srv)?:\/\/[^\s]+/g, "[redacted URI]"),
  );
  process.exit(1);
});
