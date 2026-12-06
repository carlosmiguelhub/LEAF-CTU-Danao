import { describe, expect, it } from "vitest";
import { embedList, hasEmbedded } from "./embed";

describe("embedded rows", () => {
  it("reads a one-to-one embed: null when there is none, one object when there is", () => {
    expect(embedList(null)).toEqual([]);
    expect(hasEmbedded(null)).toBe(false);
    expect(hasEmbedded(undefined)).toBe(false);
    expect(embedList({ period_id: 4 })).toEqual([{ period_id: 4 }]);
    expect(hasEmbedded({ period_id: 4 })).toBe(true);
  });

  it("reads a one-to-many embed: a list", () => {
    expect(hasEmbedded([])).toBe(false);
    expect(embedList([{ period_id: 4 }, { period_id: 5 }])).toHaveLength(2);
    expect(hasEmbedded([{ period_id: 4 }])).toBe(true);
  });
});
