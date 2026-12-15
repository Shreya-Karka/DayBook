import type { MetadataRoute } from "next";

/**
 * Lets phones install Daybook from the browser (DB-227): its own icon and
 * name, opening full screen on the signed-in app. public/sw.js makes it
 * work offline enough to say so.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Daybook",
    short_name: "Daybook",
    description: "Plan your work by the day: tickets, a calendar and smart scheduling.",
    id: "/app",
    start_url: "/app",
    scope: "/",
    display: "standalone",
    // The splash screen uses the app's cream canvas (DB-222).
    background_color: "#f6f3ea",
    theme_color: "#00463c",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
