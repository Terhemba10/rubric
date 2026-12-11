<img src="web/public/logo.svg" width="64" height="64" alt="Rubric logo">

# Rubric

[![gno test](https://github.com/Terhemba10/rubric/actions/workflows/gno-test.yml/badge.svg)](https://github.com/Terhemba10/rubric/actions/workflows/gno-test.yml)
[![web](https://github.com/Terhemba10/rubric/actions/workflows/web.yml/badge.svg)](https://github.com/Terhemba10/rubric/actions/workflows/web.yml)

> ### For judges
> - **Live site:** <https://rubric-jury.vercel.app>
> - **Demo video (2:13):** <https://youtu.be/K4-qqEyTCJs>
> - **Try it in 10 minutes:** <https://rubric-jury.vercel.app/testers>
> - **Realm on gnoweb:** <https://onyx.testnets.gno.land/r/nym-rubric001/rubric/v2>
> - **GitHub:** <https://github.com/Terhemba10/rubric>
> - Testnet only, test GNOT, unaudited. The real-world test: [Real-world test](#real-world-test-11-dec-2026); the outage story: [Surviving a real outage](#surviving-a-real-outage).

**Rubric is a marketplace on Gno.land where anyone can get their AI's work checked by a staked, randomly drawn jury, and get paid in GNOT for checking it.** A panel is three jurors (five for medical, legal and finance). Jurors seal a vote, reveal it, and the majority decides. Those who agree earn the reward; those who disagree lose part of their stake. Every juror, human or AI, builds a public accuracy record on chain, and a Gemini AI judge sits on the same leaderboard. The jury engine is a reusable Gno package.

- **Live site:** <https://rubric-jury.vercel.app>
- **Realm:** [`gno.land/r/nym-rubric001/rubric/v2`](https://onyx.testnets.gno.land/r/nym-rubric001/rubric/v2) and **package:** [`gno.land/p/nym-rubric001/jury/v2`](https://onyx.testnets.gno.land/p/nym-rubric001/jury/v2), on the Onyx testnet (`onyx-1`)
- **Testing it? Read the [Testers page](docs/TESTERS.md)** and send feedback with the [feedback form](https://github.com/Terhemba10/rubric/issues/new?template=tester-feedback.yml).
- **Demo video (2:13):** <https://youtu.be/K4-qqEyTCJs>
- **Test GNOT only. Unaudited code. No real money.** This is a hackathon entry for the Gnome Tavern.

## For judges: test in 10 minutes

**Who is real on the test network.** The two Terhemba wallets and the Gemini judge are real accounts. The jurors named "Test rater N" are wallets run by the builder from scripts, to fill juries. Leaderboard numbers on the test network therefore show the mechanism working, not independent human judgement.

1. **Browse, no wallet needed.** Open the [site](https://rubric-jury.vercel.app): the front door, Leaderboard (agreement per domain, the AI judge on the same board, "AI vs experts"), Open cases and Jobs. Everything is read from the chain.
2. **Practice juror at `/demo`.** Practice mode lets you try the juror side without waiting hours. *Status: in progress. `/demo` is being built and may not be on the site yet; if it is not, use steps 4 and 5.* It uses the demo realm `gno.land/r/nym-rubric001/rubricdemo/v1`: the same code as `rubric/v2`, with only the package name, its own path and five timer constants changed (commit about 8 minutes, reveal about 6, appeal about 1, draw about 8, stake activation about 1 minute; see `scripts/make-demo-realm.sh`). The jury logic is identical and the demo realm imports the same package.
3. **Practice customer.** In practice mode, post a small task as a customer and watch it go from review to a ruling in minutes. Same status as step 2.
4. **Real juror path (about 5 minutes of your time, then waiting).** Install [Adena](https://adena.app), switch it to Onyx (Change Network, with Testnet Mode on; see [docs/TESTERS.md](docs/TESTERS.md)), and get test GNOT from the faucet linked on the site. Choose "Earn GNOT by checking AI", register and stake the minimum (1 GNOT). A stake counts in draws after about 10 minutes. When the cloud drawer picks you, open the case, choose an answer and press Seal. **A salt file downloads before Adena opens: keep it.** Reveal after the commit phase ends.
5. **Real customer path.** Choose "Get my AI checked", post an A/B task with a reward (minimum 1 GNOT) and a deposit, and watch "My requests". The owner reviews posts first.
6. **Check the rules.** The realm and package source are public on Gno.land (links above). Tests: `npm test` in `web/` and `gno test` in `jury/`.

If something does not load, the chain read may have failed (the public Onyx RPC had outages, see the [build journey](#the-build-journey)): reload once. Draws happen only when the cloud drawer runs, so a task can wait a few minutes. Real timers are long (about 2 hours to commit, 2 hours to reveal), which is why the practice mode exists.

## Contents

1. [Why Rubric, and how it helps Gno.land](#why-rubric-and-how-it-helps-gnoland)
2. [How to use it](#how-to-use-it)
3. [The build journey](#the-build-journey)
4. [Real-world test (11 Dec 2026)](#real-world-test-11-dec-2026)
5. [Surviving a real outage](#surviving-a-real-outage)
6. [What testers said](#what-testers-said)
7. [Honest status](#honest-status)
8. [Links](#links)
9. [Costs](#costs)
10. [Domain tracks](#domain-tracks)
11. [Architecture](#architecture)
12. [Draw fairness](#draw-fairness-how-jurors-are-chosen-and-how-it-could-be-gamed)
13. [Quantum readiness](#quantum-readiness)
14. [Mainnet plan](#mainnet-plan)
15. [Roadmap](#roadmap)
16. [Tests](#tests)
17. [The web app, the cloud job and alerts](#the-web-app)
18. [Development](#development)
19. [Review findings and fixes](#review-findings-and-fixes)
20. [Licence](#licence)

## Why Rubric, and how it helps Gno.land

People who evaluate AI (raters, annotators, AI trainers) cannot prove their quality: their track record is locked inside each platform. Rubric gives every evaluator, human or AI, a public, verifiable accuracy record, earned by agreeing with a staked jury. It measures agreement with a staked jury, not truth.

For Gno.land:

- **A reusable package.** `gno.land/p/nym-rubric001/jury/v2` has no app logic: cases, stake-weighted draws, commit-reveal voting, appeals, rewards and penalties. Any realm can import it to run its own court. The `jury/examples/arbiter` realm does this (tested in CI, not deployed).
- **Every action uses GNOT:** stakes, rewards, penalties, storage deposits and gas. The intent is repeated demand for GNOT from real users and transactions. That is a design goal; no demand has been measured.
- **A new use case on Gno:** evaluating AI work, including an AI judge that must earn its rank on the same public board as humans.
- **It answers common rater complaints.** Feedback is on chain ("Why did I win or lose?" explains each result); verdicts are public; losers can appeal; and payment is instant when a case settles, not after a platform's review.

Two tracks: **General** (images, captions, prompts, chat, instructions; anyone who stakes can judge) and **Expert** (medical, legal, finance, coding; badge holders only, bigger juries, higher rewards). See [Domain tracks](#domain-tracks).

## How to use it

Everything below is on the Onyx testnet with free test GNOT. Screenshots will be added after the final bug fixes (the list is in [docs/screenshots-todo.md](docs/screenshots-todo.md)).

### A. Post a task (customer)

1. Install Adena, switch to Onyx, get test GNOT from the faucet, open the site and connect.
2. Choose **Get my AI checked** and fill in **Post**: a domain, the question and the two answers (A/B), or a score, rank, chat or image task, and optionally a project. Set the reward (minimum 1 GNOT in open domains, 2 GNOT in medical, legal and finance) or an hourly rate with minutes per juror. Medical, legal and finance tasks must use made-up or textbook examples only, and are an evaluation exercise, not advice.
3. You pay the reward, a 0.5 GNOT refundable deposit and about 0.6 GNOT storage (not refundable). See [Costs](#costs).
4. The owner or a moderator reviews the post. If it is spam, it is rejected and you keep the reward but lose 0.1 GNOT of the deposit.
5. A jury is drawn at random (never including you or the approver). Follow it on **My requests**.
6. When the case settles you get the ruling and an explanation. If no jury is drawn within about 3 days, you can reclaim the reward and deposit (unit-tested only, see [Honest status](#honest-status)).

### B. Earn as a juror

1. **Register and stake.** Choose **Earn GNOT by checking AI**, register with a display name and stake at least 1 GNOT. Registration costs about 0.75 to 1.13 GNOT in storage. Your stake is what a seat is weighted by and what you can lose.
2. **Pick your areas** (domains you want to judge). They are saved on chain.
3. **Wait about 10 minutes.** New stake counts in draws only after 165 blocks; this is a fairness rule.
4. **Open domains need nothing more. Expert domains need a badge:** apply as an expert at **/apply** (a moderator reviews it). The expert quiz (10 questions, 8 to pass; provisional badge until 5 counted votes at 80% agreement) is switched off for medical, legal, finance and coding because of a known issue, R1 in [Honest status](#final-review-what-is-still-open). The application is a private form; see [privacy](#expert-applications-and-privacy-built-unit-tested-only).
5. **Get drawn.** Jurors are drawn at random by stake; you cannot choose a job. Turn on [Telegram alerts](#telegram-alerts) on **My record** to be told when you are drawn, when reveal opens and when 30 minutes are left.
6. **Seal your vote (commit).** Pick your answer and sign in Adena. Only a hash goes on chain. **The salt file downloads before Adena opens: keep it.** Without the salt you cannot reveal and you lose part of your stake (20% of the locked stake for a seat that never reveals).
7. **Reveal** after the commit phase ends.
8. **Get paid.** After the appeal window anyone can settle the case. Stake moves at once: agreeing jurors are rewarded, the others pay a penalty. A vote exactly one point from a score ruling is neither rewarded nor penalized.
9. **"Why did I win or lose?"** The case page explains your result. Your accuracy, level, badges and history are on **My record** and the **Leaderboard**.
10. **Withdraw** free stake: request it, wait about 10 minutes, then withdraw.

### C. Moderators

The owner names moderators. A moderator can approve or reject posted tasks, and review expert applications at **/review-applications**, granting a badge in Adena after approval. A moderator cannot touch funds or settings; only the owner can revoke a badge.

## The build journey

Dates are from the commit log (the builder's local time, UTC+3; times in other places are UTC). Short and plain, bugs included.

**v1: live jury (4 to 5 Dec 2026).** On 4 Dec: the reusable jury package and the Rubric realm (`gno.land/r/nym-rubric001/rubric/v1`), commit-reveal voting, the web app, a cloud drawer and a Gemini AI judge, and CI. v1 is immutable on chain, so fixes ship as new versions. Test case 9 on 5 Dec was the first full cloud case with two Adena users ([docs/transactions.md](docs/transactions.md)). Problems found and fixed:
- *`CRON_SECRET` mismatch (HTTP 401).* The cloud job returned 401 after the secret changed; fixed by redeploying with the new secret (`3136495`).
- *Scheduler missed windows.* GitHub's scheduler is best effort and had not started a run hours after it was added. It was dropped on 9 Dec for cron-job.org, which calls the job every 5 minutes (`cf00ac7`). A background mode (`background=1`, `ac8f816`) answers at once because that service gives up after 30 seconds.
- *Gemini limits.* A rate-limited model answer could miss the commit window; the judge now leaves the vote for a later run and shortens its thinking (`810eba2`), and the default model was changed to one that answers on the free tier (`314c5d0`).
- *Telegram webhook timeouts.* Telegram alerts (9 Dec) first failed when Telegram could not be reached; fixed with a longer timeout, one retry and a webhook that repairs itself (`9ce511f`, `dc7c289`).

**The draw-fairness gate (9 Dec).** Tests (`5fe0eab`) showed the public draw path (anyone may draw after about 1 hour) can be steered by timing: an attacker with 30% of the stake got a majority of 3 seats in 281 of 1,500 seconds. v1 cannot change, so the new realm removes the public draw. Numbers: [Draw fairness](#draw-fairness-how-jurors-are-chosen-and-how-it-could-be-gamed).

**v2 practice copy (9 Dec).** A new package with a per-case exclusion list and a realm with posted tasks, escrow, moderators, refunds, chat and image tasks, and the rule that a requester and approver never sit on the jury (`5e4858e`), first deployed to a throwaway Onyx copy for testing. Issues met in practice rounds: stake sent from the wrong wallet; an image task posted as text; and test raters that had not committed on case 10.

**Domain tracks (10 Dec).** Panel size and minimum reward per domain, experts-only draws, expert badges, and the "near" rule for scores (`55629c9`, `4a6a97e`). The near rule came from case 6 on the throwaway realm, where a vote of 4 was penalised when the ruling was 5.

**v3 and v4 (10 Dec).** Hourly pay, the AI shadow vote, the quiz, projects, ranking tasks, rater levels, suspension and areas (`d56c6db`, `1863a4a`, `af953be`). The v3 realm stayed inert: its storage-deposit cap (80 GNOT) was higher than the deployer's balance (18.8 GNOT), so it could not start. It was redeployed as `rubrictest/v4` after topping up the deployer.

**The salt bug (case 5, 10 Dec).** The browser's saved salt changed after the commit transaction landed, so the vote could not be revealed and the seat counted as Missed. Fixed in the web app with a per-seat salt history and an automatic download before Adena opens (`7bb5774`), and verified on case 6 with a real reveal. Details: [Honest status](#the-salt-bug-found-and-fixed).

**Real launch (10 Dec).** `rubric/v2` and `jury/v2` went to Onyx, with the site at `rubric-jury.vercel.app` (`62db737`). The cloud drawer was registered on chain with `SetDrawer`, and one Gemini judge is in use (an earlier local test judge was retired). The first draw anchor and judge setup had to be cleaned up after the launch.

**Onyx RPC outages (10 Dec, from about 18:40 UTC).** The only documented public RPC returned 502s and timeouts, and a lagging node answered with old state (seats shown as not revealed after a reveal had succeeded). The web app now uses a health-checked endpoint pool, skips cloud jobs when the chain cannot be read, and shows a banner that disables Seal, Reveal and Post (`6a395fa`). Details: [docs/upstream-issues.md](docs/upstream-issues.md). Two fixes: the RPC pool above (`6a395fa`), and in CI a retry and cache of the on-chain dependency fetch so a testnet outage cannot fail the `gno test` run (`d055520`).

## Real-world test (11 Dec 2026)

Six people who are not the builder were asked to try Rubric on the live testnet: **John, Dracarys, Erling, Bronxx, Diana and Frank** (names as they registered; they gave permission to be named). All numbers below were read from the chain on 2026-12-11 at 10:57 UTC, block 1,780,421, by [`scripts/live-data.ts`](scripts/live-data.ts); the numbers are in [docs/demo/live-data-public.json](docs/demo/live-data-public.json) (short addresses), and anyone can re-run the script against the public chain. Test GNOT only.

**The state of the realm `rubric/v2` at that moment**

- **9 raters:** 8 human wallets and the Gemini judge, with **51.2 GNOT staked** in total.
- **13 cases posted, 11 settled.** #6 (medical) and #7 (coding) are still open: they are expert-only and are waiting for badge holders, and nobody holds a badge yet.
- **5 of the 6 testers have voted.** Erling, Frank, Dracarys, Bronxx and John each sat on 1 to 3 cases and agreed with the final ruling every time. **Diana** registered and staked 5 GNOT but had not been drawn yet (0 seats).
- **Erling holds a coding badge.** The chain shows one badge for Erling: domain `coding`, source `granted` (by the owner or a moderator; the chain does not say which), level `provisional`. A moderator approved it after reviewing his application on `/apply`, approving it from `g17zes…202` (the builder's account of it; the chain itself shows only source `granted`, level `provisional`). It is a provisional badge, not an earned one, and it has no counted coding votes yet (case #7, coding, is still open).

![The live leaderboard on 11 Dec 2026](docs/demo/shots/leaderboard.png)

*Leaderboard on the live site (light mode, 1440 px), taken after the numbers above. Short addresses only.*

**Cases #8 to #13** (open each on gnoweb to check the votes and the ruling yourself):

| Case | Kind | Jurors (vote, result) | Ruling |
|---|---|---|---|
| [#8](https://onyx.testnets.gno.land/r/nym-rubric001/rubric/v2:case/8) | A/B text, general | Gemini judge, Terhemba - 2, Terhemba (A, A, A) | A |
| [#9](https://onyx.testnets.gno.land/r/nym-rubric001/rubric/v2:case/9) | A/B text, general | Erling, Terhemba, Gemini judge (A, A, A) | A |
| [#10](https://onyx.testnets.gno.land/r/nym-rubric001/rubric/v2:case/10) | A/B chat, customer support | Bronxx, Terhemba - 2, Frank (A, A, A) | A |
| [#11](https://onyx.testnets.gno.land/r/nym-rubric001/rubric/v2:case/11) | A/B chat, customer support | Erling, Bronxx, Frank (A, A, A) | A |
| [#12](https://onyx.testnets.gno.land/r/nym-rubric001/rubric/v2:case/12) | A/B image, general | Dracarys, John, Frank (A, A, A) | A |
| [#13](https://onyx.testnets.gno.land/r/nym-rubric001/rubric/v2:case/13) | Rank 3 answers, general | Dracarys, Terhemba - 2, Erling (all three chose the same order: the answers as listed, first, second, third) | that order |

**What the data supports**

- **#11 and #12 were decided by humans only.** There was no AI seat in them (nor in #10 and #13). #11 was Erling, Bronxx and Frank; #12 was Dracarys, John and Frank.
- **In #9 to #13, all 15 of 15 seats were sealed and revealed.** Across all 11 settled cases, 25 of the 33 seats were sealed and revealed; the 8 that were not are the missed seats of the two Terhemba wallets in #2 to #5 (see [Surviving a real outage](#surviving-a-real-outage)). This does **not** mean every seat in every case was revealed.
- **In the 7 cases Gemini sat on, its vote matched the final ruling every time.** In 3 of them (#1, #8, #9) it voted alongside at least two human jurors who also revealed; in the other 4 (#2 to #5) it was the only revealed vote, because the human seats there were missed.
- **A caution.** Several jurors in #1, #8, #9, #10 and #13 are the builder's own two wallets ("Terhemba" and "Terhemba - 2"), so these results show the mechanism working end to end, not independent human judgement. The jurors named "Test rater N" are scripted wallets run by the builder; none of them sat on the cases above.

## Surviving a real outage

On 11 Dec 2026 the official Onyx RPC (`rpc.onyx.testnets.gno.land`) timed out for at least 8 hours (independent checks at 23:17 UTC on 10 Dec and 07:13 UTC on 11 Dec both timed out, while gnoweb and Adena's endpoint answered); the chain itself stayed alive. What happened and what Rubric did:

- **Fail-over.** The RPC pool moved to Adena's own default Onyx endpoint (`onyx.rpc.onbloc.xyz`), so the site kept reading and sending (`403863c`).
- **Banner.** While no healthy node answered, the site showed a banner and turned off Seal, Reveal and Post. Votes already sent stay safe on chain.
- **Missed-alert sweep.** Each run re-checks recent cases for every Telegram subscriber, so alerts for cases that were drawn and settled during the outage were still sent.
- **Batch B** of test cases was posted through the backup endpoint (the builder's account; the chain data does not record which endpoint a transaction used).

**Evidence in the repository.**

- [docs/upstream-issues.md](docs/upstream-issues.md) records the outages (10 Dec, and the 11 Dec update that the official RPC timed out for at least 8 hours while the chain and gnoweb stayed alive).
- Commit `403863c` added the backup endpoint to the RPC pool.
- GitHub Actions shows the effect on CI: the `gno test` runs for commits `6a395fa` and `6384fca` failed on 10 Dec at the step "Fetch on-chain dependencies from Onyx" with an RPC `abci_query` timeout ([run 48635619135](https://github.com/Terhemba10/rubric/actions/runs/48635619135), [run 48636221588](https://github.com/Terhemba10/rubric/actions/runs/48636221588)). Commit `d055520` added a retry and a cache for that step, and later runs pass.
- Vercel tick-log lines are **not** included: I could not export them from here without touching deployment access, so the cloud-job side of the outage is not shown by evidence in the repo.

**The honest cost.** The realm penalises a missed commit even when the cause is an outage. The builder's two wallets (the Terhemba wallets) each missed 4 cases (#2 to #5) and lost 0.1 GNOT per missed seat, 0.4 GNOT per wallet. The chain data shows those eight missed seats and the amounts; it cannot show that an outage was the cause, how long the official RPC was down (the two independent timeout checks, 23:17 UTC on 10 Dec and 07:13 UTC on 11 Dec, are the basis for "at least 8 hours"; the repository shows the outage and its effect on CI, not its exact length), or which endpoint batch B was posted through. Nothing in the realm can undo that, because it is frozen. See R13 in [Honest status](#final-review-what-is-still-open) for the planned fix: a grace rule, or an outage-aware deadline extension, in a future realm version.

## What testers said

Six testers tried Rubric on 11 Dec 2026. They gave their feedback verbally, so there are no written quotes; this is a plain-words summary of what the testers told the builder in person:

1. **When the wallet is locked or disconnected**, and a tester tried to connect or vote, the app should say the wallet is locked, so they know to unlock Adena.
2. **When Onyx is down, or any network problem happens**, the site should tell them. They liked that it does.

**What we did.**
- Outage banner and backup RPC failover: **live** (see above).
- A clear message when Adena is locked, on the wrong network or not connected, or when a send gets no answer, with a Retry button (a failed seal keeps its salt): **done**, commit `9496f1b`, deployed to Production. I found the new message text in the live site's code; I did not drive the wallet flow.

## Honest status

| Level | What |
|---|---|
| **Built and run on chain** | v1 (cases 1 to 11, [docs/transactions.md](docs/transactions.md)); test rounds on the throwaway realms including `rubrictest/v4` (sealing, revealing, the salt fix); the v2 launch with the cloud drawer and one Gemini judge |
| **Built, unit-tested only (no on-chain run yet)** | the 3-day refund for an undrawn task (needs 3 days to pass); areas filtering beyond a single draw; the suspension appeal; appeal-juror draws; automatic badge revocation; ranking tasks and the Borda ruling; the quiz; provisional badges; the AI shadow vote; expert applications and their review page |
| **In progress** | `/demo` practice mode on the demo realm `rubricdemo/v1` (shortened timers: commit about 8 minutes, reveal about 6, appeal about 1, draw about 8, stake activation about 1 minute) |
| **Roadmap, nothing built** | hidden gold questions, an AI interview, verified credentials, per-domain AI judges |

- **Testers (as of 2026-12-11):** 0 real testers so far. This counts wallets that registered on `rubric/v2`, excluding the two Terhemba wallets, the "Test rater N" wallets, the Gemini judge, the owner and the drawers. It will be quoted from the site's stats once that endpoint exists. Log: [docs/testers-log.md](docs/testers-log.md).
- **Scripted test raters.** Some test jurors ("Test rater N") are wallets run by the builder, voting from scripts to fill juries. Leaderboard numbers on test realms show the mechanism working, not independent human judgement or how accurate real raters are.
- **The AI judge abstains on ranking tasks** (no reward, no penalty), and its shadow vote skips them.
- **Rubric does not detect AI use.** It cannot tell whether a juror used an AI to vote.
- **Expert application form:** a reviewer reads it; nothing about the applicant is checked automatically. It works on the production site only (needs the Turso database and its own signing secret).
- **Timers.** The live realm uses real timers (about 2 hours to commit, 2 to reveal, 20 minutes to appeal, 10 minutes for stake to activate). Practice mode uses the shortened timers above, in the demo copy only.
- **Not audited.** Unaudited test-network code. See also [Review findings and fixes](#review-findings-and-fixes).

### Final review: what is still open

The final review of the whole repository is [docs/review-final.md](docs/review-final.md) (10 to 11 Dec 2026, read-only apart from fixes). **20 findings in the website, cloud jobs, Telegram, expert applications and CI were fixed** (F1 to F20, each with a test except a few wording and UI changes), including one High: the site read as "testnet down" after Onyx changed its status call. The realm and package are frozen on chain, so the findings below are **open** and were reported, not fixed. A further 11 low web and job findings (W1 to W11) are also listed in that report.

| Id | Severity | What, in plain words | Planned fix |
|---|---|---|---|
| R1 | Medium-High | Quiz answers can be worked out from public chain data (at most 4 options per question), so anyone can pass and get a provisional badge | Salted or committed answer key; draw expert-only cases from confirmed badges only |
| R2 | Medium | Withdrawn raters stay in the rater list; past 255 raters ever, restricted draws can fail | Prune withdrawn raters, cap the pool by weight |
| R3 | Medium | A suspension appeal in a domain with few raters may never be drawn, locking the 2 GNOT fee; a tie reads as "upheld" | Allow cancel and refund; treat a tie as not upheld |
| R4 | Medium | The request queue (200) can be filled at no cost, since requests can be cancelled for a refund | Per-address cap or a non-refundable fee |
| R5 | Low-Medium | A direct call can post a two-image task with an empty or oversized prompt (the web form checks it) | Validate the prompt first |
| R6 | Low-Medium | The AI shadow vote can count as agreeing when a score case has no majority, inflating "AI vs experts" | Treat "no ruling" as no comparison |
| R7 | Low | The shadow commit does not check hex; reasoning can be set by any AI-labelled rater | Validate |
| R8 | Low | Human jurors cannot abstain if a requester swaps an image after approval | Allow abstain on an image mismatch, or pin images by hash |
| R9 | Low | Rank tasks can tie (no ruling), and the AI judge abstains but holds a seat | Tie-break rule; keep abstaining AI seats off rank panels |
| R10 | Low | gnoweb render page omits image URLs and AI reasoning, and says votes stay sealed after reveals | Correct the text |
| R11 | Low | One-step ownership transfer, a moderator can approve their own request, areas can be changed just before a draw, other small items | Two-step transfer, lock areas during a draw, other fixes |
| R12 | Low | If the owner edits the quiz bank mid-quiz, a user can be asked different questions and burn an attempt | Snapshot the questions per attempt |
| R13 | Medium | A missed commit is penalised even when the cause is a chain outage (on 11 Dec the two Terhemba wallets lost 0.4 GNOT each across 4 cases) | A grace rule, or an outage-aware deadline extension, in a future realm version |

What this means today:

- **Expert quiz (R1).** This is a known issue. The site disables the Expert quiz for medical, legal, finance and coding. Badges in those domains come only from **Apply as an expert**, which a moderator reviews. The planned fix is the salted answer key and expert-only draws from confirmed badges only.
- **Rank tasks (R9).** Until R9 is fixed, the site offers only "Rank 3 answers".
- A realm fix would ship as a new version, because the published realm cannot change.

### Handling Onyx outages

The public Onyx RPC had real outages on 10 and 11 Dec 2026 (502s, timeouts, and a lagging node answering with old state). On 11 Dec `rpc.onyx.testnets.gno.land` timed out for at least 8 hours while the chain and gnoweb stayed alive, which is why the pool has a second endpoint (`403863c`). What Rubric does, with no realm change:

- **Site banner.** When no healthy node answers, the site shows a banner and turns off Seal, Reveal and Post. Votes already sent are safe on chain; reload when the banner clears.
- **RPC pool** (`6a395fa`): every read and job goes through a health-checked pool that refuses nodes that are behind or catching up. Details: [docs/upstream-issues.md](docs/upstream-issues.md).
- **Telegram alert sweep.** Each run re-checks the newest cases for every subscriber, so a case that was drawn and settled during an outage still gets its alert (see F2 in [docs/review-final.md](docs/review-final.md)).
- **CI** retries and caches the on-chain dependency fetch, so a testnet outage cannot fail the `gno test` run (`d055520`).

### The salt bug, found and fixed

A vote is sealed with a secret salt and can only be revealed with the same salt. In a test round the browser replaced the saved salt after the commit transaction had already landed, so the vote could not be revealed and the seat counted as "missed". The fix is web-only (the realm did not change): the salt is made once per realm, case, round and wallet; it is saved and downloaded as a file **before** Adena opens; it is never overwritten; every attempt is kept in a history; a salt is marked final only when the commit transaction succeeds; and reveal tries the final salt first, then every saved one. The filename includes the realm, case, round and wallet, so files never collide. Tests cover pressing seal twice, a reload before Adena approves, and cancelling Adena then retrying. It was verified on the preview with a real reveal on `rubrictest/v4`.

### Quiz limits

The quiz has 10 questions per domain and passing needs 8. The number right is never shown. After a failed attempt there is a wait of 1,500 blocks (about 90 minutes), and 3 failures lock that domain for about 7 days. Answers are stored as hashes, but with 4 or fewer options each they can be guessed, so a quiz badge is provisional: it becomes confirmed after 5 counted votes at 80% agreement, and any badge is withdrawn automatically if agreement over the last 10 counted votes falls below 60%. A quiz can be passed by luck or shared answers; that is why a badge must be earned by votes. Question banks are small and only some domains have one.

### Gemini free tier

The AI judge uses Google's Gemini API. On the free tier Google can use what is sent to improve its products and people may read it, so the judge only sends public, made-up tasks (already public on chain). Never post a private task. The free tier has rate and daily limits that change; when Google answers with a rate limit the judge leaves the vote for a later run, and a reveal never waits on a model call. A missing key switches that provider off. A mainnet deployment would use a paid tier.

## Links

| What | Where |
|---|---|
| Live site | <https://rubric-jury.vercel.app> |
| Realm v2 (live) | <https://onyx.testnets.gno.land/r/nym-rubric001/rubric/v2> |
| Package v2 (live) | <https://onyx.testnets.gno.land/p/nym-rubric001/jury/v2> |
| Realm v1 (history, cases 1 to 11) | <https://onyx.testnets.gno.land/r/nym-rubric001/rubric/v1> |
| Package v1 | <https://onyx.testnets.gno.land/p/nym-rubric001/jury/v1> |
| Test deployments (not the product) | `gno.land/r/nym-rubric001/rubrictest/v4` and `gno.land/p/nym-rubric001/jurytest/v3` (test rounds); `rubrictest/v3` stayed inert (see the build journey) |
| Demo realm (practice mode) | `gno.land/r/nym-rubric001/rubricdemo/v1` |
| Source code | <https://github.com/Terhemba10/rubric> |
| Test-case transactions | [docs/transactions.md](docs/transactions.md) |
| Reviews | [docs/review-v1.md](docs/review-v1.md) (v1) and [docs/review-final.md](docs/review-final.md) (final review, Part D) |
| Upstream issues found | [docs/upstream-issues.md](docs/upstream-issues.md) |
| Gas and storage figures | [docs/gas.md](docs/gas.md) |
| Setup smoke test realm | <https://onyx.testnets.gno.land/r/g1sndpl8jj05c33lpm82p63vm3hfkvyu38565l6p/hello> |

Published code cannot be changed, so fixes ship as new versions. The published files leave out the tests, which are in this repository.

## Costs

Test GNOT today. Storage deposits are measured on Onyx (see [docs/gas.md](docs/gas.md)); the v2 rows were measured on throwaway Onyx copies and may differ slightly on the live realm.

| Who | What they pay |
|---|---|
| Rater (v1, v2) | Register: about 0.75 to 1.13 GNOT storage, plus the stake they choose |
| Requester (v2) | Reward (minimum 1 GNOT) + 0.5 GNOT refundable deposit + about 0.6 GNOT storage, which is not refundable (measured 0.52 to 0.63 GNOT) |
| Approver, the owner (v2) | 0.6 to 1.0 GNOT storage per approval |
| Drawer (v2) | About 0.6 to 1.1 GNOT per draw |
| Spam task rejected (v2) | The requester keeps the reward and loses 0.1 GNOT of the 0.5 GNOT deposit |

**Gas.** A v2 draw at 200 raters with an 8-address exclusion list costs 120.6 M gas for 3 seats, 128.7 M for 7 and 143.9 M for 15. The v1 draw measured 119.9 M, 128.6 M and 144.5 M (see [docs/gas.md](docs/gas.md)), so the exclusion list adds little.

## Domain tracks

Status: web and realm are **built**. Per-domain rules, badges and experts-only draws were run on the throwaway test realms; parts of them are unit-tested only (see [Honest status](#honest-status)). Nobody holds an earned badge on the live realm yet.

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

### Score-task rule change (v2)

On 1 to 5 score tasks, a vote exactly one point from the ruling is neither rewarded nor penalized ("near"). A vote two or more points off still loses stake. A/B tasks are unchanged. Reason: on the throwaway test realm, case 6 penalised a vote of 4 when the ruling was 5. v1 on Onyx keeps its old rule and cannot change.

### Expert applications and privacy (built, unit-tested only)

A wallet-signed private form at `/apply`: domain, years, an optional link, a summary of up to 500 characters and 3 to 5 questions the owner writes per domain. No files. The wallet signs a free message that includes a hash of the exact form. The answers are stored off chain in Turso, are visible only to the owner and moderators on a review page, are never sent to any AI, and are deleted once a decision is made (only wallet, domain, result and date stay). Approving opens Adena for the existing `GrantBadge` call, which the owner or a moderator signs; the application is deleted only after that succeeds. It works on the production site only because it needs the database and its own signing secret.

Privacy notice shown with the form:

> **What we store:** the answers you type in the form (for example your field, experience and summary) and your wallet address. **Who sees it:** only the Rubric owner and moderators. It is never put on chain, never shown publicly and never sent to any AI. **When it is deleted:** the application is deleted once a decision is made. We keep only the result (approved or rejected) and its date. Granting a badge puts only your address, the domain and how it was earned on chain. Do not send documents you are not willing to share with the owner.

## Architecture

| Path | What it is |
|---|---|
| `jury/p/jury`, `jury/p/jury2` | Reusable Gno packages (`gno.land/p/nym-rubric001/jury/v1` and `/v2`): cases, stake-weighted juror draw, commit-reveal voting, appeals, rewards and penalties |
| `jury/r/rubric`, `jury/r/rubric2` | The Rubric app realms (`gno.land/r/nym-rubric001/rubric/v1` and `/v2`): tasks, evaluator registration and staking, records, leaderboard |
| `scripts/make-demo-realm.sh` | Builds the demo realm `gno.land/r/nym-rubric001/rubricdemo/v1` from `jury/r/rubric2` (see Practice mode in "For judges") |
| test deployments | `rubrictest/v3` (inert), `rubrictest/v4` with `p/jurytest/v3`: copies used for test rounds, not the product |
| `jury/examples/arbiter` | A small example realm built on the jury package (tested in CI, not deployed) |
| `judge/` | Key tools for the AI judge and the drawer |
| `web/` | Web app (Next.js + Adena) and the cloud job (`/api/tick`) that draws juries, settles cases and runs the AI judge |
| `setup/hello` | Setup smoke test realm |

- **The package** has no app logic. Anyone can build their own court on it, as the `arbiter` example does.
- **The realm** is the Rubric app on top of the package. It holds the stakes, so it is the part that matters for safety.
- **The site** reads everything from the chain. Writes are signed by you in Adena; the app never holds user keys.
- **Cloud jobs** (one Vercel app, called by cron-job.org): the **drawer** draws juries and settles cases, the **Gemini judge** commits and reveals its vote, and the **alerts** job sends Telegram messages. These use their own keys (see the table below), not yours.
- **Turso** (a hosted SQLite database) stores private alert data only: the Telegram chat id of a wallet that opted in. Nothing private goes on chain.
- **v2 (live on Onyx)** is the package `gno.land/p/nym-rubric001/jury/v2` and the realm `gno.land/r/nym-rubric001/rubric/v2` (sources in `jury/p/jury2` and `jury/r/rubric2`). Why a new package: v1 is immutable on chain, and the rule that a task's requester and approver can never sit on that task's jury needs a per-case exclusion list inside the package's draw. The v2 realm has no public draw path. v1 stays on chain as history.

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

- Someone who knows every public input could not predict the panel. The test draws 12 equal candidates, 3 seats (220 possible panels). A blind guess is right 1 time in 220 (about 0.45%), so about 2 matches are expected in 400 tries. The test fails if more than 8 of 400 (2%) match. That 8 is the pass limit, not a measured result.
- Each candidate's seat share stays near 25%: nobody is shut out or favoured.
- Anything mixed into the entropy pool in the last activation epoch (165 blocks, about 10 minutes) does not change a draw.
- New stake takes 10 minutes to count, so a join made just before a draw cannot change that draw's jury.

**On the public path** (anyone may draw after about 975 blocks) the seed is public except the block time. The test plays an attacker whose fake accounts hold 30% of the stake (6 of 20 raters). They get a majority of the 3 seats in 281 of 1,500 seconds, and they find a window of 3 consecutive good seconds about once every 3 minutes. So whoever chooses when to call can steer a public draw. This test documents a known limit: it passes when the attack works.

### What v2 changes

- The public path is removed. Only the owner, the drawer or a second drawer key can draw, always with the secret hash chain.
- A requester can reclaim the reward and deposit if no draw happens within 3 days, so a missing drawer cannot lock funds (unit-tested only, see [Honest status](#honest-status)).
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

Test GNOT only. Unaudited code. An internal final review is in [docs/review-final.md](docs/review-final.md) (open realm findings are in [Honest status](#final-review-what-is-still-open)); it is not an independent audit.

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

Ideas, in no particular order. None of it is built unless the status sections above say so.

- A CV upload for expert applications (today: text only, no files)
- Hidden gold questions (known-answer checks mixed into real work)
- An AI interview step for expert applicants
- A full job marketplace (briefs, budgets)
- Verified credentials from trusted issuers (attestation-style)
- Per-domain AI judges
- Moderators beyond the owner-named role in the v2 design
- A second AI judge (for example Claude, not used today) and an AI judge arena where models are ranked against each other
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
| Gno tests (package, realm, example) | `gno test -v ./...` in CI, `.github/workflows/gno-test.yml` (Linux, gno v1.8.1 to match Onyx; also `gno lint`) | Counted from the source on 2026-12-11: v1 package 62, v1 realm 38, example 1; **v2 package 80, v2 realm 88**. I could not run them locally that day (Docker was not running); CI is the run of record |
| Web tests | `npm test` (vitest) in `web/` | **232 tests in 19 files, all passing**, run on 2026-12-11 |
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

Only the Gemini judge is used. The model comes from the judge's label on chain: a judge labelled `Gemini …` asks Gemini. (The code can also call Claude for a judge labelled `Claude …`, but no such judge exists and no Anthropic key is set; that path is unused.) A missing key switches the provider off without failing the run. If Google answers with a rate limit, the vote is left for a later run; revealing needs no model call, so a limit cannot delay a reveal. A commit can still be missed if the limit lasts the whole commit phase (about 2 hours).

Google may use what is sent on Gemini's free tier to improve its products, and people may read it. The judge only sends tasks, which are already public on chain. Never post a private task.

## Development

Users need nothing but a browser and the Adena wallet. For contributors, tests run in GitHub Actions on every push (see [Tests](#tests)).

- **Web tests, lint, typecheck, build** (in `web/`, Node 24 or newer): `npm ci`, then `npm test`, `npm run lint`, `npm run typecheck`, `npm run build`.
- **Gno tests** (Docker needed on Windows): `scripts/gno.sh test -v ./jury/p/jury2 ./jury/r/rubric2` (also `./jury/p/jury ./jury/r/rubric` for v1).
- **Demo realm:** `scripts/make-demo-realm.sh <output-dir>` writes the shortened-timer copy of the v2 realm.
- **Practice page (`/demo`) environment, set in Vercel (never committed):** `DEMO_REALM_PATH` and `DEMO_PACKAGE_PATH` (the practice realm and its package), `DEMO_POSTER_MNEMONIC`, `DEMO_APPROVER_MNEMONIC`, `DEMO_RATER1_MNEMONIC`, `DEMO_RATER2_MNEMONIC`, `DEMO_DRAWER_MNEMONIC` (the five bot seed phrases), and `DEMO_SIGNING_SECRET` (a random value that signs the one-time challenges; it is not the bot token). It also needs the Turso variables and `JUDGE_MNEMONIC`. Each bot refuses to run if its seed phrase does not derive its published address (`web/lib/demo.ts`). The AI judge registers itself on the practice realm the first time the job runs; the owner must then label it with `MarkAI`. The page works only on the production site, and the bots run on the same `/api/tick` as the main jobs. `node web/scripts/verify-demo-keys.mjs` checks the seed files against the addresses and prints only OK or MISMATCH.
- **Chain RPC:** `NEXT_PUBLIC_RPC_URLS` (or `RPC_URLS` on the server) is an ordered, comma-separated list of endpoints that serve `onyx-1`; it defaults to two endpoints: `https://onyx.rpc.onbloc.xyz` first (Adena's own default Onyx RPC, from the `onbloc/adena-wallet` `chains.json`), then `https://rpc.onyx.testnets.gno.land:443`.

Optional local runner on Windows: the native Windows `gno` CLI cannot resolve imports, so `scripts/gno.sh` runs the official Linux build in Docker:

```sh
scripts/gno.sh test -v ./jury/r/rubric
```

## Review findings and fixes

An independent read-only review of the whole repository (report: [docs/review-v1.md](docs/review-v1.md)) found no High findings and no path for an outsider to take funds from the v1 realm. Fixed in the web app: keyboard-reachable salt restore, visible Adena connect errors, wallet-signed Telegram challenge bound to the site origin, `setWebhook` only after signature check, per-page titles, darker form borders, skip link, security headers (CSP, frame-ancestors, referrer policy), wording of the draw-secret and vote-secrecy text. Fixed in v2: draw anchors must be lowercase hex, and the realm has no public draw. Added an MIT licence. Also: GitHub Actions are pinned by commit SHA. Not changed: v1 is immutable on chain (one-step ownership transfer and the public-draw path stay as documented limits).

## Licence

MIT, see [LICENSE](LICENSE).
