import Image from "next/image";
import seal from "@/assets/ctu-seal.webp";
import { cx } from "./cx";

/**
 * The Cebu Technological University seal, shown beside the word LEAF (app bar, sidebar, sign-in headers).
 * A static import, unoptimized: it is served from /_next/static/media/ with a content hash, which the
 * service worker already caches, so it still shows offline. Source: Design/ (192 px, circle-cropped).
 */
export function CampusSeal({ size, className }: { size: number; className?: string }) {
  return (
    <Image
      src={seal}
      alt="Cebu Technological University seal"
      width={size}
      height={size}
      unoptimized
      className={cx("shrink-0 rounded-full", className)}
    />
  );
}
