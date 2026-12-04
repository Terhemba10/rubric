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

Gno has no built-in randomness: no block hash and no VRF. Rubric keeps a public **entropy pool**, mixed with sha256 every time a rater joins (each commits the hash of a secret) and every time a vote is revealed (the salt). A draw hashes `pool, case id, round, block time`, in a later block than the one that opened the case or appeal, and picks distinct jurors weighted by free stake.

Who can start a draw:

- For the first 975 blocks (about 1 hour), only the owner, or a drawer address the owner names.
- After that, anyone.
- Always as a direct wallet call. Calls made through another realm or a `maketx run` script are refused.

An earlier version left the block time out. Everything in the seed was then public, and the last rater to join could try thousands of entropy values offline and submit only a winning one (447 tries took all 3 seats with 3 of 12 raters). With the block time in the seed that attack no longer works: in the regression test, an entropy ground the old way wins 5 of the next 600 possible draw seconds, close to chance.

What remains. This is weak randomness, good enough for a testnet and no more:

- **Block time is whole seconds.** Contracts on Onyx see no nanoseconds. Blocks come about every 3 to 4 seconds, so someone who expects a draw in a particular block can guess its second and grind for it (tested: a correct guess captures the jury). It takes knowing when the draw will land.
- **The owner and drawer are trusted.** They choose when to draw, so they choose the second, and they can grind like anyone else. The owner also posts the tasks, sets rewards, names the drawer, labels AI judges and collects the treasury. They cannot change votes, stakes or results.
- **The block proposer has some influence.** The proposer orders the block's transactions, and block time is the weighted median of validators' clocks from the previous block, which a proposer can shift slightly and a validator-level observer can see just before the block is made.
- **Retrying after the first hour.** A transaction can carry several messages that succeed or fail together. Once anyone may draw, someone can put a draw next to a second message that fails unless the jury suits them (for example their own `Commit`), and pay only the fee for each failed try. Drawing within the first hour prevents this.

Other limits:

- **More stake, more seats.** Someone who holds most of the stake, under one address or many, gets most of the seats. Many addresses cost 1 GNOT of stake each; on a testnet that GNOT is free from a faucet.
- **Pool slots.** At most 200 raters can be in the pool. Filling it means staking 200 GNOT across 200 addresses; a rater who withdraws everything frees the slot.
- **Last revealer.** The last juror to reveal can see the pool and choose to reveal or not (and lose the penalty), which changes the pool for later draws.
- **The majority is assumed right.** Rubric measures agreement with a staked jury, not truth. It does not stop off-chain collusion or bribery.
- **Votes are only hidden until the count.** The task text is public, and a juror can tell others their vote off-chain.

Test GNOT only. Unaudited code; a full security review is planned before 16 December.

## Licence

To be decided.
