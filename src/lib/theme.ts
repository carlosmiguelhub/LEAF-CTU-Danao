/**
 * Light and dark mode (docs/plans/light-dark-mode.md). The choice is a display preference only: a plain cookie
 * `leaf-theme` = light | dark, readable by the page script below, holding no student data. No cookie = System:
 * the CSS follows prefers-color-scheme. The colours are in src/styles/student.css and sao.css (generated).
 */

export const THEME_COOKIE = "leaf-theme";

export const THEME_CHOICES = ["system", "light", "dark"] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];

/** A cookie value as a choice: only "light" or "dark" count; anything else is System. */
export const readThemeChoice = (value: string | null | undefined): ThemeChoice =>
  value === "light" || value === "dark" ? value : "system";

/** The cookie's value in a document.cookie string. */
export function themeFromCookies(cookies: string): ThemeChoice {
  const m = cookies.match(/(?:^|;\s*)leaf-theme=([^;]*)/);
  return readThemeChoice(m?.[1]);
}

/** The Set-Cookie string for a choice: one year, the whole site; System clears it. */
export const themeCookie = (choice: ThemeChoice) =>
  choice === "system"
    ? `${THEME_COOKIE}=; Path=/; Max-Age=0; SameSite=Lax`
    : `${THEME_COOKIE}=${choice}; Path=/; Max-Age=31536000; SameSite=Lax`;

/**
 * Runs in <head> before the first paint, so a dark page never flashes white: puts the saved choice on <html>.
 * Inline on purpose (our CSP has no script-src; if one is added, this needs a nonce).
 */
export const THEME_SCRIPT = `try{var m=document.cookie.match(/(?:^|;\\s*)leaf-theme=(light|dark)(?:;|$)/);if(m)document.documentElement.dataset.theme=m[1]}catch(e){}`;
