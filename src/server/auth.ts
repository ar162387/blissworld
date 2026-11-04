import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { database } from "./database";
export const COOKIE = "blissworld_owner";
export const SESSION_SECONDS = 8 * 60 * 60;
const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");
export function configured() {
  return /^[a-f0-9]{32}:[a-f0-9]{128}$/.test(
    process.env.BLISS_OWNER_PASSWORD_HASH || "",
  );
}
export async function checkPassword(password: string) {
  if (!configured()) return false;
  const [salt, encoded] = process.env.BLISS_OWNER_PASSWORD_HASH!.split(":");
  const actual = await new Promise<Buffer>((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );
  return timingSafeEqual(Buffer.from(encoded, "hex"), actual);
}
export async function authenticated() {
  if (!configured()) return false;
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return false;
  const row = database()
    .prepare("SELECT expires, credential FROM sessions WHERE token_hash=?")
    .get(digest(token)) as { expires: number; credential: string } | undefined;
  return (
    !!row &&
    row.expires > Date.now() &&
    row.credential === digest(process.env.BLISS_OWNER_PASSWORD_HASH!)
  );
}
export function beginSession() {
  const token = randomBytes(32).toString("hex");
  const db = database();
  db.prepare("DELETE FROM sessions WHERE expires <= ?").run(Date.now());
  db.prepare("INSERT INTO sessions VALUES (?, ?, ?)").run(
    digest(token),
    Date.now() + SESSION_SECONDS * 1000,
    digest(process.env.BLISS_OWNER_PASSWORD_HASH!),
  );
  return token;
}
export async function endSession() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (token)
    database()
      .prepare("DELETE FROM sessions WHERE token_hash=?")
      .run(digest(token));
}
export function allowLoginAttempt() {
  const db = database();
  const now = Date.now();
  db.prepare(
    "INSERT INTO login_attempts VALUES (1, 1, ?) ON CONFLICT(id) DO UPDATE SET count=CASE WHEN expires <= ? THEN 1 ELSE count+1 END, expires=CASE WHEN expires <= ? THEN excluded.expires ELSE expires END",
  ).run(now + 15 * 60 * 1000, now, now);
  return (
    (
      db.prepare("SELECT count FROM login_attempts WHERE id=1").get() as {
        count: number;
      }
    ).count <= 10
  );
}
export function clearLoginAttempts() {
  database().exec("DELETE FROM login_attempts");
}
