import type { MetadataRoute } from "next";

// What a phone needs to open the app from the Home Screen by itself, without the browser around it.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Andagain",
    short_name: "Andagain",
    description: "Learn a dance from a video you've saved.",
    start_url: "/",
    display: "standalone",
    background_color: "#161616",
    theme_color: "#161616",
    icons: [
      { src: "/apple-icon.png", sizes: "180x180", type: "image/png" },
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
