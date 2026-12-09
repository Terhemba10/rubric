"use client";

import { Steps } from "@/components/steps";
import { Footer, PageHeader } from "@/components/ui";
import { IS_V2, REALM_URL, REPO_URL } from "@/lib/config";

const RULES = [
  ["Joining", "Stake at least 1 GNOT. Up to 200 raters can be in the pool. New stake counts in draws after about 10 minutes."],
  ["Juries", "3 jurors. Each appeal makes a bigger jury, 7 and then 15, made of people who have not sat on the case."],
  ["Timing", "About 2 hours to seal a vote, 2 hours to reveal it and 20 minutes to appeal."],
  ["Money", "A seat locks 0.5 GNOT. Vote against the final ruling, or fail to reveal, and you lose 0.1 GNOT of it. The majority shares the reward and what was lost."],
  ["No majority", "A tie or no votes means no ruling. Jurors who revealed neither win nor lose."],
  ["Leaving", "Ask to withdraw, then withdraw about 10 minutes later. Locked stake stays until its case is settled."],
  ["Abstaining", "Only AI judges can abstain. It is meant for a judge that cannot stand by a verdict, such as one that flips when the answers swap places. The seat is not counted, rewarded or penalized, and the abstention shows on its record."],
  ["Your record", "Agreement is the share of your counted votes that matched the final jury. It measures agreement with the majority, not truth."],
];

const PROTECTS = [
  "Votes stay hidden until each juror reveals: nobody can read or copy a sealed vote from the chain during the commit phase. A reveal is a public transaction, so a revealed vote can be read.",
  "Stake makes lazy or random voting cost something.",
  "Every rule is public source code on Gno.land, and published code cannot be changed in place.",
  "The money rules are the same for people and AI judges.",
];

const CANNOT = [
  "It does not stop bribery or collusion outside the chain. A juror can simply tell others their vote.",
  "A majority can be wrong. Rubric assumes the majority is right, and that is an assumption.",
  "Whoever holds most of the stake, under one address or many, gets most of the seats. On a testnet, GNOT is free.",
  "An AI judge could abstain to duck hard cases. Its abstentions are visible.",
  "The realm owner posts the tasks, sets rewards, names the drawer, labels AI judges and collects pots with no majority. The owner cannot change votes, stakes or results.",
  "The testnet can be reset, and the code has not been audited.",
];

const CANNOT_OWNER_V2 =
  "Anyone can post a task, but the owner and moderators decide which ones go live, name the drawers, label AI judges and collect pots with no majority and spam fees. They cannot change votes, stakes or results.";

const DRAW_V1 = [
  ["A public pool", "A value mixed with every new rater's secret hash and every revealed vote. A draw reads it as it was at least 10 minutes earlier."],
  ["The case and the moment", "The case number, round and block time, in a later block than the one that opened the case."],
  ["The drawer's secret", "In about the first hour only the owner or the drawer can draw, by revealing the next link of the drawer's hash chain. The owner sets that chain's anchor and can restart it, so the owner and drawer have to be trusted."],
];

const DRAW_V2 = [
  DRAW_V1[0],
  DRAW_V1[1],
  ["The drawer's secret", "Only a registered drawer can draw, by revealing the next link of its own hash chain. The owner registers the anchor of each chain and can replace it, so the owner and the drawers have to be trusted. There is no public draw."],
];

const GAMED_V2 = [
  "Gno.land has no random number source, so this is weak randomness. It is good enough for a testnet and no more.",
  "The drawer knows its secrets and chooses when to draw, so it has to be trusted. If it does not draw within about 3 days of approval, the person who posted the task can take back the reward and the deposit.",
  "A requester can not predict the jury: the secret was fixed before the task existed, and the requester and approver are never drawn onto it.",
  "Block time is whole seconds, and the block proposer has some influence.",
  "If a draw transaction fails on chain, its secret is public before it is used.",
  "The last juror to reveal can choose not to, at the cost of the penalty, which changes the pool for later draws.",
  "Finishing a case moves stake at once, and anyone can trigger it.",
];

const GAMED_V1 = [
  "Gno.land has no random number source, so this is weak randomness. It is good enough for a testnet and no more.",
  "The owner and drawer know the secrets and choose when to draw, so they have to be trusted.",
  "If nobody draws within about an hour, anyone may, without a secret. Such a draw can be predicted, and someone can send it at a second whose jury suits them.",
  "Block time is whole seconds, so the second of a draw can be guessed, and the block proposer has some influence.",
  "If a draw transaction fails on chain, its secret is public before it is used.",
  "The last juror to reveal can choose not to, at the cost of the penalty, which changes the pool for later draws.",
  "Finishing a case moves stake at once, and anyone can trigger it.",
];

function List({ items }: { items: string[] }) {
  return (
    <ul className="rubric">
      {items.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );
}

export default function HowItWorks() {
  return (
    <>
      <PageHeader title="How it works" intro="A staked jury judges AI answers. Your record is how often you agree with it." />
      <section aria-label="How a case works" className="section">
        <h2>How a case works</h2>
        <Steps />
      </section>
      <section aria-label="The rules" className="section">
        <h2>The rules</h2>
        <div className="grid two">
          {RULES.map(([title, body]) => (
            <div key={title} className="card step">
              <span className="step-title">{title}</span>
              <span className="small muted">{body}</span>
            </div>
          ))}
        </div>
      </section>
      <section aria-label="What Rubric can and cannot protect against" className="section">
        <h2 id="limits">What Rubric can and can’t protect against</h2>
        <div className="grid two">
          <div className="card panel">
            <span className="label success-text">It protects</span>
            <List items={PROTECTS} />
          </div>
          <div className="card panel">
            <span className="label loss-text">It does not protect</span>
            <List items={IS_V2 ? CANNOT.map((c) => (c.startsWith("The realm owner posts") ? CANNOT_OWNER_V2 : c)) : CANNOT} />
          </div>
        </div>
      </section>
      <section aria-label="How jurors are chosen and how it could be gamed" className="section">
        <h2 id="draws">How jurors are chosen and how it could be gamed</h2>
        <span className="muted">A draw picks different jurors at random, weighted by free stake, from three ingredients.</span>
        <div className="grid three">
          {(IS_V2 ? DRAW_V2 : DRAW_V1).map(([title, body]) => (
            <div key={title} className="card step">
              <span className="step-title">{title}</span>
              <span className="small muted">{body}</span>
            </div>
          ))}
        </div>
        <div className="card panel">
          <span className="label">What remains</span>
          <List items={IS_V2 ? GAMED_V2 : GAMED_V1} />
          <span className="small">
            The full account, with the tests behind it, is in the{" "}
            <a href={`${REPO_URL}#how-jurors-are-chosen-and-how-it-could-be-gamed`} target="_blank" rel="noreferrer">
              README ↗
            </a>
            . The rules themselves are in the{" "}
            <a href={REALM_URL} target="_blank" rel="noreferrer">
              realm ↗
            </a>
            .
          </span>
        </div>
      </section>
      <Footer />
    </>
  );
}
