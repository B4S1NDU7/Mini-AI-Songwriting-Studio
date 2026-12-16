import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Muse — AI Songwriting Studio",
  description: "Find your words. Shape your sound. A little studio for your next big idea.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
