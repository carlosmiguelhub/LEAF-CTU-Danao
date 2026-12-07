import jsQR from "jsqr";
import QRCode from "qrcode";
import { describe, expect, it } from "vitest";
import { QR_OPTIONS, authenticatorQr } from "./qr";

// The shape Supabase gives (issuer and email in the label, base32 secret), with made-up values.
const URI =
  "otpauth://totp/LEAF%20SAO%20(CTU%20Danao):sao.demo%40ctu.edu.ph?issuer=LEAF%20SAO%20(CTU%20Danao)" +
  "&period=30&secret=JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";

/** Paint the QR's squares (plus its white border) into an RGBA image, `px` pixels per square. */
function toImage(uri: string, px: number) {
  const qr = QRCode.create(uri, { errorCorrectionLevel: QR_OPTIONS.errorCorrectionLevel });
  const n = qr.modules.size;
  const side = (n + 2 * QR_OPTIONS.margin) * px;
  const data = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      if (!qr.modules.get(y, x)) continue;
      for (let dy = 0; dy < px; dy++) {
        for (let dx = 0; dx < px; dx++) {
          const i = (((y + QR_OPTIONS.margin) * px + dy) * side + (x + QR_OPTIONS.margin) * px + dx) * 4;
          data[i] = data[i + 1] = data[i + 2] = 0;
        }
      }
    }
  }
  return { data, side, modules: n };
}

describe("authenticator QR", () => {
  it("decodes back to the exact otpauth URI", () => {
    const { data, side } = toImage(URI, 4);
    expect(jsQR(data, side, side)?.data).toBe(URI);
  });

  it("stays coarse enough to scan from a screen: at most 57 squares across", () => {
    // Version 10 (57 squares) at 224 px is about 3.4 px a square with the border; Supabase's level H was denser.
    expect(toImage(URI, 1).modules).toBeLessThanOrEqual(57);
  });

  it("is black squares on a white background with a white border, as an SVG data URL", async () => {
    const url = await authenticatorQr(URI);
    expect(url.startsWith("data:image/svg+xml;utf8,")).toBe(true);
    const svg = decodeURIComponent(url.slice("data:image/svg+xml;utf8,".length));
    expect(svg).toContain('fill="#ffffff"');
    expect(svg).toContain('stroke="#000000"');
  });
});
