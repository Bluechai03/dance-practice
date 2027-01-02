import type { NextConfig } from "next";

// Headers for every page. The app doesn't use the camera yet, so the browser keeps it switched off;
// the filming ticket turns it on. The microphone stays off for good.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  // Everywhere but the live app, opening /?forget-videos drops the saved videos and keeps the rest. It's how to try
  // getting a dance back on a phone, which has no other way to lose just a video.
  env: { CAN_FORGET_VIDEOS: process.env.VERCEL_ENV === "production" ? "" : "yes" },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
