import type { Metadata } from "next";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next"

export const metadata: Metadata = {
  title: "math folder",
  description: "math folder",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      {/* System monospace: nothing to download, no font swap. */}
      <body className="font-mono text-ink antialiased">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
