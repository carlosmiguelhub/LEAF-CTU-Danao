import QRCode from "qrcode";

/**
 * The authenticator QR on /admin/setup-2fa, drawn by LEAF instead of using the one Supabase returns. Supabase's is
 * error-correction level H (the densest) with no white border, so at a readable size its squares are tiny and on
 * a dark page it has no quiet zone: iPhones coped, Microsoft Authenticator on Android did not.
 *
 * This one is always black on white whatever the page theme (a scanner needs dark squares on light), level M
 * (fewer, bigger squares; plenty for a screen), and the standard 4-square white border.
 */
export const QR_OPTIONS = {
  errorCorrectionLevel: "M",
  margin: 4,
  color: { dark: "#000000", light: "#ffffff" },
} as const;

/** The otpauth:// URI as an SVG data URL, for an <img>. */
export async function authenticatorQr(otpauthUri: string): Promise<string> {
  const svg = await QRCode.toString(otpauthUri, { ...QR_OPTIONS, type: "svg" });
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
