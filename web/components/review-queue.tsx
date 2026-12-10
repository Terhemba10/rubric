"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  getDrawers,
  getFeesHeld,
  getModerators,
  getOwner,
  getRequests,
  isAddress,
} from "@/lib/chain/reads";
import { REQUEST_STATUSES, type RequestInfo, type RequestStatus } from "@/lib/chain/types";
import { useQuery } from "@/lib/client/useQuery";
import { MAX_DRAWERS, SMALL_TX_UGNOT, SPAM_FEE_UGNOT } from "@/lib/config";
import { caseLabel, gnot, kindLabel, shortAddress } from "@/lib/format";
import { isSha256 } from "@/lib/post/validate";
import { Answers, Guidelines, PromptCard, Rubric } from "./task-view";
import { Footer, Loadable, PageHeader, Pill, type Tone } from "./ui";
import { useAction } from "./use-action";
import { useWallet } from "./wallet";

const PAGE = 20;

export const STATUS_TONE: Record<string, Tone> = {
  pending: "warning",
  approved: "success",
  rejected: "loss",
  cancelled: "neutral",
  reclaimed: "neutral",
};

const confirmed = (text: string) => window.confirm(text);

function Actions({ children, error }: { children: ReactNode; error: string | null }) {
  return (
    <>
      <div className="actions">{children}</div>
      {error && <p className="alert loss" role="alert">{error}</p>}
    </>
  );
}

function RequestCard({ r, staff, address }: { r: RequestInfo; staff: boolean; address: string | null }) {
  const { call } = useWallet();
  const { busy, error, run } = useAction();
  const [open, setOpen] = useState(false);
  const id = String(r.id);
  const t = r.task;
  const pending = r.status === "pending";
  const canOpen = !r.hidden || staff;
  const go = (func: string, args: string[], question: string) => () => {
    if (confirmed(question)) void run(() => call(func, args));
  };
  return (
    <div className="card">
      <div className="request-row">
        <div className="stack tight grow">
          <span className="small muted mono">
            REQUEST #{r.id} · {t.format === "text" ? "" : `${t.format} · `}{kindLabel(t.kind)} · {t.category}
          </span>
          <span className="strong">{t.question}</span>
          <span className="small muted">
            by <span className="mono">{shortAddress(t.requester)}</span> · reward <span className="mono">{gnot(r.reward)}</span>
            {r.reports > 0 && <> · <span className="loss-text">{r.reports} {r.reports === 1 ? "report" : "reports"}</span></>}
            {r.decidedBy && (
              <>
                {" "}· {r.status === "approved" || r.status === "reclaimed" ? "approved" : "rejected"} by <span className="mono">{shortAddress(r.decidedBy)}</span>
                {r.spam ? " as spam" : ""}
              </>
            )}
          </span>
        </div>
        <div className="actions">
          {r.hidden && <Pill tone="loss">Hidden</Pill>}
          <Pill tone={STATUS_TONE[r.status] ?? "neutral"}>{r.status}</Pill>
          {r.caseID > 0 && (
            <Link className="button small-button" href={`/cases/${r.caseID}`}>
              Case {caseLabel(r.caseID)}
            </Link>
          )}
          <button type="button" className="button small-button" disabled={!canOpen} aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "Hide task" : r.hidden && !staff ? "Hidden" : "Show task"}
          </button>
        </div>
      </div>
      {open && canOpen && (
        <div className="request-body">
          <PromptCard task={t} />
          <Answers task={t} picked={null} canPick={false} onPick={() => undefined} />
          <Guidelines task={t} />
          <Rubric text={t.rubric} />
          {r.hidden && <p className="alert warning">Reported and hidden from the public queue. Only staff can open it.</p>}
        </div>
      )}
      {pending && (
        <div className="request-body">
          {staff && (
            <Actions error={error}>
              <button type="button" className="button primary" disabled={busy} onClick={go("Approve", [id], `Approve request #${r.id}? It becomes a case and the jury is drawn later.`)}>
                Approve
              </button>
              <span className="small muted grow">
                Approving costs you about 0.6 to 1 GNOT in storage (paid by the approver, not refunded). Rejecting costs about{" "}
                {gnot(SMALL_TX_UGNOT)}.
              </span>
              <button type="button" className="button" disabled={busy} onClick={go("Reject", [id, "false"], `Reject request #${r.id}? The reward and the deposit go back to the requester.`)}>
                Reject
              </button>
              <button type="button" className="button" disabled={busy} onClick={go("Reject", [id, "true"], `Reject request #${r.id} as spam? The requester gets everything back except the ${gnot(SPAM_FEE_UGNOT)} spam fee.`)}>
                Reject as spam ({gnot(SPAM_FEE_UGNOT)} fee)
              </button>
              {(r.reports > 0 || r.hidden) && (
                <button type="button" className="button" disabled={busy} onClick={go("Hide", [id, r.hidden ? "false" : "true"], r.hidden ? `Show request #${r.id} in the public queue again?` : `Hide request #${r.id} from the public queue?`)}>
                  {r.hidden ? "Unhide" : "Hide"}
                </button>
              )}
            </Actions>
          )}
          {address && address !== t.requester && (
            <Actions error={staff ? null : error}>
              <button type="button" className="button" disabled={busy} onClick={go("Report", [id], `Report request #${r.id} as unsafe, spam or containing personal data? You can report a request once.`)}>
                Report this task
              </button>
              <span className="small muted">Reports tell the owner to look closer. They do not remove anything by themselves.</span>
            </Actions>
          )}
        </div>
      )}
    </div>
  );
}

