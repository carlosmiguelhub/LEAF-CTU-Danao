import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";

/**
 * Student passwords: scrypt (Node's built-in), stored as "scrypt$N$r$p$salt$hash" so the cost can rise
 * later without breaking old hashes. N = 2^15 takes ~100 ms and 32 MB.
 */

const N = 2 ** 15;
const R = 8;
const P = 1;
const KEYLEN = 32;
const MAXMEM = 64 * 1024 * 1024;

const scrypt = (pw: string, salt: Buffer, n: number, r: number, p: number) =>
  new Promise<Buffer>((resolve, reject) =>
    scryptCb(pw.normalize("NFKC"), salt, KEYLEN, { N: n, r, p, maxmem: MAXMEM }, (e, key) =>
      e ? reject(e) : resolve(key),
    ),
  );

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(password, salt, N, R, P);
  return ["scrypt", N, R, P, salt.toString("base64url"), key.toString("base64url")].join("$");
}

/** False for a wrong password and for any stored value that isn't one of our hashes. */
export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const parts = (stored ?? "").split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;
  const [n, r, p] = parts.slice(1, 4).map(Number) as [number, number, number];
  if (![n, r, p].every((x) => Number.isInteger(x) && x > 0) || n > 2 ** 20 || r > 32 || p > 4) return false;
  const expected = Buffer.from(parts[5]!, "base64url");
  if (expected.length !== KEYLEN) return false;
  const key = await scrypt(password, Buffer.from(parts[4]!, "base64url"), n, r, p);
  return timingSafeEqual(key, expected);
}

/** Spends the same time as a real check, so a missing account can't be told apart by timing. */
let dummy: Promise<string> | null = null;
export async function burnPasswordCheck(password: string): Promise<false> {
  dummy ??= hashPassword("leaf-dummy-password");
  await verifyPassword(password, await dummy);
  return false;
}
