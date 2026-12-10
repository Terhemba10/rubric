"use client";

import { useChainDown } from "./chain-banner";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { getDomainSettings, getProjectsOf, getRequestCount, getRequests } from "@/lib/chain/reads";
import { DEPOSIT_UGNOT, POST_STORAGE_UGNOT, RECLAIM_BLOCKS, SPAM_FEE_UGNOT } from "@/lib/config";
import { gnot, roughly } from "@/lib/format";
import { fetchImage, MAX_IMAGE_BYTES, type ImageFetch } from "@/lib/image";
import { formatChat, type Turn } from "@/lib/post/chat";
import {
  byteLength,
  EMPTY_FORM,
  imageURLProblem,
  LIMITS,
  parseGnot,
  postArgs,
  shapeOf,
  OFFERED_TYPES,
  RANK4_NOTE,
  isRankType,
  postFunc,
  totalUgnot,
  validatePost,
  type PostForm as Form,
} from "@/lib/post/validate";
import { DOMAINS, domainLabel, domainOf, EXPERT_ONLY_NOTE, isSensitive, SENSITIVE_BANNER, SENSITIVE_NOTICE, settingOf, type DomainSetting } from "@/lib/domains";
import { HOURLY_NOTE, hourlyRate, hourlyText, MINUTES, minRewardFor } from "@/lib/front-door";
import type { ProjectInfo } from "@/lib/chain/types";
import { withRetry } from "@/lib/client/useQuery";
import { Conversation } from "./task-view";
import { WalletButton } from "./ui";
import { useAction } from "./use-action";
import { useWallet } from "./wallet";

function Counter({ value, max }: { value: string; max: number }) {
  const n = byteLength(value);
  return <span className={n > max ? "counter over" : "counter"}>{n} / {max} bytes</span>;
}

function Field({ label, hint, error, counter, children }: { label: string; hint?: string; error?: string; counter?: ReactNode; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field-row">
        <span className="small strong">{label}</span>
        {counter}
      </span>
      {children}
      {hint && !error && <span className="small muted">{hint}</span>}
      {error && <span className="field-error" role="alert">{error}</span>}
    </label>
  );
}

