import type { Metadata, Viewport } from "next";
import { iconFontHref } from "@/components/ui/icon-names";
import { THEME_SCRIPT } from "@/lib/theme";
import { inter, jetbrainsMono, roboto } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "LEAF", template: "%s — LEAF" },
  description: "Learner Evaluation and Assessment of Faculty — CTU Danao",
  // Installed on an iPhone (Share > Add to Home Screen): full screen, LEAF's name and icon.
  appleWebApp: { capable: true, title: "LEAF", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

// The phone's status bar: LEAF purple in light mode, the dark surface in dark mode (system setting).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#6750A4" },
    { media: "(prefers-color-scheme: dark)", color: "#141218" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: THEME_SCRIPT sets data-theme on <html> before React loads.
    <html
      lang="en"
      className={`${roboto.variable} ${inter.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Light or dark, before the first paint (src/lib/theme.ts). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        {/* Material Symbols, subset to ICON_NAMES */}
        <link rel="stylesheet" href={iconFontHref()} />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
