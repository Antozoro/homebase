import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Homebase",
    short_name: "Homebase",
    description: "L'app di casa di Antonio e Gilda: cibo, pulizie, bollette e tutto il resto.",
    start_url: "/",
    display: "standalone",
    background_color: "#091929",
    theme_color: "#edf0ef",
    lang: "it",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
