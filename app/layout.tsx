import type { Metadata } from "next";
import { Fraunces, Outfit } from "next/font/google";
import { Shell } from "@/components/Shell";
import { buildTicker } from "@/lib/ticker";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit" });
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces" });

export const metadata: Metadata = {
  title: { default: "Skol Ledger", template: "%s · Skol Ledger" },
  description: "Minnesota Vikings odds, seeds, and the path through the 2026 season. A glass desk for the numbers that decide January.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const ticker = await buildTicker();
  return (
    <html lang="en">
      <body className={`${outfit.variable} ${fraunces.variable} antialiased`}>
        <Shell ticker={ticker}>{children}</Shell>
      </body>
    </html>
  );
}
