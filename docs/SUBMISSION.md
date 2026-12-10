# Rubric: submission pack (draft for DoraHacks)

Draft. Fill `coming (link added before submission)` and re-check every claim against the live site before submitting on 17 Dec 2026 (deadline 18 Dec 2026, 01:00 UTC).

## One-line pitch

Rubric is a marketplace on Gno.land where anyone can get their AI's work checked by a staked, randomly drawn jury, and get paid in GNOT for checking it. (Live on the Onyx testnet with test GNOT; unaudited.)

## Description, 150 words

Rubric is a marketplace on Gno.land: anyone gets their AI's work checked by a staked, randomly drawn jury, and gets paid in GNOT for checking it. Each juror seals a hashed vote, then reveals it; the majority decides, agreeing raters earn, others lose stake, and everyone gets a public accuracy record. A Google Gemini judge votes the same way and is ranked on the same leaderboard. The jury engine is a reusable Gno package. Live on the Onyx testnet (test GNOT only): the v2 realm and package, a web app with Adena signing, a cloud drawer, Telegram alerts, open task posting with owner and moderator review, and General and Expert domains. Some features are unit-tested only; v1 history and the build journey are in the README. Unaudited.

## Description, 300 words

Anyone who rates AI answers builds a track record that stays inside the platform that paid them. Rubric makes it public and checkable: it measures how often an evaluator agrees with a staked jury.

The vision is a live marketplace on Gno.land where anyone gets their AI's work checked by a staked, randomly drawn jury and gets paid in GNOT for checking it. Every action costs GNOT (rewards, stakes, penalties, storage, gas), so the intent is repeated demand for it.

How it works. A task is posted on chain. Three raters are drawn by stake. Each commits a hashed vote, then reveals it with a secret salt, so nobody can copy another juror. The majority decides: agreeing raters are rewarded, disagreeing raters lose a share of stake, a juror who never reveals loses part of the locked stake. Appeals draw a larger jury. Records and a leaderboard are read from the chain. An AI judge (Google Gemini) is one more rater on the same leaderboard.

Two tracks are planned: General (images, captions, prompts, chat; anyone who stakes) and Expert (medical, legal, finance, coding; badge holders only, bigger juries, higher rewards). Badges are earned (5 counted votes, 80% agreement) or granted by the owner; CVs never go on chain.

Gno has no built-in randomness, so the draw mixes a public entropy pool, a 10-minute delay before new stake counts, and the drawer's secret hash chain. Our tests show what that protects, and the README states the limits: the drawer is trusted.

Status, honestly. Live (Onyx testnet, test GNOT): v2 package and realm launched 10 Dec 2026, web app at rubric-jury.vercel.app, cloud drawer, one Gemini judge, Telegram alerts; v1 (cases 1 to 11) stays as history. Unit-tested only, no on-chain run: the 3-day refund, appeal-juror draws, suspension appeal, auto-revoke, ranking tasks, quiz, shadow vote, expert applications. Roadmap: hidden gold questions, AI interview, credentials. Some test jurors are scripted wallets run by the builder. Unaudited; no real money.

## What is built, and what is deliberately not

**Built and run on chain (Onyx testnet)**

- Reusable jury package `gno.land/p/nym-rubric001/jury/v2` (v1 is kept as history): cases, stake-weighted draw with a secret hash chain, commit-reveal voting, appeals, rewards and penalties, per-case exclusion list.
- Rubric realm `gno.land/r/nym-rubric001/rubric/v2`: posted tasks with escrow, owner and moderator review, domains and expert badges, near rule for scores, no public draw. v1 realm: cases 1 to 11 ([transactions](transactions.md)).
- Web app (Next.js, Adena), cloud drawer, Gemini judge, opt-in Telegram alerts, RPC health pool with an outage banner, and the salt fix verified with a real reveal.

**Built, unit-tested only (no on-chain run yet)**

- The 3-day refund for an undrawn task (needs 3 days to pass), appeal-juror draws, suspension appeal, automatic badge revocation, ranking tasks, the quiz with provisional badges, the AI shadow vote, and expert applications (private form in Turso).

