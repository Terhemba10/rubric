"use client";

import Link from "next/link";
import { ARBITER } from "@/content/arbiter";
import { PACKAGE_PATH, PACKAGE_URL, REPO_URL } from "@/lib/config";
import { Footer, PageHeader } from "./ui";

const KEEPS = [
  ["The jury keeps the books", "Stakes, random draws, sealed votes, appeals, rewards and penalties, all in integers."],
  ["Your realm keeps the coins", "You check who is calling, take payments in and send them out. The package never moves money itself."],
  ["Your realm keeps the rules", "Who may open a case, who may draw, what a ruling does. Keep the Court in an unexported variable."],
];

export function PackagePage() {
  return (
    <>
      <PageHeader title="Use the jury package" intro="Any Gno realm can settle questions with a staked jury." />
      <section aria-label="Import" className="section">
        <h2>Import it</h2>
        <div className="card panel">
          <pre className="code">{`import "${PACKAGE_PATH}"`}</pre>
          <span className="small muted">
            <a href={PACKAGE_URL} target="_blank" rel="noreferrer">
              Read the source and docs on Gno.land ↗
            </a>
          </span>
        </div>
        <div className="grid three">
          {KEEPS.map(([title, body]) => (
            <div key={title} className="card step">
              <span className="step-title">{title}</span>
              <span className="small muted">{body}</span>
            </div>
          ))}
        </div>
      </section>
      <section aria-label="Example" className="section">
        <h2>A complete small realm</h2>
        <span className="muted">
          Arbiter settles yes or no questions. It is an example in{" "}
          <a href={`${REPO_URL}/tree/main/jury/examples/arbiter`} target="_blank" rel="noreferrer">
            the repository ↗
          </a>
          , checked in CI; it is not deployed. Before you hold anything of value, read{" "}
          <Link href="/how-it-works#draws">how draws can be gamed</Link>.
        </span>
        <div className="card code-card">
          <pre className="code">{ARBITER}</pre>
        </div>
      </section>
      <Footer />
    </>
  );
}
