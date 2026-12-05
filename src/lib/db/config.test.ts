import { describe, expect, it } from "vitest";
import { readDbConfig } from "./config";

describe("readDbConfig", () => {
  it("treats the .env.example placeholders as not configured", () => {
    expect(
      readDbConfig({
        SUPABASE_URL: "https://your-project-ref.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "placeholder-service-role-key",
      }),
    ).toBeNull();
    expect(readDbConfig({})).toBeNull();
  });

  it("returns real values", () => {
    expect(readDbConfig({ SUPABASE_URL: "https://abc.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "eyJreal" })).toEqual({
      url: "https://abc.supabase.co",
      serviceRoleKey: "eyJreal",
    });
  });
});
