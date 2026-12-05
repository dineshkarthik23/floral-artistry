
import { loadEnvConfig } from "@next/env";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { createInterface } from "readline/promises";
import { stdin, stdout } from "process";

loadEnvConfig(process.cwd());

async function createAdmin() {
  const rl = createInterface({ input: stdin, output: stdout });

  try {
    const name = await rl.question("Admin name: ");
    const email = (await rl.question("Admin email: "))
      .trim()
      .toLowerCase();
    const password = await rl.question("Admin password: ");

    if (!name.trim() || !email || password.length < 12) {
      throw new Error(
        "Name and email are required. Password must be at least 12 characters."
      );
    }

    const { connectDB } = await import("../backend/config/db");
    const User = (await import("../backend/models/User")).default;

    await connectDB();

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      throw new Error("A user with this email already exists.");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const admin = await User.create({
      name: name.trim(),
      email,
      passwordHash,
      role: "admin",
      isActive: true,
    });

    console.log("\nAdmin account created successfully.");
    console.log("Email:", admin.email);
    console.log("Role:", admin.role);
    console.log("Active:", admin.isActive);
    console.log("Database:", mongoose.connection.name);
  } catch (error) {
    console.error("Admin creation failed:", error);
    process.exitCode = 1;
  } finally {
    rl.close();
    await mongoose.disconnect();
  }
}

createAdmin();
