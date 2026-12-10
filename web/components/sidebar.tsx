"use client";

import Link from "next/link";
import { useRealmFeatures } from "@/lib/client/features";
import { usePathname } from "next/navigation";
import { CHAIN_NAME, IS_V2, REALM_URL } from "@/lib/config";
import { getModerators, getOwner } from "@/lib/chain/reads";
import { useQuery } from "@/lib/client/useQuery";
import { Logo } from "./logo";
import { useWallet } from "./wallet";

type Item = { label: string; href: string; match: (path: string) => boolean };

const WORKSPACE: Item[] = [
  { label: "Overview", href: "/", match: (p) => p === "/" },
  { label: "Open cases", href: "/cases", match: (p) => p.startsWith("/cases") },
  { label: "Leaderboard", href: "/leaderboard", match: (p) => p === "/leaderboard" || p.startsWith("/evaluator") },
  { label: "My record", href: "/me", match: (p) => p === "/me" },
];

// Only when the app talks to a v2 realm.
const POSTING: Item[] = [
  { label: "Jobs board", href: "/jobs", match: (p) => p === "/jobs" },
  { label: "Post a task", href: "/post", match: (p) => p === "/post" },
  { label: "Pending review", href: "/review", match: (p) => p === "/review" },
  { label: "My requests", href: "/requests", match: (p) => p === "/requests" },
  { label: "Projects", href: "/projects", match: (p) => p === "/projects" },
  { label: "Expert quiz", href: "/quiz", match: (p) => p === "/quiz" },
  { label: "Apply as an expert", href: "/apply", match: (p) => p === "/apply" },
];

const STAFF: Item[] = [{ label: "Review applications", href: "/review-applications", match: (p) => p === "/review-applications" }];

const LEARN: Item[] = [
  { label: "Testers", href: "/testers", match: (p) => p === "/testers" },
  { label: "Practice", href: "/demo", match: (p) => p === "/demo" },
  { label: "How it works", href: "/how-it-works", match: (p) => p === "/how-it-works" },
  { label: "Use the jury package", href: "/package", match: (p) => p === "/package" },
];

export function Sidebar() {
  const path = usePathname();
  const { domainTracks } = useRealmFeatures();
  const { address } = useWallet();
  const staff = useQuery("staff", async () => (IS_V2 ? [await getOwner(), ...(await getModerators())] : []), 120_000);
  const isStaff = !!address && !!staff.data?.includes(address);
  const NEWER = ["/projects", "/quiz"];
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
        {IS_V2 && isStaff && STAFF.map(item)}
        {IS_V2 && POSTING.filter((i) => domainTracks !== false || !NEWER.includes(i.href)).map(item)}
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
