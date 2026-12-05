import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime } from "./format";

describe("Manila dates", () => {
  it("shows the Manila date even when UTC is still the day before", () => {
    // 2026-12-04 17:30 UTC is 2026-12-05 01:30 in Manila (UTC+8).
    expect(formatDate("2026-12-04T17:30:00Z")).toBe("Dec 5, 2026");
    expect(formatDateTime("2026-12-04T17:30:00Z")).toBe("Dec 5, 2026, 1:30 AM");
  });
});
