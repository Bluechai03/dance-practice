import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Dance practice",
  description: "Learn a dance from a video saved on your phone.",
  // Not ready to be found yet.
  robots: { index: false },
};

export const viewport: Viewport = {
  themeColor: "#141216",
  width: "device-width",
  initialScale: 1,
  // Lets the page reach the screen's edges; safe-area padding keeps the controls clear.
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
