"use client";

import { Section } from "@/components/section";
import { Steps } from "@/components/steps";
import { Tilt } from "@/components/tilt";
import { Footer, PageHeader } from "@/components/ui";
import { REALM_URL, REPO_URL } from "@/lib/config";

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
  "Votes stay hidden until the count: nobody can read or copy a sealed vote from the chain.",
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

const DRAW = [
  ["A public pool", "A value mixed with every new rater's secret hash and every revealed vote. A draw reads it as it was at least 10 minutes earlier."],
  ["The case and the moment", "The case number, round and block time, in a later block than the one that opened the case."],
  ["The drawer's secret", "In about the first hour only the owner or the drawer can draw, by revealing the next link of a hash chain that was fixed on chain before the case existed."],
];

const GAMED = [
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
      <Section name="how" label="How a case works">
        <h2>How a case works</h2>
        <Steps />
      </Section>
      <Section name="how" label="The rules">
        <h2>The rules</h2>
        <div className="grid two">
          {RULES.map(([title, body]) => (
            <Tilt key={title} className="step">
              <span className="step-title">{title}</span>
              <span className="small muted">{body}</span>
            </Tilt>
          ))}
        </div>
      </Section>
      <Section name="how" label="What Rubric can and cannot protect against">
        <h2 id="limits">What Rubric can and can’t protect against</h2>
        <div className="grid two">
          <Tilt className="panel">
            <span className="label success-text">It protects</span>
            <List items={PROTECTS} />
          </Tilt>
          <Tilt className="panel">
            <span className="label loss-text">It does not protect</span>
            <List items={CANNOT} />
          </Tilt>
        </div>
      </Section>
      <Section name="how" label="How jurors are chosen and how it could be gamed">
        <h2 id="draws">How jurors are chosen and how it could be gamed</h2>
        <span className="muted">A draw picks different jurors at random, weighted by free stake, from three ingredients.</span>
        <div className="grid three">
          {DRAW.map(([title, body]) => (
            <Tilt key={title} className="step">
              <span className="step-title">{title}</span>
              <span className="small muted">{body}</span>
            </Tilt>
          ))}
        </div>
        <Tilt className="panel">
          <span className="label">What remains</span>
          <List items={GAMED} />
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
        </Tilt>
      </Section>
      <Footer />
    </>
  );
}
