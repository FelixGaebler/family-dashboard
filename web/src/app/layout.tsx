import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "Family Dashboard" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="de" className="font-sans">
      <body className="bg-muted">{children}</body>
    </html>
  );
}