function OwnerPanel({ moderators, drawers, fees }: { moderators: string[]; drawers: { address: string; anchor: string }[]; fees: number }) {
  const { call } = useWallet();
  const { busy, error, run, setError } = useAction();
  const [mod, setMod] = useState("");
  const [drawer, setDrawer] = useState("");
  const [anchor, setAnchor] = useState("");
  const replacing = drawers.some((d) => d.address === drawer);
  const full = drawers.length >= MAX_DRAWERS && !replacing;
  const act = (func: string, args: string[], question: string) => () => {
    if (confirmed(question)) void run(() => call(func, args));
  };
  return (
    <section className="section" aria-label="Owner">
      <h2>Owner</h2>
      <div className="grid two">
        <div className="card panel">
          <span className="label">Moderators</span>
          <span className="small muted">A moderator can approve, reject and hide requests. Nothing else: no funds, drawers or settings.</span>
          {moderators.length === 0 && <span className="small muted">No moderators.</span>}
          {moderators.map((m) => (
            <div className="field-row" key={m}>
              <span className="mono small">{m}</span>
              <button type="button" className="button small-button" disabled={busy} onClick={act("RemoveModerator", [m], `Remove moderator ${shortAddress(m)}?`)}>
                Remove
              </button>
            </div>
          ))}
          <input className="mono" aria-label="Moderator address" placeholder="g1…" value={mod} onChange={(e) => { setMod(e.target.value.trim()); setError(null); }} />
          <button type="button" className="button" disabled={busy || !isAddress(mod)} onClick={act("AddModerator", [mod], `Make ${mod} a moderator?`)}>
            Add moderator
          </button>
        </div>
        <div className="card panel">
          <span className="label">Drawers (at most {MAX_DRAWERS})</span>
          <span className="small muted">Only a drawer can draw a jury. Each one has the anchor of its own secret chain.</span>
          {drawers.length === 0 && <span className="small muted">No drawer: no jury can be drawn.</span>}
          {drawers.map((d) => (
            <div className="stack tight" key={d.address}>
              <div className="field-row">
                <span className="mono small">{shortAddress(d.address)}</span>
                <button type="button" className="button small-button" disabled={busy} onClick={act("RemoveDrawer", [d.address], `Remove drawer ${shortAddress(d.address)}?`)}>
                  Remove
                </button>
              </div>
              <span className="mono small muted hash">anchor {d.anchor}</span>
            </div>
          ))}
          <input className="mono" aria-label="Drawer address" placeholder="Drawer address g1…" value={drawer} onChange={(e) => setDrawer(e.target.value.trim())} />
          <input className="mono" aria-label="Anchor" placeholder="Anchor: 64 hex characters" value={anchor} onChange={(e) => setAnchor(e.target.value.trim().toLowerCase())} />
          <button type="button" className="button" disabled={busy || !isAddress(drawer) || !isSha256(anchor) || full} onClick={act("SetDrawer", [drawer, anchor], `${replacing ? "Replace the anchor of" : "Register"} drawer ${shortAddress(drawer)}?`)}>
            {replacing ? "Replace anchor" : "Register drawer"}
          </button>
          {full && <span className="small muted">{MAX_DRAWERS} drawers are registered. Remove one first.</span>}
        </div>
      </div>
      <div className="card panel">
        <span className="label">Spam fees</span>
        <span>
          <span className="mono">{gnot(fees)}</span> kept from spam rejections.
        </span>
        <div className="actions">
          <button type="button" className="button" disabled={busy || fees === 0} onClick={act("TakeFees", [], `Send ${gnot(fees)} of spam fees to the owner?`)}>
            Take the fees
          </button>
        </div>
      </div>
      {error && <p className="alert loss" role="alert">{error}</p>}
    </section>
  );
}

