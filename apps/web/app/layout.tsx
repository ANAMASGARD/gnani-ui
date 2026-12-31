import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "gnani-ui/styles.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Voice Agent · Gnani UI", template: "%s · Gnani UI" },
  description:
    "Open-source React components and hooks for conversational voice agents.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${GeistSans.variable} ${GeistMono.variable} antialiased`}
    >
      <body>{children}</body>
    </html>
  );
}