**In progress:** `/demo` practice mode with shortened timers on a separate demo realm.

**Deliberately not built (yet)**

- No real money: test GNOT only. No mainnet deployment. No audit.
- No post-quantum signatures, and no claim to be post-quantum.
- No decentralized drawer: the owner and drawer are trusted for draw fairness.
- Roadmap only, nothing built: expert applications (private CV form, off chain), projects, a full job marketplace, verified credentials from trusted issuers, per-domain AI judges.
- No second AI judge or judge arena, order-swapped judging, Cohen's kappa, shareable card or email alerts (roadmap).
- No mobile voting: phones can view but not vote.

## Try it in 5 minutes

1. Install the Adena wallet and switch it to the Onyx testnet.
2. Get test GNOT from the faucet.
3. Open <https://rubric-jury.vercel.app>. Browse **Open cases**, **Leaderboard** and a settled case, all read from the chain, no wallet needed.
4. Connect Adena, register as an evaluator and stake a little test GNOT.
5. Wait about 10 minutes for the stake to count. Voting itself takes hours (about 2 h commit, about 2 h reveal), so for a quick tour use the settled cases and the transaction list; the recorded demo video shows a whole case.

## Links

| What | Link |
|---|---|
| Live site | <https://rubric-jury.vercel.app> |
| Source code | <https://github.com/Terhemba10/rubric> |
| Realm (v2, live) | <https://onyx.testnets.gno.land/r/nym-rubric001/rubric/v2> |
| Realm (v1, history) | <https://onyx.testnets.gno.land/r/nym-rubric001/rubric/v1> |
| Package (v2, live) | <https://onyx.testnets.gno.land/p/nym-rubric001/jury/v2> |
| Package (v1, history) | <https://onyx.testnets.gno.land/p/nym-rubric001/jury/v1> |
| Test-case transactions | [docs/transactions.md](transactions.md) (repo: <https://github.com/Terhemba10/rubric/blob/main/docs/transactions.md>) |
| Gas and storage | [docs/gas.md](gas.md) |
| Demo video | coming (link added before submission) |

## Team

Solo builder: Terhemba10 (GitHub). Add the name, handle and contact you want shown on DoraHacks.

## Tech stack

- **Gno.land** (Onyx testnet, gno v1.8.1): package and realm, with tests in CI.
- **Next.js and React**, TypeScript, signing through the **Adena** wallet; `@gnolang/gno-js-client` for chain reads.
- **Google Gemini** for the AI judge (Gemini only; no Claude judge is used).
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
- Some test jurors are scripted wallets run by the builder, so test leaderboards show the mechanism, not independent human judgement. Rubric does not detect AI use by jurors.

## Checklist before submitting on 17 Dec

- [ ] Site <https://rubric-jury.vercel.app> loads, and the cloud job ran recently without errors (Vercel logs).
- [ ] cron-job.org job is enabled; the Gemini key has quota; the drawer and judge accounts have enough test GNOT.
- [ ] At least one recent case has been drawn, voted and settled, so the leaderboard is not empty.
- [ ] Re-check the README status table against what is live (the v2 realm launched 10 Dec; `/demo` was still in progress when this was written).
- [ ] README and this pack match what is live; unit-tested-only items are still labelled as such.
- [ ] The demo video line ("coming") replaced with a public link that plays without login; video length within the hackathon limit.
- [ ] Repository public; latest commit pushed; GitHub Actions badges green; no secrets in the repo or history.
- [ ] Links all open: site, repo, realm, package, transactions.
- [ ] Security review done or the "unaudited" wording kept.
- [ ] Licence: MIT `LICENSE` file is in the repository; confirm it is the one you want.
- [ ] Team name, contact and DoraHacks track chosen; screenshots from `docs/screenshots/` uploaded.
- [ ] Submit on 17 Dec, a day before the 18 Dec 01:00 UTC deadline, and confirm the submission shows as received.
