import { randomBytes, scryptSync } from "node:crypto";
import { existsSync, readFileSync, writeFileSync, mkdirSync, chmodSync } from "node:fs";
const path = ".env.local";
const existing = existsSync(path) ? readFileSync(path, "utf8") : "";
if (/^BLISS_OWNER_PASSWORD_HASH=/m.test(existing)) {
  console.log("Owner access is already configured. Existing credentials were kept.");
  process.exit(0);
}
const password = randomBytes(24).toString("base64url");
const salt = randomBytes(16).toString("hex");
const hash = scryptSync(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 }).toString("hex");
mkdirSync(".data", { recursive: true, mode: 0o700 });
writeFileSync(".data/owner-access.txt", `Blissworld owner access\n\nOpen http://127.0.0.1:3000/studio\nPassword: ${password}\n\nKeep this password private. Store it in your password manager.\nThis file and the database are excluded from Git.\n`, { mode: 0o600, flag: "wx" });
writeFileSync(path, `${existing}\nBLISS_OWNER_PASSWORD_HASH=${salt}:${hash}\n`, { mode: 0o600 });
chmodSync(path, 0o600);
console.log("Owner access configured. The password is saved privately in .data/owner-access.txt. Restart the server if needed.");
