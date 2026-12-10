"use client";

// How a task is shown to raters, requesters and reviewers: text, a chat as speech
// bubbles, or images with a check of their hash. Nothing here injects HTML: every
// value is text, and an image address is used only when it is https.
import { useEffect, useState, type ReactNode } from "react";
import type { TaskInfo } from "@/lib/chain/types";
import { shortAddress } from "@/lib/format";
import { isHttps, verifyImage, type Verification } from "@/lib/image";
import { isRank, orderOf, rankSize, rankText, voteOfOrder } from "@/lib/rank";
import { parseChat } from "@/lib/post/chat";
import { Pill } from "./ui";

/** A case no vote can be cast on (a request still under review) shows no vote buttons. */
const voting = (task: TaskInfo) => task.case.phase === "commit";

export const hasTwoImages = (task: TaskInfo) => task.format === "image" && task.imageBURL !== "";

export function PostedBy({ task }: { task: TaskInfo }) {
  if (!task.requester) return <span className="small muted">Public task posted by the realm owner. No client data.</span>;
  return (
    <span className="small muted">
      Posted by <span className="mono">{shortAddress(task.requester)}</span>
      {task.approver ? (
        <>
          {" "}
          · approved by <span className="mono">{shortAddress(task.approver)}</span>
        </>
      ) : (
        " · waiting for review"
      )}
      . Raters see only what is written here.
    </span>
  );
}

export function Conversation({ prompt }: { prompt: string }) {
  const turns = parseChat(prompt);
  if (turns.length === 0) return <p className="prompt">{prompt}</p>;
  return (
    <ol className="chat" aria-label="Conversation">
      {turns.map((t, i) => (
        <li key={i} className={t.role === "user" ? "bubble user" : "bubble assistant"}>
          <span className="bubble-who">{t.role === "user" ? "User" : "Assistant"}</span>
          {t.text}
        </li>
      ))}
    </ol>
  );
}

/** One image, checked against the hash on chain in the reader's own browser. */
export function ImageFigure({ url, sha, label }: { url: string; sha: string; label: string }) {
  const key = `${url}|${sha}`;
  const [result, setResult] = useState<{ key: string; v: Verification } | null>(null);
  useEffect(() => {
    let live = true;
    void verifyImage(url, sha).then((v) => live && setResult({ key, v }));
    return () => {
      live = false;
    };
  }, [url, sha, key]);
  const check = result?.key === key ? result.v : null;
  return (
    <figure className="figure">
      {isHttps(url) ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={url} alt={label} loading="lazy" referrerPolicy="no-referrer" />
      ) : (
        <div className="alert warning">This image address is not https, so it is not shown.</div>
      )}
      {check === null && <span className="small muted">Checking the image against its hash…</span>}
      {check?.state === "verified" && <Pill tone="success">Image verified</Pill>}
      {check?.state === "mismatch" && (
        <p className="alert loss" role="alert">
          <strong>The image does not match its on-chain hash.</strong> It was changed or replaced after the task was posted. Do not
          trust it. Only AI judges can abstain, so a human juror who doubts the image can only vote or skip the case and risk the
          stake: weigh that before you commit.
        </p>
      )}
      {check?.state === "unchecked" && (
        <p className="alert warning">
          Could not check this image in your browser ({check.detail}). The host may not allow it. The hash on chain is below.
        </p>
      )}
      <span className="small muted mono hash">sha256 {sha}</span>
    </figure>
  );
}

/** The prompt, a chat as bubbles, or a single image above its captions. */
export function PromptCard({ task, footer }: { task: TaskInfo; footer?: ReactNode }) {
  const chat = task.format === "chat";
  return (
    <div className={chat ? "card panel pinned" : "card panel"}>
      <span className="label">{chat ? "Conversation" : "Prompt"}</span>
      {chat ? <Conversation prompt={task.prompt} /> : <p className="prompt">{task.prompt}</p>}
      {task.format === "image" && !hasTwoImages(task) && task.imageAURL && (
        <ImageFigure url={task.imageAURL} sha={task.imageASha} label="The image to judge" />
      )}
      {footer ?? <PostedBy task={task} />}
    </div>
  );
}

