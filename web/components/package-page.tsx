"use client";

import { ARBITER } from "@/content/arbiter";
import { GNOWEB_URL, PACKAGE_PATH, REPO_URL } from "@/lib/config";
import { Section } from "./section";
import { Tilt } from "./tilt";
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
      <Section name="package" label="Import">
        <h2>Import it</h2>
        <Tilt className="panel">
          <pre className="code">{`import "${PACKAGE_PATH}"`}</pre>
          <span className="small muted">
            <a href={`${GNOWEB_URL}/p/nym-rubric001/jury/v1`} target="_blank" rel="noreferrer">
              Read the source and docs on Gno.land ↗
            </a>
          </span>
        </Tilt>
        <div className="grid three">
          {KEEPS.map(([title, body]) => (
            <Tilt key={title} className="step">
              <span className="step-title">{title}</span>
              <span className="small muted">{body}</span>
            </Tilt>
          ))}
        </div>
      </Section>
      <Section name="package" label="Example">
        <h2>A complete small realm</h2>
        <span className="muted">
          Arbiter settles yes or no questions. It is an example in{" "}
          <a href={`${REPO_URL}/tree/main/jury/examples/arbiter`} target="_blank" rel="noreferrer">
            the repository ↗
          </a>
          , checked in CI; it is not deployed. Before you hold anything of value, read{" "}
          <a href="/how-it-works#draws">how draws can be gamed</a>.
        </span>
        <div className="card code-card">
          <pre className="code">{ARBITER}</pre>
        </div>
      </Section>
      <Footer />
    </>
  );
}
