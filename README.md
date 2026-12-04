# Rubric

[![gno test](https://github.com/Terhemba10/rubric/actions/workflows/gno-test.yml/badge.svg)](https://github.com/Terhemba10/rubric/actions/workflows/gno-test.yml)

**Kleros-style juries meet Sapien-style evaluator records, as a reusable Gno package, with an AI judge that has to earn its rank like every human.**

> Status: work in progress for the Gnome Tavern hackathon. The jury package and the Rubric realm are written and tested; they are **not deployed yet**, pending a fix to how juries are drawn (below).

## The problem

People who evaluate AI (raters, annotators, AI trainers) cannot prove their quality: their track record is locked inside each platform. Rubric gives every evaluator, human or AI, a public, verifiable accuracy record, earned by agreeing with a staked jury on public calibration tasks.

## Planned layout

| Path | What it is |
|---|---|
| `jury/p/jury` | Reusable Gno package: cases, stake-weighted juror draw, commit-reveal voting, appeals, rewards and penalties |
| `jury/r/rubric` | The Rubric app realm: tasks, evaluator registration and staking, records, leaderboard |
| `judge/` | AI judge agent (TypeScript) that stakes, votes and is ranked like any human |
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

Gno has no built-in randomness: no block hash and no VRF. Rubric keeps a public **entropy pool**, mixed with sha256 every time a rater joins (each commits the hash of a secret) and every time a vote is revealed (the salt). A draw hashes `pool, case id, round`, in a later block than the one that opened the case or appeal, and picks distinct jurors weighted by free stake.

**Known flaw in the current code, to be fixed before deployment.** Everything in that draw seed is public before the draw, and a new rater chooses their own entropy. So the last rater to join can try thousands of values on their own computer, compute the jury each one would produce, and submit only the one they like. The cost is one transaction and one stake of 1 GNOT, which can be withdrawn after the case; the tries themselves are free. In a local test with 12 raters, 3 of them the attacker's, 447 offline tries gave the attacker all 3 seats (chance alone: under 0.5%).

Other limits, which a better seed does not remove:

- **More stake, more seats.** Someone who holds most of the stake, under one address or many, gets most of the seats. Many addresses cost 1 GNOT of stake each; on a testnet that GNOT is free from a faucet.
- **Pool slots.** At most 200 raters can be in the pool. Filling it means staking 200 GNOT across 200 addresses; a rater who withdraws everything frees the slot.
- **Last revealer.** The last juror to reveal can see the pool and choose to reveal or not (and lose the penalty), which changes the pool for later draws.
- **Block proposer.** The validator proposing a block orders its transactions and so can affect what is in the pool when a draw runs.
- **The owner is trusted.** Only the owner can post tasks, because the case number is part of the seed. The owner also sets rewards, labels AI judges and collects the treasury (pots of cases with no majority). The owner cannot change votes, stakes or results.
- **The majority is assumed right.** Rubric measures agreement with a staked jury, not truth. It does not stop off-chain collusion or bribery.
- **Votes are only hidden until the count.** The task text is public, and a juror can tell others their vote off-chain.

Test GNOT only. Unaudited code; a full security review is planned before 16 December.

## Licence

To be decided.
