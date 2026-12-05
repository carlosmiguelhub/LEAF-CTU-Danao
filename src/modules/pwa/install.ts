/**
 * Which install help to show (docs/SPEC.md > Installable PWA): Android/Chrome fires beforeinstallprompt, so
 * LEAF shows an "Install app" button; iPhone has no such event, so a one-time tip (Share, then Add to Home
 * Screen). Nothing once LEAF runs installed, or on browsers that can't install it.
 */
export type InstallMode = "installed" | "prompt" | "ios-tip" | "none";

export function isIos(userAgent: string, maxTouchPoints = 0): boolean {
  // iPadOS 13+ reports itself as a Mac; the touch screen gives it away.
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}

export function installMode(env: {
  userAgent: string;
  maxTouchPoints?: number;
  standalone: boolean;
  canPrompt: boolean;
  tipDismissed: boolean;
}): InstallMode {
  if (env.standalone) return "installed";
  if (env.canPrompt) return "prompt";
  if (isIos(env.userAgent, env.maxTouchPoints) && !env.tipDismissed) return "ios-tip";
  return "none";
}

/** localStorage key that remembers the iPhone tip was dismissed. */
export const IOS_TIP_KEY = "leaf-ios-install-tip";
