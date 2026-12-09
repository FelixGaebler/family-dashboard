import type { Metadata, Viewport } from "next";
import "@fontsource/atkinson-hyperlegible-next/400.css";
import "@fontsource/atkinson-hyperlegible-next/700.css";
import "@fontsource-variable/fraunces/full.css";
import "./globals.css";

export const metadata: Metadata = {
  title: "DayDock",
  manifest: "/manifest.webmanifest",
  icons: { icon: "/icon.svg", apple: "/apple-touch-icon.png" },
  // iOS: "Zum Home-Bildschirm" opens without browser chrome even over plain HTTP in the LAN.
  appleWebApp: { capable: true, title: "DayDock", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#0e7490" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="de" className="font-sans">
      <body className="bg-background">{children}</body>
    </html>
  );
}