export function ReviewPage() {
  const { address, version } = useWallet();
  const [status, setStatus] = useState<RequestStatus | "">("pending");
  const [page, setPage] = useState(0);
  const query = useQuery(`review:${status}:${page}`, async () => {
    const [list, owner, moderators] = await Promise.all([getRequests(status, page * PAGE, PAGE + 1), getOwner(), getModerators()]);
    const isOwner = !!address && address === owner;
    const [drawers, fees] = isOwner ? await Promise.all([getDrawers(), getFeesHeld()]) : [[], 0];
    return { list, owner, moderators, drawers, fees };
  }, 12_000, version);
  return (
    <>
      <PageHeader
        title="Pending review"
        intro="Tasks people have posted. The owner or a moderator approves a task before any rater sees it. Anyone can read the queue and report a task."
      />
      <div className="filters" role="group" aria-label="Filter by status">
        {(["", ...REQUEST_STATUSES] as const).map((s) => (
          <button key={s || "all"} type="button" className={status === s ? "button on" : "button"} aria-pressed={status === s} onClick={() => { setStatus(s); setPage(0); }}>
            {s === "" ? "All" : s[0].toUpperCase() + s.slice(1)}
          </button>
        ))}
      </div>
      <Loadable query={query} isEmpty={(d) => d.list.length === 0 && page === 0} empty={<span className="muted">No {status || ""} requests yet.</span>}>
        {(d) => {
          const staff = !!address && (address === d.owner || d.moderators.includes(address));
          return (
            <>
              {!staff && <span className="small muted">You can read everything here{address ? "" : " (connect Adena to report a task)"}. Only the owner and moderators can approve or reject.</span>}
              <section className="section" aria-label="Requests">
                {d.list.slice(0, PAGE).map((r) => (
                  <RequestCard key={r.id} r={r} staff={staff} address={address} />
                ))}
                {d.list.length === 0 && <span className="muted">Nothing on this page.</span>}
              </section>
              <div className="pager">
                <button type="button" className="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Newer</button>
                <button type="button" className="button" disabled={d.list.length <= PAGE} onClick={() => setPage(page + 1)}>Older</button>
              </div>
              {address && address === d.owner && <OwnerPanel moderators={d.moderators} drawers={d.drawers} fees={d.fees} />}
            </>
          );
        }}
      </Loadable>
      <Footer />
    </>
  );
}
