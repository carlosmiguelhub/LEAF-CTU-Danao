import { Inter, JetBrains_Mono, Roboto } from "next/font/google";

export const roboto = Roboto({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-roboto" });
export const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
export const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-jetbrains-mono",
});
