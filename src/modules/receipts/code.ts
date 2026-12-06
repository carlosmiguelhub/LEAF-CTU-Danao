import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Receipt codes (docs/plans/completion-receipt.md): LEAF-XXXX-XXXX, the first 40 bits of
 * HMAC-SHA256(RECEIPT_SECRET, "period:student:sorted submitted response ids") in Crockford base32.
 * Nothing is stored: the SAO's check recomputes the code from the data as it is now, so a receipt stops
 * matching if a form is voided after it was issued. Only the server knows the secret, so a student can't
 * make a code for forms they didn't submit.
 */

/** Crockford base32: no I, L, O or U, so a code read aloud or typed from a phone can't be mistaken. */
const ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export function receiptCode(
  secret: string,
  periodId: number,
  studentRowId: number,
  responseIds: readonly string[],
): string {
  if (secret.length < 32) throw new Error("RECEIPT_SECRET must be at least 32 characters");
  const message = `${periodId}:${studentRowId}:${[...responseIds].sort().join(",")}`;
  const mac = createHmac("sha256", secret).update(message).digest();
  let bits = 0n;
  for (const byte of mac.subarray(0, 5)) bits = (bits << 8n) | BigInt(byte);
  let raw = "";
  for (let i = 7; i >= 0; i--) raw += ALPHABET[Number((bits >> BigInt(i * 5)) & 31n)];
  return formatCode(raw);
}

/** "7K3MQ9TD" -> "LEAF-7K3M-Q9TD". */
export const formatCode = (raw: string) => `LEAF-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;

/**
 * What the SAO typed, as a code: case, spaces, dashes and the LEAF prefix don't matter, and O, I and L
 * count as 0, 1 and 1. Null if it can't be a code.
 */
export function parseCode(typed: string): string | null {
  let s = typed.toUpperCase().replace(/[\s-]/g, "");
  if (s.startsWith("LEAF")) s = s.slice(4);
  s = s.replace(/O/g, "0").replace(/[IL]/g, "1");
  if (s.length !== 8 || [...s].some((ch) => !ALPHABET.includes(ch))) return null;
  return formatCode(s);
}

/** Constant-time comparison of two formatted codes. */
export function codesMatch(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** The secret from the environment, or null while it is missing or still a placeholder. */
export function readReceiptSecret(env: Record<string, string | undefined> = process.env): string | null {
  const v = env.RECEIPT_SECRET;
  if (!v || /placeholder|change-me/i.test(v) || v.length < 32) return null;
  return v;
}

export const RECEIPT_NOT_CONFIGURED =
  "Receipts aren't available yet: the server's RECEIPT_SECRET is not set. Please tell the SAO.";
