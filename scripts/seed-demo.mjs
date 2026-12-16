import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import { findUserByEmail, insertUser } from "../lib/db.ts";

if (process.env.NODE_ENV === "production") {
  throw new Error("The demo account must never be seeded in production.");
}

const email = "demo@muse.studio";
const password = "MuseDemo2026!";
const existing = await findUserByEmail(email);

if (existing) {
  if (!(await bcrypt.compare(password, existing.password_hash))) {
    throw new Error("A different local account already uses the demo email; refusing to print invalid credentials.");
  }
} else {
  insertUser({
    id: randomUUID(),
    email,
    password_hash: await bcrypt.hash(password, 12),
    credits: 10,
    reserved_credits: 0,
    created_at: new Date().toISOString(),
  });
}

console.log(`Local evaluator login\nEmail: ${email}\nPassword: ${password}\nNever use this account in production.`);
