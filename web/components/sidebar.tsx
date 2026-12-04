"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CHAIN_NAME, REALM_URL } from "@/lib/config";
import { Logo } from "./logo";

type Item = { label: string; href: string; match: (path: string) => boolean };

const WORKSPACE: Item[] = [
  { label: "Overview", href: "/", match: (p) => p === "/" },
  { label: "Open cases", href: "/cases", match: (p) => p.startsWith("/cases") },
  { label: "Leaderboard", href: "/leaderboard", match: (p) => p === "/leaderboard" || p.startsWith("/evaluator") },
  { label: "My record", href: "/me", match: (p) => p === "/me" },
];

const LEARN: Item[] = [
  { label: "How it works", href: "/how-it-works", match: (p) => p === "/how-it-works" },
  { label: "Use the jury package", href: "/package", match: (p) => p === "/package" },
];

export function Sidebar() {
  const path = usePathname();
  const item = (i: Item) => {
    const on = i.match(path);
    return (
      <Link key={i.href} href={i.href} className={on ? "nav-item on" : "nav-item"} aria-current={on ? "page" : undefined}>
        <span className="nav-dot" />
        {i.label}
      </Link>
    );
  };
  return (
    <aside className="sidebar">
      <Link href="/" className="brand">
        <Logo />
        <span className="wordmark">Rubric</span>
      </Link>
      <nav aria-label="Main">
        <span className="label nav-label">Workspace</span>
        {WORKSPACE.map(item)}
        <span className="label nav-label spaced">Learn</span>
        {LEARN.map(item)}
        <a href={REALM_URL} className="nav-item" target="_blank" rel="noreferrer">
          <span className="nav-dot" />
          View realm source ↗
        </a>
      </nav>
      <div className="network">
        <span className="network-name">
          <span className="green-dot" />
          {CHAIN_NAME}
        </span>
        <span className="small muted">Test GNOT only. No real money.</span>
      </div>
    </aside>
  );
}
