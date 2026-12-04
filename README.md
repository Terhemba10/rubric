# Rubric

[![gno test](https://github.com/Terhemba10/rubric/actions/workflows/gno-test.yml/badge.svg)](https://github.com/Terhemba10/rubric/actions/workflows/gno-test.yml)

**Kleros-style juries meet Sapien-style evaluator records, as a reusable Gno package, with an AI judge that has to earn its rank like every human.**

> Status: work in progress for the Gnome Tavern hackathon. Setup is verified on the Gno testnet (Onyx, `onyx-1`); the jury package is not written yet.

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
scripts/gno.sh test -v ./setup/hello
```

## Honest limits (to be expanded)

Test GNOT only. Unaudited code. "The majority is right" is an assumption, not a guarantee. Rubric does not stop off-chain collusion or bribery, and on-chain randomness on Gno is weak (see the coming section "How jurors are chosen and how it could be gamed").

## Licence

To be decided.
