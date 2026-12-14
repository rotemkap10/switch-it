import type { MetadataRoute } from "next";

import { PWA_BACKGROUND_COLOR } from "@/lib/pwa/brand-colors";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Switch It",
    short_name: "Switch It",
    description: "מוצאים ומוסרים חניות רחוב בסביבה.",
    start_url: "/map",
    scope: "/",
    display: "standalone",
    background_color: PWA_BACKGROUND_COLOR,
    theme_color: PWA_BACKGROUND_COLOR,
    lang: "he",
    dir: "rtl",
    icons: [
      {
        src: "/pwa/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/pwa/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    shortcuts: [
      {
        name: "חיפוש חניה",
        short_name: "חיפוש חניה",
        url: "/map",
      },
      {
        name: "שיתוף חניה",
        short_name: "שיתוף חניה",
        url: "/spots/new",
      },
    ],
  };
}
