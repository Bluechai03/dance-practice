import type { Metadata, Viewport } from "next";
import { TikTok_Sans } from "next/font/google";
import "./globals.css";

// Served by the app itself, so opening it asks nothing of Google.
const tiktokSans = TikTok_Sans({ subsets: ["latin"], axes: ["opsz", "wdth"], variable: "--font-tiktok-sans" });

export const metadata: Metadata = {
  title: "Andagain",
  description: "Learn a dance from a video you've saved.",
  // On an iPhone Home Screen, the app's own background runs up behind the clock.
  appleWebApp: { capable: true, title: "Andagain", statusBarStyle: "black-translucent" },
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
