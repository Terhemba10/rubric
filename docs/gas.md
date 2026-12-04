# Gas and storage measurements (2026-12-04)

Measured with a throwaway copy of the package and realm plus dummy raters.
"Onyx" = onyx-1, pool of 26. "Local" = a gnoland v1.8.1 node, pool of 200.
At a pool of 26 the local node matched Onyx on identical steps to within a
few hundred gas; draws differ a little because the jury differs.
Storage deposit is 100 ugnot per byte and is paid by whoever sends the call.

| Call | Gas, pool 26 (Onyx) | Gas, pool 200 (local) | Storage deposit |
|---|---|---|---|
| Register | 18.5 M | 21.5 M (into 199) | 0.91 GNOT |
| NewTask | 9.7 M | 10.2 M | 0.58 to 0.78 GNOT (depends on text) |
| Draw, 3 seats | 27.1 M | 117.1 M | 0.63 to 0.67 GNOT |
| Draw, 7 seats | 32.1 M | 125.2 M | 1.23 to 1.26 GNOT |
| Draw, 15 seats | 41.6 M | 140.5 M | 2.5 GNOT |
| Appeal (bench version, no payment) | 22.0 M / 23.2 M | 109.5 M / 110.4 M | under 0.01 GNOT |
| Advance, count votes | 8.9 M / 9.5 M | 9.1 M / 9.7 M | none |
| Advance, settle 25 seats | 64.2 M | 86.1 M | 3.4 to 3.7 GNOT (new category records) |
| Render home, inside a tx | 44.5 M | 329.7 M | |
| Render leaderboard, inside a tx | 50.9 M | 413.3 M | |

Block gas limit and query ceiling: 3,000 M. Not yet measured: Commit, Reveal,
AddStake, Withdraw and a paid Appeal (they come from the end-to-end run).

Block time inside a contract on Onyx: whole seconds, nanoseconds always 0
(probe: gno.land/r/g1sndpl8jj05c33lpm82p63vm3hfkvyu38565l6p/timeprobe).
Over 200 blocks the average block took 3.65 s.
