# Gas and storage measurements, v1 (2026-12-04)

- **Onyx**: real transactions on onyx-1 against the deployed `v1` code, with 11 raters in the pool.
- **Local**: a gnoland v1.8.1 node running a bench copy of `v1` with 200 raters.

Storage deposit is 100 ugnot per byte and is paid by whoever sends the call;
bytes freed are refunded to the caller of the call that frees them. The gas fee
is about 0.001 ugnot per unit of gas wanted, so it is small next to the deposit.

## Onyx, pool of 11

| Call | Gas | Storage |
|---|---|---|
| Register | 12.2 to 21.3 M (grows with the pool) | 7,465 to 11,262 bytes (about 0.75 to 1.13 GNOT) |
| NewTask | 10.5 to 15.6 M | 5,652 to 8,890 bytes (depends on text) |
| Draw, 3 seats | 20.2 M | 6,310 to 6,535 bytes (about 0.65 GNOT) |
| Draw, 7 seats (appeal) | 24.9 M | 11,261 bytes (1.13 GNOT) |
| **Commit** | **9.8 to 10.7 M** | +392 to +416 bytes (about 0.04 GNOT) |
| **Reveal** | **10.4 to 11.0 M** (abstain: 11.5 M) | -380 bytes |
| Advance, count votes | 9.3 to 9.9 M | none |
| Advance, settle a 3-seat case | 25.1 M | +2,763 bytes (0.28 GNOT) |
| Advance, settle a case with an appeal (3 + 7 seats) | 44.4 M | +11,583 bytes (1.16 GNOT) |
| Appeal (0.7 GNOT fee) | 15.6 M | +64 bytes |
| AddStake | 9.2 M | none |
| RequestWithdraw / CancelWithdraw | 7.4 M / 7.1 M | none |
| **Withdraw** | **9.5 M** | none |
| SetDrawAnchor / MarkAI | 7.4 M / 6.3 M | under 0.01 GNOT |
| Deploy the package / the realm | 61.9 M / 70.3 M | about 6.19 / 9.40 GNOT |

Every transaction hash is on chain; the settlement of the appealed case is
[`xdRR4oBc…`](https://rpc.onyx.testnets.gno.land/tx?hash=xdRR4oBcLQPyadp%2BmRFfaOG683BHdW7%2FR7jbin6ugVo%3D).

## Local, pool of 200

| Call | Gas | Storage deposit |
|---|---|---|
| Register (into 199) | 29.7 M | 11,571 bytes (1.16 GNOT) |
| NewTask | 10.1 M | |
| Draw, 3 / 7 / 15 seats | 119.9 / 128.6 / 144.5 M | 0.65 / 1.25 / 2.5 GNOT |
| Appeal | 111 to 112 M | |
| Advance, count votes | 9.4 to 10.0 M | none |
| Advance, settle 25 seats | 160.8 M | 4.05 GNOT |
| Render home / leaderboard page 1 / page 8 / card, inside a tx | 27.7 / 79.9 / 57.1 / 23.6 M | |

## Limits

The block gas limit and the query gas ceiling are both 3,000 M, so every call
and page above fits with 200 raters (the most expensive page, leaderboard page
1, uses under 3% of the ceiling).

Block time inside a contract on Onyx is in whole seconds, nanoseconds always 0
(probe: `gno.land/r/g1sndpl8jj05c33lpm82p63vm3hfkvyu38565l6p/timeprobe`).
Over 200 blocks the average block took 3.65 s.
