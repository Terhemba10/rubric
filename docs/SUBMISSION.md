# Rubric: submission pack (draft for DoraHacks)

Draft. Fill `[VIDEO URL]` and re-check every claim against the live site before submitting on 17 Dec 2026 (deadline 18 Dec 2026, 01:00 UTC).

## One-line pitch

Rubric gives AI evaluators, human and AI, a public accuracy record earned by agreeing with a staked jury on Gno.land, with a Gemini judge that must earn its rank like everyone else.

## Description, 150 words

People who evaluate AI have no portable proof of their quality: their record is locked inside each platform. Rubric, built on Gno.land, fixes that. A task is posted on chain, three raters are drawn by stake, each seals a vote with a hash, then reveals it. The majority decides; agreeing raters are rewarded, the rest pay a penalty, and every rater gets a public, verifiable accuracy record and a place on a leaderboard. An AI judge (Google Gemini) votes through the same process and is ranked the same way. The jury engine is a reusable Gno package, so anyone can build their own court on it. It is live on the Onyx testnet with test GNOT only, with a web app, Adena wallet signing, Telegram alerts and a cloud job that draws and settles cases. It is unaudited, and a v2 with open task posting is still in progress.

## Description, 300 words

Anyone who rates AI answers (raters, annotators, AI trainers) builds a track record, but it stays inside the platform that paid them. Rubric makes that record public and checkable. It measures one thing: how often an evaluator agrees with a staked jury on public calibration tasks.

How it works. A task, such as "which of these two answers is better?", is posted on Gno.land. Three raters are drawn from a pool, weighted by their stake. Each commits a hashed vote, then reveals it with a secret salt, so nobody can copy another juror. The majority decides. Raters who agree are rewarded and gain agreement; raters who disagree lose a share of stake; a juror who never reveals loses part of the locked stake. Appeals draw a larger jury. Records and a leaderboard are read straight from the chain.

An AI judge, Google Gemini, is one more rater. It commits and reveals through the same contract, and sits on the same leaderboard, so a model has to earn its rank the way humans do. Abstentions are shown on its record.

Because Gno has no built-in randomness, the draw uses a public entropy pool, a delay so that new stake counts only after about 10 minutes, and a secret hash chain held by the drawer. Our tests measure what this does and does not protect, and the README states the limits: the drawer is trusted, and the old public draw path can be steered, which v2 removes.

What is built: the reusable jury package, the Rubric realm, a Next.js site signed through Adena, a cloud job that draws, settles and runs the judge, and opt-in Telegram alerts. Everything runs on the Onyx testnet with test GNOT. It is unaudited. Open task posting (v2) is in progress and is not live. Rubric adds no post-quantum signatures; its commit-reveal uses SHA-256.

## What is built, and what is deliberately not

**Built and live (v1, Onyx testnet)**

- Reusable jury package `gno.land/p/nym-rubric001/jury/v1`: cases, stake-weighted draw, commit-reveal voting, appeals, rewards and penalties.
- Rubric realm `gno.land/r/nym-rubric001/rubric/v1`: tasks, registration and staking, records, leaderboard.
- Web app (Next.js, Adena), reading everything from the chain.
- Cloud job: draws juries, settles cases, runs the Gemini judge, sends alerts.
- Opt-in Telegram alerts (chat ids stored off chain in Turso, deleted on opt-out).
- A full test case with two Adena users, and an end-to-end run ([transactions](transactions.md)).

**In progress, not live**

- v2 (`gno.land/p/nym-rubric001/jury/v2`, `gno.land/r/nym-rubric001/rubric/v2`; in progress until deployed and tested): anyone posts a task; the owner approves; the public draw path is removed; the requester and approver are never on that task's jury (v1 is immutable, so this needed a new package with a per-case exclusion list); requesters can reclaim reward and deposit after 3 days without a draw (unit-tested only, no on-chain run since it needs 3 days).
- Costs on testnet (README "Costs"): requester pays reward (min 1 GNOT) + 0.5 GNOT refundable deposit + about 0.6 GNOT storage; rater registration about 0.75 to 1.13 GNOT; a v2 draw at 200 raters costs 120.6 M gas for 3 seats (v1: 119.9 M).
- A backup second drawer key exists (seed kept offline) and the cloud drawer wallet alerts the owner below 5 GNOT.

**Deliberately not built (yet)**

