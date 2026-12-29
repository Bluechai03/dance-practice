import type { Metadata, Viewport } from "next";
import { TikTok_Sans } from "next/font/google";
import "./globals.css";

// Served by the app itself, so opening it asks nothing of Google.
const tiktokSans = TikTok_Sans({ subsets: ["latin"], axes: ["opsz", "wdth"], variable: "--font-tiktok-sans" });

export const metadata: Metadata = {
  title: "Dance practice",
  description: "Learn a dance from a video saved on your phone.",
  // Not ready to be found yet.
  robots: { index: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Lets the page reach the screen's edges; safe-area padding keeps the controls clear.
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={tiktokSans.variable}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
