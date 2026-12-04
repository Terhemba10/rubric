# Rubric

[![gno test](https://github.com/Terhemba10/rubric/actions/workflows/gno-test.yml/badge.svg)](https://github.com/Terhemba10/rubric/actions/workflows/gno-test.yml)

**Kleros-style juries meet Sapien-style evaluator records, as a reusable Gno package, with an AI judge that has to earn its rank like every human.**

> Status: work in progress for the Gnome Tavern hackathon. The jury package and the Rubric realm are written and tested; they are **not deployed yet**.

## The problem

People who evaluate AI (raters, annotators, AI trainers) cannot prove their quality: their track record is locked inside each platform. Rubric gives every evaluator, human or AI, a public, verifiable accuracy record, earned by agreeing with a staked jury on public calibration tasks.

## Planned layout

| Path | What it is |
|---|---|
| `jury/p/jury` | Reusable Gno package: cases, stake-weighted juror draw, commit-reveal voting, appeals, rewards and penalties |
| `jury/r/rubric` | The Rubric app realm: tasks, evaluator registration and staking, records, leaderboard |
| `judge/` | AI judge agent (TypeScript) that stakes, votes and is ranked like any human, and the drawer's key tools |
| `web/` | Web app (Next.js + Adena), built last |
| `setup/hello` | Setup smoke test realm |

## Live

- Setup smoke test: <https://onyx.testnets.gno.land/r/g1sndpl8jj05c33lpm82p63vm3hfkvyu38565l6p/hello>

## Development

Users need nothing but a browser and the Adena wallet. For contributors, tests run in GitHub Actions on every push (`.github/workflows/gno-test.yml`, Linux, gno v1.8.1 to match Onyx).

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

Test GNOT only. Unaudited code; a full security review is planned before 16 December.

## Licence

To be decided.
