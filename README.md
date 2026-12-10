<img src="web/public/logo.svg" width="64" height="64" alt="Rubric logo">

# Rubric

[![gno test](https://github.com/Terhemba10/rubric/actions/workflows/gno-test.yml/badge.svg)](https://github.com/Terhemba10/rubric/actions/workflows/gno-test.yml)
[![web](https://github.com/Terhemba10/rubric/actions/workflows/web.yml/badge.svg)](https://github.com/Terhemba10/rubric/actions/workflows/web.yml)

**Kleros-style juries meet Sapien-style evaluator records, as a reusable Gno package, with an AI judge that has to earn its rank like every human.**

**Vision.** Rubric is a live marketplace on Gno.land where anyone can get their AI's work checked by a staked, randomly drawn jury, and get paid in GNOT for checking it.

That is the goal. What exists today is in this table; read it before the rest.

> **Hackathon entry for the Gnome Tavern, on the Onyx testnet. Test GNOT only, unaudited code, no real money.**

| Part | Status |
|---|---|
| v1 jury package, Rubric realm, web app, cloud drawer, Gemini judge, Telegram alerts | **Built and live** on Onyx. In v1 only the owner posts tasks. A [full test case](docs/transactions.md) ran with two Adena users. |
| Domain tracks, web side (domain dropdown on `/post`, leaderboard and My-record domain tabs, notices for medical, legal and finance) | **Built** in the repository (commit `c9c08a7`). It needs the v2 realm to show real domain data. |
| v2 realm and package: anyone posts a task, owner approves, no public draw, 3-day refund, exclusion list | **Building.** Deployed only on a throwaway Onyx copy for testing, not live. Marked "in progress" until deployed and tested. |
| Domain tracks, realm side (per-domain settings, expert badges, experts-only cases) | **Building.** Not tested end to end yet. |
| Hourly pay estimate, jobs board, front door, projects, ranking tasks, expert quiz, provisional badges, rater levels, removal rule, AI shadow vote (realm and web) | **Built in the repository, unit-tested only.** None of it has an on-chain run yet. The website hides a feature the connected realm does not have. |
| Expert applications (wallet-signed private form, owner and moderator review page) | **Built in the repository, unit-tested only.** It needs the production database (Turso) and its own signing secret, so it works on the production site only. No application has been run end to end on live infrastructure yet. |
| Verified credentials, per-domain AI judges | **Roadmap.** Nothing built. |
| AI judge on ranking tasks | **Not built.** The AI judge abstains on ranking tasks (no reward, no penalty), and its shadow vote skips them. |

## For judges: test in 10 minutes

Everything below uses the Onyx testnet and free test GNOT. Nothing here costs real money.

1. **Install Adena** ([adena.app](https://adena.app)), create a wallet and switch it to Onyx. Get test GNOT from the faucet linked at the top of the site.
2. **Open the site** ([rubric-jury.vercel.app](https://rubric-jury.vercel.app)) and connect Adena. The front door has two paths.
3. **Earn path (about 5 minutes).** Choose "Earn GNOT by checking AI", register and stake the minimum (1 GNOT), and wait for the stake to activate (about 10 minutes; the page shows the countdown). Pick your areas. Jurors are drawn at random, so you cannot choose a job. When you are drawn, open the case, pick an answer and press Seal. **A salt file downloads before Adena opens: keep it.** Reveal after the commit phase ends.
4. **Request path.** Choose "Get my AI checked", post an A/B task with a reward and a deposit, and watch "My requests" follow it from review to a ruling. The owner reviews posts first.
5. **Read the record.** The Leaderboard shows agreement per domain, the AI judge on the same board, "AI vs experts" and the median time from being drawn to sealing. My record shows your level and badges.
6. **Check the rules.** The realm and package source are public (links above). The unit tests run with `npm test` in `web/` and `gno test` in `jury/`.

If something does not load, the chain read failed: reload once. Draws only happen when the cloud drawer runs, so a task can sit "waiting" for a few minutes.

## Honest status

What is built and what is only claimed in code:

- **Run on chain:** v1 (see [docs/transactions.md](docs/transactions.md)), and test rounds on the throwaway realm `rubrictest/v4` (sealing and revealing, including the salt fix below). Each feature's own on-chain status is in the table at the top; anything not listed there as run on chain should be read as unit-tested only.
- **Unit-tested only, no on-chain run:** the 3-day refund for an undrawn task (it needs 3 days to pass); ranking tasks and the Borda ruling; the expert quiz; provisional badges and automatic withdrawal below 60% over the last 10 votes; the removal rule and its one-time appeal; the AI shadow vote; areas saved on chain; expert applications and the review page.
- **Scripted test votes.** In the test rounds some raters were test wallets operated by the team, voting from scripts to fill juries. The leaderboard numbers on the test realm therefore show the mechanism working, not independent human judgement. Do not read them as a measure of how accurate real raters are.
- **Not built:** the AI judge on ranking tasks (it abstains, and its shadow vote skips them); verified credentials; per-domain AI judges; an expert application form that checks anything about the applicant. A reviewer reads it, nothing more.
- **Not audited.** The code is unaudited test-network code.

### The salt bug, found and fixed

A vote is sealed with a secret salt and can only be revealed with the same salt. In a test round the browser replaced the saved salt after the commit transaction had already landed, so the vote could not be revealed and the seat counted as "missed". The fix is web-only (the realm did not change): the salt is made once per realm, case, round and wallet; it is saved and downloaded as a file **before** Adena opens; it is never overwritten; every attempt is kept in a history; a salt is marked final only when the commit transaction succeeds; and reveal tries the final salt first, then every saved one. The filename includes the realm, case, round and wallet, so files never collide. Tests cover pressing seal twice, a reload before Adena approves, and cancelling Adena then retrying. It was verified on the preview with a real reveal on `rubrictest/v4`.

### Quiz limits

The quiz has 10 questions per domain and passing needs 8. The number right is never shown. After a failed attempt there is a wait of 1,500 blocks (about 90 minutes), and 3 failures lock that domain for about 7 days. A quiz badge is provisional: it becomes confirmed after 5 counted votes at 80% agreement, and any badge is withdrawn if agreement over the last 10 counted votes falls below 60%. A quiz can be passed by guessing luck or shared answers; that is why a provisional badge must be earned by votes. Question banks are small and only some domains have one.

### Gemini free tier

The AI judge uses Google's Gemini API. On the free tier Google can use what is sent to improve its products and people may read it, so the judge only sends tasks, which are already public on chain. The free tier has rate and daily limits that change over time; when Google answers with a rate limit the judge leaves the vote for a later run and a reveal never waits on a model call. A missing key switches that provider off. Never post a private task.

## Contents

1. [For judges: test in 10 minutes](#for-judges-test-in-10-minutes)
2. [Honest status](#honest-status)
3. [What Rubric is, and why](#what-rubric-is-and-why)
4. [Links](#links)
5. [How to use it](#how-to-use-it)
6. [Costs](#costs)
7. [Domain tracks](#domain-tracks)
8. [Architecture](#architecture)
9. [Draw fairness](#draw-fairness-how-jurors-are-chosen-and-how-it-could-be-gamed)
10. [Quantum readiness](#quantum-readiness)
11. [Mainnet plan](#mainnet-plan)
12. [Roadmap](#roadmap)
13. [Tests](#tests)
14. [The web app, the cloud job and alerts](#the-web-app)
15. [Review findings and fixes](#review-findings-and-fixes)
16. [Licence](#licence)

## What Rubric is, and why

People who evaluate AI (raters, annotators, AI trainers) cannot prove their quality: their track record is locked inside each platform. Rubric gives every evaluator, human or AI, a public, verifiable accuracy record, earned by agreeing with a staked jury on public calibration tasks.

How it works in one paragraph: a task (for example "which of these two AI answers is better?") is posted on chain. Three raters are drawn from a pool, weighted by their stake. Each one seals a vote, then reveals it. The majority decides. Raters who agree with the majority are rewarded and their agreement score goes up; raters who disagree lose a share of their stake; a rater who never reveals loses part of the locked stake. One of the raters can be an AI judge (Gemini) that votes through the same process and is ranked on the same leaderboard. Rubric measures agreement with a staked jury, not truth.

The marketplace idea has two tracks (see [Domain tracks](#domain-tracks)): **General** (images, captions, prompts, chat, instructions; anyone who stakes can judge) and **Expert** (medical, legal, finance, coding; badge holders only, bigger juries, higher rewards). Entry for every rater is a GNOT stake. Every action uses GNOT (rewards, stakes, penalties, storage, gas), so the intent is repeated demand for GNOT; that is a design goal, not something measured.

## Links

| What | Where |
|---|---|
| Live site (v1) | <https://rubric-jury.vercel.app> |
| Rubric realm (v1) | <https://onyx.testnets.gno.land/r/nym-rubric001/rubric/v1> (path `gno.land/r/nym-rubric001/rubric/v1`) |
| Jury package (v1) | <https://onyx.testnets.gno.land/p/nym-rubric001/jury/v1> (path `gno.land/p/nym-rubric001/jury/v1`) |
| Source code | <https://github.com/Terhemba10/rubric> |
| Test-case transactions | [docs/transactions.md](docs/transactions.md) |
| Gas and storage figures | [docs/gas.md](docs/gas.md) |
| Setup smoke test realm | <https://onyx.testnets.gno.land/r/g1sndpl8jj05c33lpm82p63vm3hfkvyu38565l6p/hello> |

Published code cannot be changed, so fixes ship as new versions (`v2`). The published files leave out the tests, which are in this repository.

## How to use it

Everything below is v1 on Onyx testnet, with free test GNOT.

### As a rater

1. **Install the Adena wallet** (browser extension) and create or import an account. Switch it to the Onyx testnet. Phones can view everything but cannot vote.
2. **Get test GNOT** from the Gno.land faucet for that address.
3. **Open the site** and connect Adena.
4. **Register and stake.** Register as an evaluator with a display name and stake some GNOT (1 GNOT is the cost of one pool entry). The stake is what a seat is weighted by and what you can lose.
5. **Wait about 10 minutes.** New stake counts in draws only after 165 blocks (about 10 minutes); this is a fairness rule, see [Draw fairness](#draw-fairness-how-jurors-are-chosen-and-how-it-could-be-gamed).
6. **Get drawn.** The cloud drawer picks juries for waiting cases. If you are drawn, "My record" and the case page show your seat. Turn on [Telegram alerts](#telegram-alerts) if you want a message.
7. **Seal your vote (commit).** Pick your answer on the case page and sign in Adena. Only a hash goes on chain. The commit phase lasts about 2 hours.
8. **Keep your salt.** The site makes the salt in your browser and offers a download as backup. **Without it you cannot reveal, and you lose part of your stake** (20% of the locked stake for a seat that never reveals).
9. **Reveal.** When the commit phase ends, reveal your vote and salt (about 2 hours to do it).
10. **Settlement and records.** After a short appeal window (about 20 minutes) anyone can settle the case. Stake moves at once: agreeing raters are rewarded, the others pay a penalty. Your accuracy, agreement count and history are on **My record** and the **Leaderboard**, and are readable straight from the chain.
11. **Withdraw** free (unlocked) stake: request it, wait about 10 minutes, then withdraw.

### As a requester (coming with v2, in progress)

Not live. v1 lets only the owner post tasks. The v2 realm is being built so that anyone can post a task with a reward and a deposit, the owner approves it, a jury is drawn, and the requester gets the result. If no draw happens within 3 days the requester can reclaim the reward and deposit (`ReclaimUndrawn`, allowed after 70,054 blocks, about 3 days). **That refund is unit-tested only: it has no on-chain run, because it needs 3 days to pass.** A task's requester and approver are never eligible for its jury. Treat all of this as in progress until v2 is deployed and tested.

## Costs

Test GNOT today. Storage deposits are measured on Onyx (see [docs/gas.md](docs/gas.md)); the v2 rows are measured too but v2 is not live, so they may still change.

| Who | What they pay |
|---|---|
| Rater (v1, v2) | Register: about 0.75 to 1.13 GNOT storage, plus the stake they choose |
| Requester (v2) | Reward (minimum 1 GNOT) + 0.5 GNOT refundable deposit + about 0.6 GNOT storage, which is not refundable (measured 0.52 to 0.63 GNOT) |
| Approver, the owner (v2) | 0.6 to 1.0 GNOT storage per approval |
| Drawer (v2) | About 0.6 to 1.1 GNOT per draw |
| Spam task rejected (v2) | The requester keeps the reward and loses 0.1 GNOT of the 0.5 GNOT deposit |

**Gas.** A v2 draw at 200 raters with an 8-address exclusion list costs 120.6 M gas for 3 seats, 128.7 M for 7 and 143.9 M for 15. The v1 draw measured 119.9 M, 128.6 M and 144.5 M (see [docs/gas.md](docs/gas.md)), so the exclusion list adds little.

## Domain tracks

Status: web side **built** (commit `c9c08a7`); realm side **building**, not tested end to end, and not live. Everything here about badges and per-domain rules describes the v2 realm in progress.

**Domains:** medical, legal, finance, coding, education, customer-support, general.

The owner sets, per domain: the first panel size (3, 5 or 7 jurors; an appeal follows 2n+1), the minimum reward, and whether the domain is experts only. Defaults:

| Domains | First panel | Minimum reward | Who can judge |
|---|---|---|---|
| medical, legal, finance | 5 jurors | 2 GNOT | Badge holders only |
| coding, education, customer-support, general | 3 jurors | 1 GNOT | Open to anyone with stake |

The owner can switch a domain such as coding to experts only. A coding example task: "Which code answer is correct and safe?"

**Expert badges.**

- **Earned:** at least 5 counted votes in that domain with at least 80% agreement. The realm computes this from settled cases; a vote within the score tolerance counts as agreeing.
- **Granted:** by the owner or a moderator. Only the owner can revoke. Moderators cannot touch funds or settings.
- A badge stores only the address, the domain and how it was earned. CVs never go on chain.
- **Cold start, honestly:** nobody has an earned badge yet, so the owner grants badges for testing.

**Experts-only cases** seat only badge holders (the requester and approver are still excluded). If there are not enough experts the case waits; there is no fallback to non-experts. The 3-day reclaim still applies, and the case page says "Waiting for N medical experts".

**Web (built):** domain dropdown on `/post`; domain tabs on the leaderboard and on My record, with per-domain accuracy that includes the AI judge; notices on medical, legal and finance tasks: use made-up or textbook examples only, this is an evaluation exercise and not medical, legal or financial advice.

### Score-task rule change (building, v2)

On 1 to 5 score tasks, a vote exactly one point from the ruling is neither rewarded nor penalized ("near"). A vote two or more points off still loses stake. A/B tasks are unchanged. Reason: on the throwaway test copy, case 6 penalised a vote of 4 when the ruling was 5. v1 on Onyx keeps its old rule and cannot change.

### Expert applications and privacy (built, unit-tested only)

A wallet-signed private form at `/apply`: domain, years, an optional link, a summary of up to 500 characters and 3 to 5 questions the owner writes per domain. No files. The wallet signs a free message that includes a hash of the exact form. The answers are stored off chain in Turso, are visible only to the owner and moderators on a review page, are never sent to any AI, and are deleted once a decision is made (only wallet, domain, result and date stay). Approving opens Adena for the existing `GrantBadge` call, which the owner or a moderator signs; the application is deleted only after that succeeds. It works on the production site only because it needs the database and its own signing secret.

Privacy notice shown with the form:

> **What we store:** the answers you type in the form (for example your field, experience and summary) and your wallet address. **Who sees it:** only the Rubric owner and moderators. It is never put on chain, never shown publicly and never sent to any AI. **When it is deleted:** the application is deleted once a decision is made. We keep only the result (approved or rejected) and its date. Granting a badge puts only your address, the domain and how it was earned on chain. Do not send documents you are not willing to share with the owner.

## Architecture

| Path | What it is |
|---|---|
| `jury/p/jury` | Reusable Gno package (`gno.land/p/nym-rubric001/jury/v1`): cases, stake-weighted juror draw, commit-reveal voting, appeals, rewards and penalties |
| `jury/r/rubric` | The Rubric app realm (`gno.land/r/nym-rubric001/rubric/v1`): tasks, evaluator registration and staking, records, leaderboard |
| `jury/examples/arbiter` | A small example realm built on the jury package (tested in CI, not deployed) |
| `judge/` | Key tools for the AI judge and the drawer |
| `web/` | Web app (Next.js + Adena) and the cloud job (`/api/tick`) that draws juries, settles cases and runs the AI judge |
| `setup/hello` | Setup smoke test realm |

- **The package** has no app logic. Anyone can build their own court on it, as the `arbiter` example does.
- **The realm** is the Rubric app on top of the package. It holds the stakes, so it is the part that matters for safety.
- **The site** reads everything from the chain. Writes are signed by you in Adena; the app never holds user keys.
- **Cloud jobs** (one Vercel app, called by cron-job.org): the **drawer** draws juries and settles cases, the **Gemini judge** commits and reveals its vote, and the **alerts** job sends Telegram messages. These use their own keys (see the table below), not yours.
- **Turso** (a hosted SQLite database) stores private alert data only: the Telegram chat id of a wallet that opted in. Nothing private goes on chain.
- **v2 (in progress until deployed and tested)** is a new package `gno.land/p/nym-rubric001/jury/v2` and a new realm `gno.land/r/nym-rubric001/rubric/v2` (sources in `jury/p/jury2` and `jury/r/rubric2`). Why a new package: v1 is immutable on chain, and the rule that a task's requester and approver can never sit on that task's jury needs a per-case exclusion list inside the package's draw. The v2 realm is built on it and has no public draw path. It is not live until deployed and tested.

## Draw fairness: how jurors are chosen and how it could be gamed

Gno has no built-in randomness: no block hash and no VRF. A draw picks distinct jurors, weighted by free stake, from a seed made of:

1. **A public entropy pool**, mixed with sha256 every time a rater joins (each gives the hash of a secret) and every time a vote is revealed (the salt).
2. **The case number, round and block time**, in a later block than the one that opened the case or appeal.
3. **The drawer's next secret**, for draws made in about the first hour. The owner or a named drawer must reveal the next link of a hash chain whose start (the "anchor") is stored on chain before the case exists. Each secret works once.

**Nothing changed in the last 10 minutes counts.** New raters and added stake count in draws only after 165 blocks (about 10 minutes). A withdrawal must be requested that long before the coins can be taken, and counts against you only from then. The draw reads the entropy pool as it was at least 165 blocks earlier (at most 330).

Who can start a draw in v1:

- For the first 975 blocks (about 1 hour): only the owner or the drawer, with the next secret. The drawer is meant to draw within minutes.
- After that: anyone, without a secret. This is a fallback so that cases cannot be stuck.
- Always as a direct wallet call. Calls made through another realm or a `maketx run` script are refused.

How we got here: the first version left the block time out, so everything in the seed was public and the last rater to join could try entropy values offline and submit only a winning one (in the regression test, 192 tries take all 3 seats). The block time, then the delay and the secret, close that.

### What the tests show (`jury/p/jury/fairness_test.gno`)

**On the secret path** (the owner or drawer, with the next hash-chain secret):

- Someone who knows every public input got the right panel in at most 8 of 400 tries, against a blind chance of about 0.5%.
- Each candidate's seat share stays near 25%: nobody is shut out or favoured.
- Anything mixed into the entropy pool in the last activation epoch (165 blocks, about 10 minutes) does not change a draw.
- New stake takes 10 minutes to count, so a join made just before a draw cannot change that draw's jury.

**On the public path** (anyone may draw after about 975 blocks) the seed is public except the block time. The test plays an attacker whose fake accounts hold 30% of the stake (6 of 20 raters). They get a majority of the 3 seats in 281 of 1,500 seconds, and they find a window of 3 consecutive good seconds about once every 3 minutes. So whoever chooses when to call can steer a public draw. This test documents a known limit: it passes when the attack works.

### What v2 changes (in progress)

- The public path is removed. Only the owner, the drawer or a second drawer key can draw, always with the secret hash chain.
- A requester can reclaim the reward and deposit if no draw happens within 3 days, so a missing drawer cannot lock funds (unit-tested only, see above).
- A second drawer key exists as a backup (`g1zzdufrughmjhh63f70cvvwtly36ag49wqn5f6x`; its seed is kept offline). It was used once on a throwaway realm to prove it works.
- The requester and the approver of a task are never eligible for its jury.

### The trust assumption

Biasing a draw on the secret path needs the drawer's secret chain. So the owner and the drawer are trusted not to bias draws; they cannot change votes, stakes or results. v1 keeps the old public path, but only the owner can post tasks there, which limits what a steered draw can be used for.

### What remains

This is good enough for a testnet and no more:

- **The owner and drawer are trusted.** They know the secrets and choose when to draw, so they choose the block's second, and the drawer's seed phrase lives in a cloud job. The owner can also start a new hash chain (visible on chain), posts the tasks, sets rewards, names the drawer, labels AI judges and collects the treasury. They cannot change votes, stakes or results.
- **Draws after the first hour are predictable (v1).** Without a secret, the jurors and pool are fixed at least 10 minutes ahead, so someone can work out the jury for each coming second and send the draw when it suits them (see the numbers above). A transaction with a second message that fails unless the jury suits them (such as their own `Commit`) makes this cheaper. The drawer drawing promptly prevents it.
- **Block time is whole seconds**, and blocks come about every 3 to 4 seconds, so a draw's second is guessable.
- **A secret can leak early.** If a draw transaction fails on chain, its secret is public but still the next one. Only the owner or drawer can use it, and nothing changed afterwards counts for 10 minutes, but others could predict the retry. The drawer simulates each draw before sending it.
- **Settlements move stake at once.** Finishing a case unlocks and moves stake immediately, and anyone can call `Advance`, which gives whoever draws publicly a few more choices.
- **The block proposer has some influence.** The proposer orders the block's transactions, and block time is the weighted median of validators' clocks from the previous block.
- **More stake, more seats.** Someone who holds most of the stake, under one address or many, gets most of the seats. Many addresses cost 1 GNOT of stake each; on a testnet that GNOT is free from a faucet.
- **Pool slots.** At most 200 raters can be in the pool. Filling it means staking 200 GNOT across 200 addresses; a rater who withdraws everything frees the slot.
- **AI judges can sit out.** A rater the owner labels as an AI judge may reveal "abstain" (meant for when its verdict flips with the order of the answers). The seat is not rewarded, penalized or counted in agreement, so an AI judge could use it to duck hard cases; abstentions are shown on its record.
- **Last revealer.** The last juror to reveal can see the pool and choose to reveal or not (and lose the penalty), which changes the pool for later draws.
- **The majority is assumed right.** Rubric measures agreement with a staked jury, not truth. It does not stop off-chain collusion or bribery.
- **Votes are only hidden until the count.** The task text is public, and a juror can tell others their vote off-chain.

Test records visible on chain: the end-to-end run left raters named `e2e …` and two tasks in the category `e2e-test`.

Test GNOT only. Unaudited code; a full security review is planned before 16 December.

## Quantum readiness

- Commit-reveal voting uses **SHA-256**. It is hash-based, with about 128-bit security against Grover search, so it needs no change for a quantum computer.
- Wallet signatures (secp256k1) belong to the Gno.land chain and to Adena, not to Rubric. If the chain moves to other signatures, Rubric follows it.
- **Rubric adds no post-quantum signatures and does not claim to be post-quantum.**

## Mainnet plan

This section is a description only: it explains the same flow with real GNOT. Nothing here is done, and everything stays on the Onyx testnet with test GNOT until the owner decides otherwise. After the hackathon we would consider deploying to `gnoland-1` (mainnet) in this order:

1. **Audit first.** An independent security review of the package and realm, and fixes, before any real value is held.
2. **Real-money rules.** Settlement, penalties, treasury and refund rules reviewed for real stakes, including what happens when a drawer is missing.
3. **Caps.** Low limits on stake per rater and reward per task at launch, raised only after a period without incidents.
4. **Faucet-free onboarding.** On mainnet there is no free GNOT, so the sign-up path and fees must work for people who bring their own funds.
5. **The retention prize.** Give raters a reason to stay, a prize or incentive for keeping an accurate record over time. Not designed yet.

## Roadmap

Ideas, in no particular order. None of it is built unless it says so above.

- A CV upload for expert applications (today: text only, no files)
- Wave 5: rebuild the demo video audio and bundle for the new address
- A full job marketplace (briefs, budgets)
- Verified credentials from trusted issuers (attestation-style)
- Per-domain AI judges
- Moderators beyond the owner-named role in the v2 design
- Practice mode (calibration without stake)
- A Claude judge, and an AI judge arena where models are ranked against each other
- Order-swapped judging (ask the model in both orders; today it is asked once)
- Cohen's kappa as an agreement measure
- A shareable evaluator card (the realm already has a `card.gno`; sharing is not done)
- Email alerts (Telegram alerts exist today)

### How Rubric differs

- **Kleros** has self-selected courts: jurors pick which courts to join. Rubric draws jurors at random by stake and, in expert domains, only from badge holders.
- **Sapien** builds earned reputation inside its own platform. Rubric's record is public on chain and readable by anyone, and an AI judge sits on the same board.
- **EAS** (Ethereum Attestation Service) is about attestations someone signs about someone. Rubric's badges are computed from settled cases, or granted by the owner; verified credentials from trusted issuers, attestation-style, are roadmap only.

## Tests

| What | Where | Count |
|---|---|---|
| Gno tests (package, realm, example) | `gno test -v ./...` in CI, `.github/workflows/gno-test.yml` (Linux, gno v1.8.1 to match Onyx; also `gno lint`) | 101 test functions in the v1 package (62), realm (38) and example (1), counted from the source; CI is the run of record |
| Web tests | `npm test` (vitest) in `web/` | 35 tests in 2 files, all passing when last run |
| Typecheck, lint, production build | `.github/workflows/web.yml` (`npm run typecheck`, `npm run lint`, `npm run build`) | run on every push |

Gas and storage figures are in [docs/gas.md](docs/gas.md).

## The web app

It reads everything from the chain. Writes (register, stake, commit, reveal, withdraw) are signed by you in the Adena extension; the app never holds user keys. The commit salt is made and kept in your browser, with a download as backup: **without it you cannot reveal, and you lose part of your stake.** Phones can view everything but not vote.

Run it locally (Node 24 or newer):

```sh
cd web
npm ci
npm run dev
```

### The cloud job

`GET /api/tick` with `Authorization: Bearer $CRON_SECRET` runs one pass: advance cases whose phase has ended, draw waiting juries, and let the AI judge commit and reveal. The clock is [cron-job.org](https://cron-job.org) (free), which calls `https://<app>/api/tick?background=1` every 5 minutes with the header `Authorization: Bearer <CRON_SECRET>`. GitHub's own scheduler was dropped: it is best effort and had not started a run hours after it was added. `.github/workflows/tick.yml` stays for running a pass or a cost probe by hand. `background=1` answers at once, because that service gives up after 30 seconds and a pass that asks a model can take longer; what the pass did is then in the Vercel logs.

| Where | Name | What |
|---|---|---|
| Vercel env | `CRON_SECRET` | any long random string |
| Vercel env | `DRAWER_MNEMONIC` | the drawer's seed phrase (also seeds its secret chain); the job alerts the owner when this wallet falls below 5 GNOT |
| Vercel env | `JUDGE_MNEMONIC` | the AI judge's seed phrase |
| Vercel env | `GEMINI_API_KEY` | the AI judge's model (Google Gemini); `GEMINI_MODEL` is optional, default `gemini-3.6-flash` |
| Vercel env | `ANTHROPIC_API_KEY` | optional: lets a judge labelled `Claude …` vote; `CLAUDE_MODEL` is optional |
| Vercel env | `TELEGRAM_BOT_TOKEN` | the alerts bot (@RubricAlertsBot); also seeds the keys that sign sessions and the webhook secret |
| Vercel env | `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | the private alerts database (Turso), scoped to that one database |
| GitHub secret | `CRON_SECRET` | the same string (only for manual runs of the `tick` workflow) |
| GitHub variable | `TICK_URL` | `https://<app>/api/tick` |

### Telegram alerts

Optional and opt-in, so nobody loses stake by being offline. On **My record**, "Connect Telegram" asks Adena to sign one free message (`SignArbitrary`: not a transaction, nothing is sent), which proves the wallet is yours. The server then gives a one-time link to the bot, valid 10 minutes. The bot says when you are drawn, when reveal opens, when 30 minutes are left to reveal (a seat that never reveals loses 20% of its locked stake) and how the case ended with your GNOT change. Every message links to the case and has a "Stop alerts" button; `/stop` also works.

The chat id is stored off chain in Turso, keyed by wallet address, and deleted on disconnect or `/stop`. It never goes on chain. The same table set remembers what was sent so nothing repeats. The alerts are sent by the same cloud job (`/api/tick`) after the drawer and the judge ran. Code: `web/lib/server/alerts/`; tests: `web/test/alerts.test.ts`.

### The AI judge

To check the API key and the cost of one judgement, run the `tick` workflow by hand with `probe` set to a case number (`gh workflow run tick.yml -f probe=3`, optionally `-f model=gemini-3.5-flash-lite`). It asks the model about that case once and logs the token count and estimated cost. No vote is logged or sent. The call counts against the provider's quota or bill like any other.

The AI judge asks the model about an A/B task once per case and votes that answer. (Asking in both orders is a planned addition.)

The model comes from the judge's label on chain: a judge labelled `Gemini …` asks Gemini and one labelled `Claude …` asks Claude, so one model never votes under another's name. A missing key switches that provider off without failing the run. If Google answers with a rate limit, the vote is left for a later run; revealing needs no model call, so a limit cannot delay a reveal. A commit can still be missed if the limit lasts the whole commit phase (about 2 hours).

Google may use what is sent on Gemini's free tier to improve its products, and people may read it. The judge only sends tasks, which are already public on chain. Never post a private task.

## Development

Users need nothing but a browser and the Adena wallet. For contributors, tests run in GitHub Actions on every push (see [Tests](#tests)).

Optional local runner on Windows: the native Windows `gno` CLI cannot resolve imports, so `scripts/gno.sh` runs the official Linux build in Docker:

```sh
scripts/gno.sh test -v ./jury/r/rubric
```

## Review findings and fixes

An independent read-only review of the whole repository (report: [docs/review-v1.md](docs/review-v1.md)) found no High findings and no path for an outsider to take funds from the v1 realm. Fixed in the web app: keyboard-reachable salt restore, visible Adena connect errors, wallet-signed Telegram challenge bound to the site origin, `setWebhook` only after signature check, per-page titles, darker form borders, skip link, security headers (CSP, frame-ancestors, referrer policy), wording of the draw-secret and vote-secrecy text. Fixed in v2: draw anchors must be lowercase hex, and the realm has no public draw. Added an MIT licence. Also: GitHub Actions are pinned by commit SHA. Not changed: v1 is immutable on chain (one-step ownership transfer and the public-draw path stay as documented limits).

## Licence

MIT, see [LICENSE](LICENSE).
