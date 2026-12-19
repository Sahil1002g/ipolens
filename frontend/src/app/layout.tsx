import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";
import { I18nProvider } from "@/i18n";
import { ViewModeProvider } from "@/lib/view-mode";

const inter = Inter({ subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "IPOLens — Plain-Language Indian IPO Facts",
  description:
    "Mobile-first Indian IPO data platform. Facts, comparisons, and context only. Information only, not investment advice.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0f766e" },
    { media: "(prefers-color-scheme: dark)", color: "#0b1120" },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className}>
        <I18nProvider>
          <ViewModeProvider>
            <AppShell>{children}</AppShell>
          </ViewModeProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
