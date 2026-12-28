import type { Metadata, Viewport } from "next";
import { Inter, Source_Serif_4 } from "next/font/google";
import "./globals.css";

// Both are served by the app itself, so opening it asks nothing of Google.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const sourceSerif = Source_Serif_4({ subsets: ["latin"], axes: ["opsz"], variable: "--font-source-serif" });

export const metadata: Metadata = {
  title: "Dance practice",
  description: "Learn a dance from a video saved on your phone.",
  // Not ready to be found yet.
  robots: { index: false },
};

export const viewport: Viewport = {
  themeColor: "#181824",
  width: "device-width",
  initialScale: 1,
  // Lets the page reach the screen's edges; safe-area padding keeps the controls clear.
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${sourceSerif.variable}`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
