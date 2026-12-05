/** HMAC and constant-time compare with Web Crypto only, so cookie checks run in the proxy and in server code. */

const enc = new TextEncoder();

export async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data)));
  return Buffer.from(sig).toString("base64url");
}

/** Constant-time string comparison. */
export function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Placeholder values from .env.example count as "not configured". */
export const isPlaceholder = (v: string | undefined) => !v || /placeholder|your-project-ref|change-me/i.test(v);
