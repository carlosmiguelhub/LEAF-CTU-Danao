import { describe, expect, it, vi } from "vitest";
import { readTurnstile, verifyTurnstile } from "./turnstile";

describe("turnstile", () => {
  it("is off while the keys are placeholders", () => {
    expect(readTurnstile({ TURNSTILE_SITE_KEY: "placeholder", TURNSTILE_SECRET_KEY: "placeholder" })).toBeNull();
    expect(readTurnstile({ TURNSTILE_SITE_KEY: "0x4AAA", TURNSTILE_SECRET_KEY: "0x4BBB" })).toEqual({
      siteKey: "0x4AAA",
      secret: "0x4BBB",
    });
  });

  it("passes only on Cloudflare's success", async () => {
    const ok = vi.fn(async () => Response.json({ success: true }));
    expect(await verifyTurnstile("tok", "1.2.3.4", "sec", ok as unknown as typeof fetch)).toBe(true);
    const body = (ok.mock.calls[0] as unknown as [string, { body: URLSearchParams }])[1].body;
    expect(body.get("remoteip")).toBe("1.2.3.4");
    const no = async () => Response.json({ success: false });
    expect(await verifyTurnstile("tok", "unknown", "sec", no as unknown as typeof fetch)).toBe(false);
    const down = async () => {
      throw new Error("network");
    };
    expect(await verifyTurnstile("tok", "unknown", "sec", down as unknown as typeof fetch)).toBe(false);
    expect(await verifyTurnstile("", "unknown", "sec", ok as unknown as typeof fetch)).toBe(false);
  });
});
