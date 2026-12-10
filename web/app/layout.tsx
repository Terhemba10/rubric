import { SITE_URL } from "@/lib/config";
import type { Metadata, Viewport } from "next";
import { Inter, JetBrains_Mono, Space_Grotesk } from "next/font/google";
import { type ReactNode } from "react";
import { ChainBanner } from "@/components/chain-banner";
import { Sidebar } from "@/components/sidebar";
import { WalletProvider } from "@/components/wallet";
import "./globals.css";

const body = Inter({ subsets: ["latin"], variable: "--font-body" });
const heading = Space_Grotesk({ subsets: ["latin"], variable: "--font-heading", weight: ["500", "600", "700"] });
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-mono", weight: ["400", "500"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  openGraph: { url: SITE_URL, siteName: "Rubric", type: "website" },
  title: { default: "Rubric", template: "%s · Rubric" },
  description: "Raters and AI judges, ranked by how often they agree with a staked jury. On the Gno.land Onyx testnet.",
};

export const viewport: Viewport = { colorScheme: "light", themeColor: "#FFFFFF" };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${heading.variable} ${mono.variable}`}>
      <body>
        <a className="skip-link" href="#main">
          Skip to the main content
        </a>
        <WalletProvider>
          <div className="shell">
            <Sidebar />
            <main className="main" id="main" tabIndex={-1}><ChainBanner />{children}</main>
          </div>
        </WalletProvider>
      </body>
    </html>
  );
}
