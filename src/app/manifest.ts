import type { MetadataRoute } from "next";

/** Web app manifest (docs/SPEC.md > Installable PWA). Opens on My forms. Colours: the student theme. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/forms",
    name: "LEAF · CTU Danao",
    short_name: "LEAF",
    description: "Rate your instructors: CTU Danao's Student Assessment of Teachers.",
    start_url: "/forms",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#FEF7FF",
    theme_color: "#6750A4",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