/** An https image address. The page fetches the file itself, hashes it and shows it. */
function ImageField({
  label,
  url,
  sha,
  error,
  onUrl,
  onSha,
}: {
  label: string;
  url: string;
  sha: string;
  error?: string;
  onUrl: (url: string) => void;
  onSha: (sha: string) => void;
}) {
  const [got, setGot] = useState<{ url: string; r: ImageFetch } | null>(null);
  useEffect(() => {
    if (imageURLProblem(url)) return;
    let live = true;
    const timer = setTimeout(() => {
      void fetchImage(url).then((r) => {
        if (!live) return;
        setGot({ url, r });
        onSha(r.ok ? r.sha : "");
      });
    }, 500);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // onSha only stores the hash in the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);
  const result = got?.url === url ? got.r : null;
  const valid = !imageURLProblem(url);
  return (
    <div className="stack">
      <Field label={label} hint="Paste a direct https link to a jpeg, png or webp file, at most 4 MB. Use a host that always serves the same bytes (a plain file, not a resizing CDN): if the file differs between viewers, it shows as not matching its hash and the AI judge abstains." error={error}>
        <input className={error ? "mono invalid" : "mono"} value={url} placeholder="https://…" onChange={(e) => onUrl(e.target.value.trim())} />
      </Field>
      {valid && result === null && <span className="small muted">Fetching the image to compute its sha256…</span>}
      {result && !result.ok && (
        <p className="alert warning">
          {result.reason === "blocked"
            ? "Your browser could not read this image. The image host must allow other websites to read it (a CORS header), otherwise its hash cannot be computed here. Use an image host that does, for example a GitHub raw link or your own storage with CORS enabled."
            : result.detail}
        </p>
      )}
      {result?.ok && result.bytes.length > MAX_IMAGE_BYTES && <p className="alert warning">The image is larger than 4 MB.</p>}
      {valid && (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="figure-preview" src={url} alt="Preview" referrerPolicy="no-referrer" style={{ maxWidth: "100%", maxHeight: 280, borderRadius: 10, border: "1px solid var(--border)", alignSelf: "flex-start" }} />
      )}
      <Field label="sha256 of the image (computed for you)">
        <input className="mono" value={sha} readOnly placeholder="filled in once the image is loaded" />
      </Field>
    </div>
  );
}

function TurnEditor({ turns, onChange }: { turns: Turn[]; onChange: (t: Turn[]) => void }) {
  const set = (i: number, patch: Partial<Turn>) => onChange(turns.map((t, j) => (j === i ? { ...t, ...patch } : t)));
  return (
    <div className="stack">
      {turns.map((t, i) => (
        <div className="turn" key={i}>
          <select aria-label={`Turn ${i + 1} speaker`} value={t.role} onChange={(e) => set(i, { role: e.target.value as Turn["role"] })}>
            <option value="user">user</option>
            <option value="assistant">assistant</option>
          </select>
          <textarea aria-label={`Turn ${i + 1} text`} rows={2} value={t.text} onChange={(e) => set(i, { text: e.target.value })} />
          <button type="button" className="button" disabled={turns.length === 1} onClick={() => onChange(turns.filter((_, j) => j !== i))}>
            Remove
          </button>
        </div>
      ))}
      <div className="actions">
        <button type="button" className="button" onClick={() => onChange([...turns, { role: turns.at(-1)?.role === "user" ? "assistant" : "user", text: "" }])}>
          Add a turn
        </button>
      </div>
    </div>
  );
}

export function PostTask() {
  const chainDown = useChainDown();
  const { status, address, call } = useWallet();
  const { busy, error, run } = useAction();
  const [form, setForm] = useState<Form>(EMPTY_FORM);
  const [turns, setTurns] = useState<Turn[]>([{ role: "user", text: "" }]);
  const [agreed, setAgreed] = useState(false);
  const [tried, setTried] = useState(false);
  const [domainSettings, setDomainSettings] = useState<DomainSetting[] | undefined>();
  // Projects exist only in a realm with ranking tasks; a failed read means this realm has neither.
  const [projects, setProjects] = useState<ProjectInfo[] | undefined>();
  useEffect(() => {
    let live = true;
    if (address) getProjectsOf(address).then((p) => live && setProjects(p), () => live && setProjects(undefined));
    return () => { live = false; };
  }, [address]);
  useEffect(() => {
    let live = true;
    withRetry(getDomainSettings).then((s) => live && setDomainSettings(s), () => {});
    return () => { live = false; };
  }, []);
  const [posted, setPosted] = useState<{ id: number | null } | null>(null);

  const shape = shapeOf(form.type);
  const prompt = shape.format === "chat" ? formatChat(turns) : form.prompt;
  const effective: Form = { ...form, prompt };
  const setting = settingOf(domainSettings, form.category);
  const minReward = minRewardFor(setting, form.minutes);
  const hourly = domainSettings?.some((d) => d.minRate !== undefined) ?? false;
  const errors = validatePost(effective, minReward);
  // Picking a domain or a time that raises the minimum lifts the reward to it, so the form never sits below the realm's floor.
  const bumpReward = (category: string, minutes: number): Partial<Form> => {
    const min = minRewardFor(settingOf(domainSettings, category), minutes);
    const current = parseGnot(form.reward);
    return current === null || current < min ? { reward: String(min / 1_000_000) } : {};
  };
  const shown = (k: keyof Form) => (tried ? errors[k] : undefined);
  const set = (patch: Partial<Form>) => setForm((f) => ({ ...f, ...patch }));
  const reward = parseGnot(form.reward);
  const total = reward === null ? null : totalUgnot(reward);

  if (!address) {
    return (
      <div className="card blank">
        <span className="muted">
          {status === "mobile" ? "Posting a task needs desktop Chrome with Adena." : "Connect Adena to post a task."}
        </span>
        {status !== "mobile" && <WalletButton />}
      </div>
    );
  }

  if (posted) {
    return (
      <div className="card panel">
        <h2>{posted.id ? `Request #${posted.id} is posted` : "Your request is posted"}</h2>
        <ul className="rubric">
          <li>The owner or a moderator reviews it first. You can follow it, and cancel it while it is pending, on <Link href="/requests">My requests</Link>.</li>
          <li>If it is rejected, your reward and deposit come back to you. A task rejected as spam keeps {gnot(SPAM_FEE_UGNOT)} of the deposit.</li>
          <li>If it is approved, it becomes a case. Your deposit of {gnot(DEPOSIT_UGNOT)} returns when the jury is drawn.</li>
          <li>If no jury is drawn within about {roughly(RECLAIM_BLOCKS)} of approval, you can reclaim the reward and the deposit.</li>
        </ul>
        <div className="actions">
          <Link className="button primary" href="/requests">My requests</Link>
          <button type="button" className="button" onClick={() => { setPosted(null); setForm(EMPTY_FORM); setTurns([{ role: "user", text: "" }]); setAgreed(false); setTried(false); }}>
            Post another
          </button>
        </div>
      </div>
    );
  }

  const submit = () =>
    run(async () => {
      setTried(true);
      if (Object.keys(errors).length > 0 || total === null) throw new Error("Fix the fields marked in red first.");
      if (!agreed) throw new Error("Confirm the content rules first.");
      await call(postFunc(effective), postArgs(effective, hourly), total);
      // The wallet reply carries no return value: find the request by its owner and question.
      let id: number | null = null;
      try {
        const recent = await getRequests("pending", 0, 10);
        id = recent.find((r) => r.task.requester === address && r.task.question === form.question)?.id ?? (await getRequestCount());
      } catch {
        // the request is posted either way
      }
      setPosted({ id });
    });

  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <section className="card panel" aria-label="Rules">
        <span className="label">Before you post</span>
        <ul className="rubric">
          <li>No personal data: no names, emails, phone numbers, addresses or anything that identifies a person.</li>
          <li>No client or confidential work. Everything here becomes public on the chain.</li>
          <li>Only your own content, or openly licensed content with credit to its author.</li>
          <li>Never use text written by Gemini as the task or its answers.</li>
          <li>The owner reviews every task before a jury sees it. Spam is rejected and costs you {gnot(SPAM_FEE_UGNOT)}.</li>
        </ul>
      </section>

      <section className="card panel" aria-label="Task type">
        <span className="label">Type</span>
        <div className="type-grid" role="radiogroup" aria-label="Task type">
          {OFFERED_TYPES.filter((t) => projects !== undefined || !isRankType(t.id)).map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={form.type === t.id} className={form.type === t.id ? "type-option on" : "type-option"} onClick={() => set({ type: t.id })}>
              {t.label}
              <span className="small">{t.hint}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="card panel" aria-label="Task">
        <Field label="Domain" hint="Raters are matched and ranked by domain." error={shown("category")}>
          <select className={shown("category") ? "invalid" : ""} value={form.category} onChange={(e) => set({ category: e.target.value, ...bumpReward(e.target.value, form.minutes) })}>
            {DOMAINS.map((d) => (
              <option key={d.id} value={d.id}>{d.label}</option>
            ))}
          </select>
        </Field>
        {(setting.panel > 0 || setting.expertOnly) && (
          <p className="small muted">
            {setting.panel > 0 && `${setting.panel} jurors judge this task. `}
            {setting.expertOnly && EXPERT_ONLY_NOTE}
          </p>
        )}
        {isSensitive(form.category) && (
          <div className="stack tight">
            <p className="notice" role="note">{SENSITIVE_NOTICE}</p>
            <div className="label">How the case page will show it</div>
            <p className="banner" role="note">{SENSITIVE_BANNER}</p>
          </div>
        )}
        <Field label="Question" counter={<Counter value={form.question} max={LIMITS.question} />} hint="What raters are asked, in one line." error={shown("question")}>
          <input className={shown("question") ? "invalid" : ""} value={form.question} onChange={(e) => set({ question: e.target.value })} />
        </Field>

        {shape.format === "chat" ? (
          <div className="stack">
            <span className="field-row">
              <span className="small strong">Conversation</span>
              <Counter value={prompt} max={LIMITS.chatPrompt} />
            </span>
            <TurnEditor turns={turns} onChange={setTurns} />
            {shown("prompt") && <span className="field-error" role="alert">{shown("prompt")}</span>}
            {prompt && (
              <div className="stack tight">
                <span className="label">Preview</span>
                <div className="card panel"><Conversation prompt={prompt} /></div>
              </div>
            )}
            <span className="small muted">One turn per line, as the realm stores it: it starts with “user:” and each turn is “user: …” or “assistant: …”.</span>
          </div>
        ) : (
          <Field label={shape.format === "image" ? "Prompt (what the image should show)" : "Prompt"} counter={<Counter value={form.prompt} max={LIMITS.prompt} />} error={shown("prompt")}>
            <textarea className={shown("prompt") ? "invalid" : ""} rows={5} value={form.prompt} onChange={(e) => set({ prompt: e.target.value })} />
          </Field>
        )}

        {shape.images >= 1 && (
          <ImageField label={shape.images === 2 ? "Image A address" : "Image address"} url={form.imageAURL} sha={form.imageASha} error={shown("imageAURL") ?? shown("imageASha")} onUrl={(u) => set({ imageAURL: u, imageASha: "" })} onSha={(h) => set({ imageASha: h })} />
        )}
        {shape.images === 2 && (
          <ImageField label="Image B address" url={form.imageBURL} sha={form.imageBSha} error={shown("imageBURL") ?? shown("imageBSha")} onUrl={(u) => set({ imageBURL: u, imageBSha: "" })} onSha={(h) => set({ imageBSha: h })} />
        )}

        {shape.images === 2 ? (
          <>
            <Field label="Caption A (optional)" counter={<Counter value={form.answerA} max={LIMITS.caption} />} error={shown("answerA")}>
              <input className={shown("answerA") ? "invalid" : ""} value={form.answerA} onChange={(e) => set({ answerA: e.target.value })} />
            </Field>
            <Field label="Caption B (optional)" counter={<Counter value={form.answerB} max={LIMITS.caption} />} error={shown("answerB")}>
              <input className={shown("answerB") ? "invalid" : ""} value={form.answerB} onChange={(e) => set({ answerB: e.target.value })} />
            </Field>
          </>
        ) : (
          <>
            <Field
              label={shape.kind === "ab" ? (shape.format === "image" ? "Caption A" : shape.format === "chat" ? "Reply A" : "Answer A") : shape.format === "image" ? "What raters score (say what to look at)" : shape.format === "chat" ? "The reply to score" : shape.kind === "rank" ? "Answer A" : "Answer"}
              counter={<Counter value={form.answerA} max={LIMITS.answer} />}
              error={shown("answerA")}
            >
              <textarea className={shown("answerA") ? "invalid" : ""} rows={5} value={form.answerA} onChange={(e) => set({ answerA: e.target.value })} />
            </Field>
            {(shape.kind === "ab" || shape.kind === "rank") && (
              <Field label={shape.format === "image" ? "Caption B" : shape.format === "chat" ? "Reply B" : "Answer B"} counter={<Counter value={form.answerB} max={LIMITS.answer} />} error={shown("answerB")}>
                <textarea className={shown("answerB") ? "invalid" : ""} rows={5} value={form.answerB} onChange={(e) => set({ answerB: e.target.value })} />
              </Field>
            )}
          </>
        )}

        {shape.kind === "rank" && (
          <>
            <Field label="Answer C" counter={<Counter value={form.answerC} max={LIMITS.answer} />} error={shown("answerC")}>
              <textarea className={shown("answerC") ? "invalid" : ""} rows={5} value={form.answerC} onChange={(e) => set({ answerC: e.target.value })} />
            </Field>
            {form.type === "text-rank4" && <p className="alert warning" role="note">{RANK4_NOTE}</p>}
            {form.type === "text-rank4" && (
              <Field label="Answer D" counter={<Counter value={form.answerD} max={LIMITS.answer} />} error={shown("answerD")}>
                <textarea className={shown("answerD") ? "invalid" : ""} rows={5} value={form.answerD} onChange={(e) => set({ answerD: e.target.value })} />
              </Field>
            )}
          </>
        )}

        {projects !== undefined && (
          <Field label="Project (optional)" hint="A project adds guidelines that raters see above your rubric. Guidelines are public on chain.">
            <select value={form.projectID} onChange={(e) => set({ projectID: Number(e.target.value) })}>
              <option value={0}>No project</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
            <span className="small muted">Only you can post into your projects. <Link href="/projects">Create or see projects</Link></span>
          </Field>
        )}

        <Field label="Rubric" counter={<Counter value={form.rubric} max={LIMITS.rubric} />} hint="What counts as better. Raters judge only against this." error={shown("rubric")}>
          <textarea className={shown("rubric") ? "invalid" : ""} rows={3} value={form.rubric} onChange={(e) => set({ rubric: e.target.value })} />
        </Field>
      </section>

      <section className="card panel" aria-label="Payment">
        {hourly && (
          <Field label="Estimated minutes per juror" hint="Your own estimate of how long one juror needs. It is not measured." error={shown("minutes")}>
            <select value={form.minutes} onChange={(e) => set({ minutes: Number(e.target.value), ...bumpReward(form.category, Number(e.target.value)) })}>
              {MINUTES.map((m) => (
                <option key={m} value={m}>{m} minutes</option>
              ))}
            </select>
          </Field>
        )}
        <Field label="Jury reward in GNOT" hint={`The reward is shared by the jurors who vote with the final ruling. At least ${minReward / 1_000_000} GNOT for ${domainLabel(domainOf(form.category))}${hourly ? ` and ${form.minutes} minutes` : ""}.`} error={shown("reward")}>
          <input className={shown("reward") ? "mono invalid" : "mono"} inputMode="decimal" value={form.reward} onChange={(e) => set({ reward: e.target.value })} />
        </Field>
        {hourly && setting.panel > 0 && reward !== null && (
          <p className="small" aria-live="polite">
            <strong>{hourlyText(hourlyRate(reward, setting.panel, form.minutes))}</strong> for jurors ({setting.panel} jurors, {form.minutes} minutes each). {HOURLY_NOTE}
          </p>
        )}
        <div className="cost" aria-live="polite">
          <div className="cost-row"><span>Reward</span><span className="mono">{reward === null ? "—" : gnot(reward)}</span></div>
          <div className="cost-row"><span>Deposit (refundable)</span><span className="mono">{gnot(DEPOSIT_UGNOT)}</span></div>
          <div className="cost-row"><span>Storage on the chain (not refunded)</span><span className="mono">about {gnot(POST_STORAGE_UGNOT)}</span></div>
          <div className="cost-row strong"><span>You pay in total</span><span className="mono">{total === null ? "—" : `about ${gnot(total + POST_STORAGE_UGNOT)}`}</span></div>
          <span className="small muted">
            Adena will ask you to approve {total === null ? "the reward plus the deposit" : gnot(total)} (reward and deposit) and then
            takes the storage and a little gas on top. The deposit comes back when the jury is drawn, or at once if the task is
            rejected or cancelled. The reward comes back if the task is rejected, cancelled or never drawn. The storage cost does not.
          </span>
        </div>
        <label className="small" style={{ display: "flex", gap: 8, alignItems: "flex-start" }}>
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} style={{ marginTop: 3 }} />
          <span>I confirm this task has no personal data and no client or confidential work, and that the content is mine or openly licensed with credit.</span>
        </label>
        {error && <p className="alert loss" role="alert">{error}</p>}
        {tried && Object.keys(errors).length > 0 && !error && <p className="alert loss" role="alert">Fix the fields marked in red.</p>}
        <div className="actions">
          <button type="submit" className="button primary" disabled={busy || chainDown}>
            {busy ? "Waiting for Adena…" : `Post task${total === null ? "" : ` · about ${gnot(total + POST_STORAGE_UGNOT)} in total`}`}
          </button>
        </div>
      </section>
    </form>
  );
}
