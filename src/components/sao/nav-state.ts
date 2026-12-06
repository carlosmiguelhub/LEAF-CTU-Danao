/**
 * Whether the SAO sidebar is collapsed to icons (wide screens only). A plain cookie, not a secret: the layout
 * reads it on the server so the first paint already has the right width, and the toggle writes it.
 */

export const NAV_COOKIE = "leaf-sao-nav";

/** Collapsed when the cookie says so; anything else (absent, old, tampered) means expanded. */
export const navCollapsedFrom = (value: string | undefined | null) => value === "collapsed";

/** The Set-Cookie string for document.cookie: a year, the SAO side only. Expanded clears it. */
export const navCookie = (collapsed: boolean) =>
  collapsed
    ? `${NAV_COOKIE}=collapsed; Path=/admin; Max-Age=31536000; SameSite=Lax`
    : `${NAV_COOKIE}=; Path=/admin; Max-Age=0; SameSite=Lax`;
