import type { Metadata, Viewport } from "next";
import { iconFontHref } from "@/components/ui/icon-names";
import { inter, jetbrainsMono, roboto } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "LEAF", template: "%s — LEAF" },
  description: "Learner Evaluation and Assessment of Faculty — CTU Danao",
  // Installed on an iPhone (Share > Add to Home Screen): full screen, LEAF's name and icon.
  appleWebApp: { capable: true, title: "LEAF", statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#6750A4" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${roboto.variable} ${inter.variable} ${jetbrainsMono.variable}`}>
      <head>
        {/* Material Symbols, subset to ICON_NAMES */}
        <link rel="stylesheet" href={iconFontHref()} />
      </head>
      <body className="antialiased">{children}</body>
    </html>
  );
}
