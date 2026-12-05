import { randomInt } from "node:crypto";

// No 0/O, 1/l/I: a temporary password is read out or written on paper. Same rules as scripts/_admin-lib.mjs.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";

/** e.g. "h7Kq-2mXp-Rt9w-Ab3e": 16 random characters (~90 bits), over the 12-character minimum. */
export function tempPassword(): string {
  const chars = Array.from({ length: 16 }, () => ALPHABET[randomInt(ALPHABET.length)]);
  return [0, 4, 8, 12].map((i) => chars.slice(i, i + 4).join("")).join("-");
}
