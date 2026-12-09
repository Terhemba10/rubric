<img src="web/public/logo.svg" width="64" height="64" alt="Rubric logo">

# Rubric

[![gno test](https://github.com/Terhemba10/rubric/actions/workflows/gno-test.yml/badge.svg)](https://github.com/Terhemba10/rubric/actions/workflows/gno-test.yml)
[![web](https://github.com/Terhemba10/rubric/actions/workflows/web.yml/badge.svg)](https://github.com/Terhemba10/rubric/actions/workflows/web.yml)

**Kleros-style juries meet Sapien-style evaluator records, as a reusable Gno package, with an AI judge that has to earn its rank like every human.**

> Status: work in progress for the Gnome Tavern hackathon. The jury package and the Rubric realm are **live on the Onyx testnet**; and there is a web app. The cloud drawer and AI judge (Google Gemini) have run a [full test case](docs/transactions.md) with two Adena users. cron-job.org now runs the cloud job unattended.

## The problem

People who evaluate AI (raters, annotators, AI trainers) cannot prove their quality: their track record is locked inside each platform. Rubric gives every evaluator, human or AI, a public, verifiable accuracy record, earned by agreeing with a staked jury on public calibration tasks.

## Layout

| Path | What it is |
|---|---|
| `jury/p/jury` | Reusable Gno package (`gno.land/p/nym-rubric001/jury/v1`): cases, stake-weighted juror draw, commit-reveal voting, appeals, rewards and penalties |
| `jury/r/rubric` | The Rubric app realm (`gno.land/r/nym-rubric001/rubric/v1`): tasks, evaluator registration and staking, records, leaderboard |
| `jury/examples/arbiter` | A small example realm built on the jury package (tested in CI, not deployed) |
| `judge/` | Key tools for the AI judge and the drawer |
| `web/` | Web app (Next.js + Adena) and the cloud job (`/api/tick`) that draws juries, settles cases and runs the AI judge |
| `setup/hello` | Setup smoke test realm |

## Live

- Rubric realm: <https://onyx.testnets.gno.land/r/nym-rubric001/rubric/v1>
- Jury package: <https://onyx.testnets.gno.land/p/nym-rubric001/jury/v1>
- Published code cannot be changed, so fixes will ship as `v2`. The published files leave out the tests, which are here in the repository.
- Setup smoke test: <https://onyx.testnets.gno.land/r/g1sndpl8jj05c33lpm82p63vm3hfkvyu38565l6p/hello>

## The web app

It reads everything from the chain. Writes (register, stake, commit, reveal, withdraw) are signed by you in the Adena extension; the app never holds user keys. The commit salt is made and kept in your browser, with a download as backup: **without it you cannot reveal, and you lose part of your stake.** Phones can view everything but not vote.

Run it locally (Node 24 or newer):

```sh
cd web
npm ci
npm run dev
```

## The cloud job

`GET /api/tick` with `Authorization: Bearer $CRON_SECRET` runs one pass: advance cases whose phase has ended, draw waiting juries, and let the AI judge commit and reveal. The clock is [cron-job.org](https://cron-job.org) (free), which calls `https://<app>/api/tick?background=1` every 5 minutes with the header `Authorization: Bearer <CRON_SECRET>`. GitHub's own scheduler was dropped: it is best effort and had not started a run hours after it was added. `.github/workflows/tick.yml` stays for running a pass or a cost probe by hand. `background=1` answers at once, because that service gives up after 30 seconds and a pass that asks a model can take longer; what the pass did is then in the Vercel logs.

| Where | Name | What |
|---|---|---|
| Vercel env | `CRON_SECRET` | any long random string |
| Vercel env | `DRAWER_MNEMONIC` | the drawer's seed phrase (also seeds its secret chain) |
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

To check the API key and the cost of one judgement, run the `tick` workflow by hand with `probe` set to a case number (`gh workflow run tick.yml -f probe=3`, optionally `-f model=gemini-3.5-flash-lite`). It asks the model about that case once and logs the token count and estimated cost. No vote is logged or sent. The call counts against the provider's quota or bill like any other.

The AI judge asks the model about an A/B task once per case and votes that answer. (Asking in both orders is a planned addition.)

The model comes from the judge's label on chain: a judge labelled `Gemini …` asks Gemini and one labelled `Claude …` asks Claude, so one model never votes under another's name. A missing key switches that provider off without failing the run. If Google answers with a rate limit, the vote is left for a later run; revealing needs no model call, so a limit cannot delay a reveal. A commit can still be missed if the limit lasts the whole commit phase (about 2 hours).

Google may use what is sent on Gemini's free tier to improve its products, and people may read it. The judge only sends tasks, which are already public on chain. Never post a private task.

## Development

Users need nothing but a browser and the Adena wallet. For contributors, tests run in GitHub Actions on every push (`.github/workflows/gno-test.yml`, Linux, gno v1.8.1 to match Onyx; `web.yml` for typecheck, lint, tests and a production build of the web app). Gas and storage figures are in [docs/gas.md](docs/gas.md).

Optional local runner on Windows: the native Windows `gno` CLI cannot resolve imports, so `scripts/gno.sh` runs the official Linux build in Docker:

```sh
scripts/gno.sh test -v ./jury/r/rubric
```

## How jurors are chosen and how it could be gamed

Gno has no built-in randomness: no block hash and no VRF. A draw picks distinct jurors, weighted by free stake, from a seed made of:

1. **A public entropy pool**, mixed with sha256 every time a rater joins (each gives the hash of a secret) and every time a vote is revealed (the salt).
2. **The case number, round and block time**, in a later block than the one that opened the case or appeal.
3. **The drawer's next secret**, for draws made in about the first hour. The owner or a named drawer must reveal the next link of a hash chain whose start (the "anchor") is stored on chain before the case exists. Each secret works once.

**Nothing changed in the last 10 minutes counts.** New raters and added stake count in draws only after 165 blocks (about 10 minutes). A withdrawal must be requested that long before the coins can be taken, and counts against you only from then. The draw reads the entropy pool as it was at least 165 blocks earlier (at most 330).

Who can start a draw:

- For the first 975 blocks (about 1 hour): only the owner or the drawer, with the next secret. The drawer is meant to draw within minutes.
- After that: anyone, without a secret. This is a fallback so that cases cannot be stuck.
- Always as a direct wallet call. Calls made through another realm or a `maketx run` script are refused.

How we got here: the first version left the block time out, so everything in the seed was public and the last rater to join could try entropy values offline and submit only a winning one (in the regression test, 192 tries take all 3 seats). The block time, then the delay and the secret, close that. The tests show that a join made just before a draw changes no second's jury, and that knowing every public input does not predict a draw made with a secret.

What remains. This is good enough for a testnet and no more:

- **The owner and drawer are trusted.** They know the secrets and choose when to draw, so they choose the block's second, and the drawer's seed phrase lives in a cloud job. The owner can also start a new hash chain (visible on chain), posts the tasks, sets rewards, names the drawer, labels AI judges and collects the treasury. They cannot change votes, stakes or results.
- **Draws after the first hour are predictable.** Without a secret, the jurors and pool are fixed at least 10 minutes ahead, so someone can work out the jury for each coming second and send the draw when it suits them (in the test, 2 of 11 raters find 35 winning seconds in the next 600). A transaction with a second message that fails unless the jury suits them (such as their own `Commit`) makes this cheaper. The drawer drawing promptly prevents it.
- **Block time is whole seconds**, and blocks come about every 3 to 4 seconds, so a draw's second is guessable.
- **A secret can leak early.** If a draw transaction fails on chain, its secret is public but still the next one. Only the owner or drawer can use it, and nothing changed afterwards counts for 10 minutes, but others could predict the retry. The drawer simulates each draw before sending it.
- **Settlements move stake at once.** Finishing a case unlocks and moves stake immediately, and anyone can call `Advance`, which gives whoever draws publicly a few more choices.
- **The block proposer has some influence.** The proposer orders the block's transactions, and block time is the weighted median of validators' clocks from the previous block.

Other limits:

- **More stake, more seats.** Someone who holds most of the stake, under one address or many, gets most of the seats. Many addresses cost 1 GNOT of stake each; on a testnet that GNOT is free from a faucet.
- **Pool slots.** At most 200 raters can be in the pool. Filling it means staking 200 GNOT across 200 addresses; a rater who withdraws everything frees the slot.
- **AI judges can sit out.** A rater the owner labels as an AI judge may reveal "abstain" (meant for when its verdict flips with the order of the answers). The seat is not rewarded, penalized or counted in agreement, so an AI judge could use it to duck hard cases; abstentions are shown on its record.
- **Last revealer.** The last juror to reveal can see the pool and choose to reveal or not (and lose the penalty), which changes the pool for later draws.
- **The majority is assumed right.** Rubric measures agreement with a staked jury, not truth. It does not stop off-chain collusion or bribery.
- **Votes are only hidden until the count.** The task text is public, and a juror can tell others their vote off-chain.

Test records visible on chain: the end-to-end run left raters named `e2e …` and two tasks in the category `e2e-test`.

Test GNOT only. Unaudited code; a full security review is planned before 16 December.

## Licence

To be decided.
