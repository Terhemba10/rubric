# Rubric: submission pack (draft for DoraHacks)

Draft. Fill `[VIDEO URL]` and re-check every claim against the live site before submitting on 17 Dec 2026 (deadline 18 Dec 2026, 01:00 UTC).

## One-line pitch

Rubric is a live marketplace on Gno.land where anyone can get their AI's work checked by a staked, randomly drawn jury, and get paid in GNOT for checking it. (Goal; today the live part is v1, where only the owner posts tasks. Open posting and expert domains are in progress. Test GNOT only.)

## Description, 150 words

Rubric is a marketplace idea on Gno.land: anyone gets their AI's work checked by a staked, randomly drawn jury, and gets paid in GNOT for checking it. Each juror seals a hashed vote, then reveals it; the majority decides, agreeing raters earn, others lose stake, and everyone gets a public accuracy record. A Google Gemini judge votes the same way and is ranked on the same leaderboard. The jury engine is a reusable Gno package. Live today on the Onyx testnet (test GNOT only): v1 with a web app, Adena signing, Telegram alerts and a cloud job; only the owner posts tasks. In progress: open task posting and expert domains (medical, legal, finance, coding) with badge-only juries. Roadmap: expert applications, projects, credentials. Unaudited.

## Description, 300 words

Anyone who rates AI answers builds a track record that stays inside the platform that paid them. Rubric makes it public and checkable: it measures how often an evaluator agrees with a staked jury.

The vision is a live marketplace on Gno.land where anyone gets their AI's work checked by a staked, randomly drawn jury and gets paid in GNOT for checking it. Every action costs GNOT (rewards, stakes, penalties, storage, gas), so the intent is repeated demand for it.

How it works. A task is posted on chain. Three raters are drawn by stake. Each commits a hashed vote, then reveals it with a secret salt, so nobody can copy another juror. The majority decides: agreeing raters are rewarded, disagreeing raters lose a share of stake, a juror who never reveals loses part of the locked stake. Appeals draw a larger jury. Records and a leaderboard are read from the chain. An AI judge (Google Gemini) is one more rater on the same leaderboard.

Two tracks are planned: General (images, captions, prompts, chat; anyone who stakes) and Expert (medical, legal, finance, coding; badge holders only, bigger juries, higher rewards). Badges are earned (5 counted votes, 80% agreement) or granted by the owner; CVs never go on chain.

Gno has no built-in randomness, so the draw mixes a public entropy pool, a 10-minute delay before new stake counts, and the drawer's secret hash chain. Our tests show what that protects, and the README states the limits: the drawer is trusted.

Status, honestly. Live (Onyx testnet, test GNOT): v1 jury package, realm, web app, cloud job, Telegram alerts; only the owner posts tasks. Built in the repo: domain screens. In progress: open task posting and domains in the realm. Roadmap: expert applications, projects, credentials. Unaudited; no real money.

## What is built, and what is deliberately not

**Built and live (v1, Onyx testnet)**

- Reusable jury package `gno.land/p/nym-rubric001/jury/v1`: cases, stake-weighted draw, commit-reveal voting, appeals, rewards and penalties.
- Rubric realm `gno.land/r/nym-rubric001/rubric/v1`: tasks, registration and staking, records, leaderboard.
- Web app (Next.js, Adena), reading everything from the chain.
- Cloud job: draws juries, settles cases, runs the Gemini judge, sends alerts.
- Opt-in Telegram alerts (chat ids stored off chain in Turso, deleted on opt-out).
- A full test case with two Adena users, and an end-to-end run ([transactions](transactions.md)).

**Built in the repository (web side only)**

- Domain tracks in the web app (commit `c9c08a7`): domain dropdown on `/post`, leaderboard and My-record domain tabs with per-domain accuracy including the AI judge, and made-up-examples-only notices for medical, legal and finance. It needs the v2 realm to show real domain data.

**In progress, not live**

- Domain tracks in the realm: domains (medical, legal, finance, coding, education, customer-support, general), per-domain panel size and minimum reward, expert badges (earned or granted), experts-only cases that wait if there are too few experts. Nobody holds an earned badge yet; the owner grants badges for testing.
- Score-task rule: a vote one point from the ruling is neither rewarded nor penalized; two or more points off still loses stake (v1 keeps its old rule).

- v2 (`gno.land/p/nym-rubric001/jury/v2`, `gno.land/r/nym-rubric001/rubric/v2`; in progress until deployed and tested): anyone posts a task; the owner approves; the public draw path is removed; the requester and approver are never on that task's jury (v1 is immutable, so this needed a new package with a per-case exclusion list); requesters can reclaim reward and deposit after 3 days without a draw (unit-tested only, no on-chain run since it needs 3 days).
- Costs on testnet (README "Costs"): requester pays reward (min 1 GNOT) + 0.5 GNOT refundable deposit + about 0.6 GNOT storage; rater registration about 0.75 to 1.13 GNOT; a v2 draw at 200 raters costs 120.6 M gas for 3 seats (v1: 119.9 M).
- A backup second drawer key exists (seed kept offline) and the cloud drawer wallet alerts the owner below 5 GNOT.

**Deliberately not built (yet)**

- No real money: test GNOT only. No mainnet deployment. No audit.
- No post-quantum signatures, and no claim to be post-quantum.
- No decentralized drawer: the owner and drawer are trusted for draw fairness.
- Roadmap only, nothing built: expert applications (private CV form, off chain), projects, a full job marketplace, verified credentials from trusted issuers, per-domain AI judges.
- No practice mode,  Claude judge arena, order-swapped judging, Cohen's kappa, shareable card or email alerts (roadmap).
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
- [ ] Licence: MIT `LICENSE` file is in the repository; confirm it is the one you want.
- [ ] Team name, contact and DoraHacks track chosen; screenshots from `docs/screenshots/` uploaded.
- [ ] Submit on 17 Dec, a day before the 18 Dec 01:00 UTC deadline, and confirm the submission shows as received.
