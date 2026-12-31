import type { Metadata, Viewport } from "next";
import { Cinzel, EB_Garamond, Inter } from "next/font/google";
import Link from "next/link";
import { Nav } from "@/components/Nav";
import { ConnectionBanner, Providers } from "@/components/Providers";
import { Seal } from "@/components/Logo";
import { Tracker } from "@/components/Tracker";
import "./globals.css";

const cinzel = Cinzel({ subsets: ["latin"], weight: ["400", "600", "700", "800", "900"], variable: "--font-cinzel" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const garamond = EB_Garamond({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-garamond" });

export const metadata: Metadata = {
  title: { default: "Genius Games · Mind games to play with friends", template: "%s · Genius Games" },
  description:
    "A salon of mind games: bluffing, bargaining, deduction and betrayal. Play free in your browser with friends or against the computer.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#3d130f",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${cinzel.variable} ${inter.variable} ${garamond.variable}`}>
      <body className="flex min-h-dvh flex-col font-sans antialiased">
        <Nav />
        <ConnectionBanner />
        <div className="flex-1">{children}</div>
        <Footer />
        <Providers />
        <Tracker />
      </body>
    </html>
  );
}

function Footer() {
  return (
    <footer className="mt-16 bg-leather text-gold-200/80">
      <div className="h-px bg-gradient-to-r from-transparent via-gold-500/50 to-transparent" />
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-6 py-10 text-center sm:flex-row sm:justify-between sm:text-left">
        <div className="flex items-center gap-3">
          <Seal size={34} />
          <div>
            <div className="font-display text-sm font-bold tracking-[0.18em] text-gold">GENIUS GAMES</div>
            <div className="text-xs text-gold-200/60">Bluff, bargain, deduce. Free, in your browser.</div>
          </div>
        </div>
        <nav className="flex gap-5 text-xs">
          <Link href="/" className="hover:text-gold-100">Games</Link>
          <Link href="/leaderboard" className="hover:text-gold-100">Leaderboard</Link>
          <Link href="/about" className="hover:text-gold-100">About</Link>
        </nav>
      </div>
    </footer>
  );
}
