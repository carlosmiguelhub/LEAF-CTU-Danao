import { describe, expect, it } from "vitest";
import { installMode, isIos } from "./install";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile Safari";
const ANDROID = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15";

describe("install help", () => {
  it("spots iPhones and iPads (even when the iPad says Mac)", () => {
    expect(isIos(IPHONE)).toBe(true);
    expect(isIos(MAC, 5)).toBe(true);
    expect(isIos(MAC, 0)).toBe(false);
    expect(isIos(ANDROID)).toBe(false);
  });

  it("shows nothing once installed", () => {
    expect(installMode({ userAgent: IPHONE, standalone: true, canPrompt: false, tipDismissed: false })).toBe(
      "installed",
    );
  });

  it("offers the install button when the browser can prompt", () => {
    expect(installMode({ userAgent: ANDROID, standalone: false, canPrompt: true, tipDismissed: false })).toBe("prompt");
  });

  it("shows the iPhone tip once", () => {
    expect(installMode({ userAgent: IPHONE, standalone: false, canPrompt: false, tipDismissed: false })).toBe(
      "ios-tip",
    );
    expect(installMode({ userAgent: IPHONE, standalone: false, canPrompt: false, tipDismissed: true })).toBe("none");
    expect(installMode({ userAgent: ANDROID, standalone: false, canPrompt: false, tipDismissed: false })).toBe("none");
  });
});
