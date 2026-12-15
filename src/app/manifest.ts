import type { MetadataRoute } from "next";

/** Lets phones add Daybook to the home screen with its own icon and name. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Daybook",
    short_name: "Daybook",
    description: "Plan your work by the day: tickets, a calendar and smart scheduling.",
    start_url: "/app",
    display: "standalone",
    background_color: "#c9dcb5",
    theme_color: "#00463c",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
