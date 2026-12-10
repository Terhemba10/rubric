"use client";

import Link from "next/link";
import { useState } from "react";
import { getProjectsOf } from "@/lib/chain/reads";
import { useRealmFeatures } from "@/lib/client/features";
import { useQuery } from "@/lib/client/useQuery";
import { PROJECT_LIMITS, validateProject } from "@/lib/front-door";
import { Footer, Loadable, PageHeader, WalletButton } from "./ui";
import { useAction } from "./use-action";
import { useWallet } from "./wallet";

/** Projects group a requester's tasks under a title and guidelines that raters see above every rubric. */
export function ProjectsPage() {
  const { domainTracks } = useRealmFeatures();
  const { address, version, call } = useWallet();
  const [title, setTitle] = useState("");
  const [guidelines, setGuidelines] = useState("");
  const [tried, setTried] = useState(false);
  const { busy, error, run } = useAction();
  const [bump, setBump] = useState(0);
  const projects = useQuery(`projects:${address}:${version}:${bump}`, async () => (address ? getProjectsOf(address) : null), 20_000);
  const errors = validateProject(title, guidelines);

  return (
    <>
      <PageHeader title="Projects" intro="A project gives your tasks shared guidelines. Raters see them above the rubric on every case in it." />
      {domainTracks === false ? (
        <div className="card blank muted">Projects are not available on this realm yet.</div>
      ) : !address ? (
        <div className="card blank">
          <span className="muted">Connect Adena to see or create your projects.</span>
          <WalletButton />
        </div>
      ) : (
        <>
          <p className="note" style={{ maxWidth: "none" }}>
            Guidelines are public text stored on chain, and they stay there. Put nothing private in them: no names, client details or confidential material.
          </p>
          <section className="card panel" aria-label="New project">
            <label className="field">
              <span className="small strong">Title ({PROJECT_LIMITS.titleMin}–{PROJECT_LIMITS.titleMax} bytes)</span>
              <input className={tried && errors.title ? "invalid" : ""} value={title} onChange={(e) => setTitle(e.target.value)} />
              {tried && errors.title && <span className="field-error" role="alert">{errors.title}</span>}
            </label>
            <label className="field">
              <span className="small strong">Guidelines (up to {PROJECT_LIMITS.guidelines} bytes, public)</span>
              <textarea className={tried && errors.guidelines ? "invalid" : ""} rows={6} value={guidelines} onChange={(e) => setGuidelines(e.target.value)} />
              {tried && errors.guidelines && <span className="field-error" role="alert">{errors.guidelines}</span>}
            </label>
            {error && <p className="alert loss" role="alert">{error}</p>}
            <div className="actions">
              <button
                type="button"
                className="button primary"
                disabled={busy}
                onClick={() => run(async () => {
                  setTried(true);
                  if (errors.title || errors.guidelines) throw new Error("Fix the fields marked in red first.");
                  await call("NewProject", [title, guidelines]);
                  setTitle("");
                  setGuidelines("");
                  setTried(false);
                  setBump((n) => n + 1);
                })}
              >
                {busy ? "Waiting for Adena…" : "Create project"}
              </button>
            </div>
            <span className="small muted">Each address can hold {PROJECT_LIMITS.perAddress} projects. Only you can post tasks into your projects.</span>
          </section>
          <section className="section" aria-label="My projects">
            <h2>My projects</h2>
            <Loadable query={projects} isEmpty={(p) => !p || p.length === 0} empty={<span className="muted">No projects yet.</span>}>
              {(list) => (
                <div className="stack">
                  {(list ?? []).map((p) => (
                    <div key={p.id} className="card panel">
                      <span className="small muted mono">PROJECT #{p.id}</span>
                      <span className="strong">{p.title}</span>
                      {p.guidelines && <p className="answer">{p.guidelines}</p>}
                    </div>
                  ))}
                  <Link className="button" href="/post">Post a task into a project</Link>
                </div>
              )}
            </Loadable>
          </section>
        </>
      )}
      <Footer />
    </>
  );
}