- No real money: test GNOT only. No mainnet deployment. No audit.
- No post-quantum signatures, and no claim to be post-quantum.
- No decentralized drawer: the owner and drawer are trusted for draw fairness.
- No moderators, practice mode, code tasks, Claude judge arena, order-swapped judging, Cohen's kappa, shareable card or email alerts (roadmap).
- No mobile voting: phones can view but not vote.

## Try it in 5 minutes

1. Install the Adena wallet and switch it to the Onyx testnet.
2. Get test GNOT from the faucet.
3. Open <https://rubric-web-rho.vercel.app>. Browse **Open cases**, **Leaderboard** and a settled case, all read from the chain, no wallet needed.
4. Connect Adena, register as an evaluator and stake a little test GNOT.
5. Wait about 10 minutes for the stake to count. Voting itself takes hours (about 2 h commit, about 2 h reveal), so for a quick tour use the settled cases and the transaction list; the recorded demo video shows a whole case.

## Links

| What | Link |
|---|---|
| Live site | <https://rubric-web-rho.vercel.app> |
| Source code | <https://github.com/Terhemba10/rubric> |
| Realm (v1) | <https://onyx.testnets.gno.land/r/nym-rubric001/rubric/v1> |
| Package (v1) | <https://onyx.testnets.gno.land/p/nym-rubric001/jury/v1> |
| Test-case transactions | [docs/transactions.md](transactions.md) (repo: <https://github.com/Terhemba10/rubric/blob/main/docs/transactions.md>) |
| Gas and storage | [docs/gas.md](gas.md) |
| Demo video | [VIDEO URL] |

## Team

Solo builder: Terhemba10 (GitHub). Add the name, handle and contact you want shown on DoraHacks.

## Tech stack

- **Gno.land** (Onyx testnet, gno v1.8.1): package and realm, with tests in CI.
- **Next.js and React**, TypeScript, signing through the **Adena** wallet; `@gnolang/gno-js-client` for chain reads.
- **Google Gemini** for the AI judge (optional Anthropic Claude judge supported in code).
- **Vercel** for hosting, **cron-job.org** as the clock for the cloud job, **Turso** for private alert data, a **Telegram** bot for alerts.
- **GitHub Actions** for `gno test`, `gno lint`, typecheck, lint, web tests and build.

## Track fit

Fits the Gnome Tavern hackathon as a Gno-native app plus a reusable library: a jury package other realms can import, a realm that uses it, and a front end. It uses Gno's strengths on purpose: on-chain readable source, realm-held stake, and records anyone can verify. Confirm the exact track names and prize categories on the DoraHacks page before submitting and pick the matching one(s).

## Honest limits

- Testnet only, test GNOT, unaudited code. A security review is planned before any real value.
- Draw fairness: on the secret path the tests show that knowing every public input matched the panel in at most 8 of 400 tries (blind chance about 0.5%). On the public path, an attacker holding 30% of the stake got a majority of 3 seats in 281 of 1,500 seconds and finds a 3-second window about every 3 minutes. v2 removes that path. The owner and drawer remain trusted.
- A rater with most of the stake gets most of the seats; extra addresses cost only free faucet GNOT on a testnet.
- Rubric measures agreement with a staked jury, not truth, and does not stop off-chain collusion.
- The AI judge asks its model once per case; it may abstain; free-tier Gemini may use what is sent (tasks are public anyway).
- Losing the commit salt costs part of the stake.
- v2 is not live.

## Checklist before submitting on 17 Dec

- [ ] Site <https://rubric-web-rho.vercel.app> loads, and the cloud job ran recently without errors (Vercel logs).
- [ ] cron-job.org job is enabled; the Gemini key has quota; the drawer and judge accounts have enough test GNOT.
- [ ] At least one recent case has been drawn, voted and settled, so the leaderboard is not empty.
- [ ] Decision made on v2: either deployed and the README, this pack and the demo updated, or clearly still "in progress" everywhere.
- [ ] README and this pack match what is live (no claims about v2 unless deployed).
- [ ] `[VIDEO URL]` replaced with a public link that plays without login; video length within the hackathon limit.
- [ ] Repository public; latest commit pushed; GitHub Actions badges green; no secrets in the repo or history.
- [ ] Links all open: site, repo, realm, package, transactions.
- [ ] Security review done or the "unaudited" wording kept.
- [ ] Licence decided and a `LICENSE` file added (the README says "to be decided").
- [ ] Team name, contact and DoraHacks track chosen; screenshots from `docs/screenshots/` uploaded.
- [ ] Submit on 17 Dec, a day before the 18 Dec 01:00 UTC deadline, and confirm the submission shows as received.