export function Answers({
  task,
  picked,
  canPick,
  onPick,
}: {
  task: TaskInfo;
  picked: number | null;
  canPick: boolean;
  onPick: (vote: number) => void;
}) {
  const two = hasTwoImages(task);
  if (isRank(task.kind)) return <RankAnswers task={task} picked={picked} canPick={canPick} onPick={onPick} />;
  const noun = task.format === "chat" ? "Reply" : two ? "Image" : task.format === "image" ? "Caption" : "Answer";
  if (task.kind === "score") {
    return (
      <div className="card panel">
        <span className="answer-name">{task.format === "chat" ? "Final reply" : task.format === "image" ? "What to score" : "Answer"}</span>
        <p className="answer">{task.answerA}</p>
        {task.case.phase === "final" && task.case.ruling > 0 && <span className="pill success">Jury score: {task.case.ruling}</span>}
        <div className="scores" role="group" aria-label="Your score" hidden={!voting(task)}>
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              className={picked === n ? "button choose on" : "button choose"}
              aria-pressed={picked === n}
              disabled={!canPick}
              onClick={() => onPick(n)}
            >
              {n}
            </button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="grid two">
      {(
        [
          ["A", task.answerA, 1, task.imageAURL, task.imageASha],
          ["B", task.answerB, 2, task.imageBURL, task.imageBSha],
        ] as const
      ).map(([key, text, vote, url, sha]) => (
        <div key={key} className={picked === vote ? "card panel picked" : "card panel"}>
          <div className="answer-head">
            <span className="answer-name">
              {noun} {key}
            </span>
            {picked === vote && <span className="pill solid">Your pick</span>}
            {task.case.phase === "final" && task.case.ruling === vote && <span className="pill success">Jury ruling</span>}
          </div>
          {two && <ImageFigure url={url} sha={sha} label={`Image ${key}`} />}
          {text && <p className="answer">{text}</p>}
          {voting(task) && (
            <button
              type="button"
              className={picked === vote ? "button choose on" : "button choose"}
              aria-pressed={picked === vote}
              disabled={!canPick}
              onClick={() => onPick(Number(vote))}
            >
              Choose {key}
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

/** A ranking: the juror clicks the answers best first. A complete ordering is one vote number; an incomplete one is 0. */
function RankAnswers({ task, picked, canPick, onPick }: { task: TaskInfo; picked: number | null; canPick: boolean; onPick: (vote: number) => void }) {
  const k = rankSize(task.kind);
  const texts = [task.answerA, task.answerB, task.answerC, task.answerD].slice(0, k);
  const [order, setOrder] = useState<number[]>(() => (picked ? (orderOf(k, picked) ?? []) : []));
  const final = task.case.phase === "final" ? orderOf(k, task.case.ruling) : null;
  const choose = (i: number) => {
    // Clicking an answer already in the order takes it and every later one out again.
    const at = order.indexOf(i);
    const next = at >= 0 ? order.slice(0, at) : [...order, i];
    setOrder(next);
    onPick(next.length === k ? voteOfOrder(next) : 0);
  };
  return (
    <div className="stack">
      {voting(task) && (
        <span className="small muted">
          Click the answers in order, best first. Click an answer again to take it out. {order.length}/{k} chosen
          {order.length === k ? `: ${rankText(k, voteOfOrder(order))}` : ""}.
        </span>
      )}
      <div className="grid two">
        {texts.map((text, i) => {
          const place = order.indexOf(i);
          return (
            <div key={i} className={place >= 0 ? "card panel picked" : "card panel"}>
              <div className="answer-head">
                <span className="answer-name">Answer {"ABCD"[i]}</span>
                {place >= 0 && <span className="pill solid">Your #{place + 1}</span>}
                {final && <span className="pill success">Jury #{final.indexOf(i) + 1}</span>}
              </div>
              <p className="answer">{text}</p>
              {voting(task) && (
                <button type="button" className={place >= 0 ? "button choose on" : "button choose"} aria-pressed={place >= 0} disabled={!canPick} onClick={() => choose(i)}>
                  {place >= 0 ? `Your #${place + 1}: take out` : `Rank ${"ABCD"[i]}`}
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** The project's guidelines, above the rubric. They are public on chain. */
export function Guidelines({ task }: { task: TaskInfo }) {
  if (!task.guidelines && !task.projectTitle) return null;
  return (
    <div className="card panel">
      <span className="label">Project guidelines{task.projectTitle ? `: ${task.projectTitle}` : ""}</span>
      {task.guidelines && <p className="answer">{task.guidelines}</p>}
    </div>
  );
}

/** The rubric as the bullet list raters see. */
export function Rubric({ text }: { text: string }) {
  return (
    <div className="card panel">
      <span className="label">Rubric</span>
      <ul className="rubric">
        {text.split(/\n+|(?<=[.?])\s+(?=[A-Z0-9])/).map((line, i) => (
          <li key={i}>{line}</li>
        ))}
      </ul>
    </div>
  );
}
