/**
 * The PDFs use the fonts built into every PDF reader (Helvetica, Courier), which only print the Windows-1252
 * ("WinAnsi") characters: Latin letters with accents (Ñ, é), curly quotes, dashes. Anything else would vanish or
 * print as garbage, so: emoji are dropped (the PDF can't show them), other characters become "?" so the reader
 * sees something was there. The SAO's pages show the full text.
 */

const WIN_ANSI_EXTRA = new Set("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ");

const printable = (ch: string) => {
  const c = ch.codePointAt(0)!;
  return c === 0x0a || (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0xff) || WIN_ANSI_EXTRA.has(ch);
};

const EMOJI = /[\p{Extended_Pictographic}\p{Emoji_Modifier}\u{FE0E}\u{FE0F}\u{200D}\u{20E3}]/gu;

export function pdfText(s: string): string {
  return [...s.normalize("NFC").replace(/\r\n?/g, "\n").replace(/\t/g, " ").replace(EMOJI, "")]
    .map((ch) => (printable(ch) ? ch : "?"))
    .join("")
    .replace(/ {2,}/g, " ")
    .trim();
}

/** A file name part: letters, digits and dashes. */
export const fileSlug = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\w]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
