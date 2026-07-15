import type { Metadata, Viewport } from "next";
import { Space_Mono, Work_Sans } from "next/font/google";
import { theme } from "@wegrowhq/types";
import "@wegrowhq/ui/styles.css";
import Providers from "@/components/providers";
import "./globals.css";

const workSans = Work_Sans({
  variable: "--font-work-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

const spaceMono = Space_Mono({
  variable: "--font-space-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "WeGrowHQ — Project management workspace",
  description:
    "Plan, track, and deliver work with WeGrowHQ — the open-source project management platform.",
};

export const viewport: Viewport = {
  themeColor: theme.accent,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${workSans.variable} ${spaceMono.variable}`}>
      <body className="min-h-screen bg-bg text-ink antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
