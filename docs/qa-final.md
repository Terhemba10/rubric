# Final QA before the demo video (11 Dec 2026)

Live site https://rubric-jury.vercel.app (Production = main), realm `gno.land/r/nym-rubric001/rubric/v2`, package `jury/v2`, Onyx testnet. Built-in browser, desktop 1440 px and phone 375 px, light mode. A stub `window.adena` that cannot send anything was used for the wallet states. No chain write transaction was made. The realm and package were not edited. Items already fixed in [review-final.md](review-final.md) are not repeated unless they came back.

Tests on the checked-out `main`: `npx vitest run` 232 passed (19 files), `tsc --noEmit` clean, `eslint` clean, `next build` compiles.

## Result: safe to record, yes

No High issue is open. Two Medium findings: one fixed, one a documentation count for the README session.

## Findings

| Page / area | Severity | Issue | How to reproduce | Fixed? |
|---|---|---|---|---|
| `/testers`, phone 375 px | Medium | The page scrolled sideways: the long RPC URL in the Adena setup step was wider than the screen (417 px). | Open `/testers` at 375 px; `scrollWidth` is 417. | Yes, `8ddb3d6` (`li .mono, p .mono` wrap). Phone width re-checked after deploy: see below. |
| Cases #11, #13 and any case without the AI judge on the jury | Low | Said "The AI judge has not added its reasoning yet." although no AI judge sat on that jury, which reads like something is missing. | Open `/cases/11` (jurors g17ta4, g19w3g, g1zk5t). | Yes, `57eb5b4`, with a test. |
| `README.md` line 411 | Low | Says "167 tests in 13 files"; the suite now has 232 tests in 19 files. | `npx vitest run` in `web/`. | No: README belongs to the README session, which should update the count on its next pass. |
| `/leaderboard` | Low | The ranking table appears in about 1.3 s, but the lower table "Time from being drawn to sealing the vote" takes 9 to 14 s on a cold load (it reads every case). The page never looks stuck because that section is below the fold and says "Reading from Onyx…". | Open `/leaderboard`, wait for the second table. | No: not worth a risky change before the video; it never blocks the ranking. |
| Wrong network, Adena refuses to add Onyx | Low | When Adena cannot switch to Onyx and the user then rejects "add network", the page shows Adena's raw text ("User rejected"), not our wrong-network sentence. | Stub: `SwitchNetwork` fails with `UNADDED_NETWORK`, `AddNetwork` fails with a rejection. | No: the user cancelled on purpose, and the message is not wrong. |
| `GET /api/alerts` | Low | Public and returns the number of Telegram subscribers (`{"subscribers":2}`). No address, chat id or name. | `curl https://rubric-jury.vercel.app/api/alerts`. | No: harmless aggregate; can be trimmed to `{ok:true}` if wanted. |
| `/api/*` | Low | No per-IP rate limit. Writes need a wallet signature and an own-site origin, applications have a per-address cap, and `/api/tick` needs the bearer secret (401 without it); the public GETs are small and cached. | `curl -X POST` with `{}`: 400 or 403. | No: testnet, signature-gated; noted for later. |
| Case page, gnoweb comparison | Low | The site says "Stake at risk per seat 0.10 GNOT, 0.50 GNOT locked"; gnoweb says "Stake at risk 0.50 GNOT per seat". Both are right (0.50 is locked, a wrong vote loses 20% = 0.10). Different wording only. | Compare `/cases/8` with the realm's `case/8` page. | No: the site is the more precise one. |

## What was checked and found correct

| Area | Result |
|---|---|
| Every page, desktop and 375 px | `/`, `/jobs`, `/cases`, cases #8, #9, #11, #13, `/leaderboard`, `/me`, `/post`, `/requests`, `/review`, `/projects`, `/quiz`, `/apply`, `/review-applications`, `/how-it-works`, `/package`, `/demo`, `/testers`: all load (1.5 to 6.3 s for chain pages, under 3 s otherwise), no horizontal scroll (after the `/testers` fix), no console errors, no broken internal link (HEAD on every in-page link), no lorem, TODO, placeholder, `undefined`, `NaN`, v1 address or `rubric-web-rho` text. Light mode only. |
| Live data against the chain | `/leaderboard` rows (ranks, cases, agreement %, stake +/-) match the realm's `leaderboard` page exactly (9 raters, Gemini judge 7 cases 100% +6.80, Terhemba 7 cases 42% +0.80, Terhemba - 2 8 cases 50% +1.20). Case #8 prompt, answers, rubric, three votes, tally and ruling match `case/8`. Cases #9 to #13 are all settled with the counted tallies shown on the site (A 3 to B 0; case #13 rank 3 answers, ruling A > B > C). Chain counts: 13 cases, 18 requests. No open case exists on chain, so open phases (commit, reveal, appeal) were not driven live; they are covered by unit tests and by `review-final.md`. |
| Numbers | Domain minimums match the realm's `DomainSettings()`: medical, legal, finance panel 5, min reward 2 GNOT, 5 GNOT per juror-hour, experts only; coding panel 3, 1 GNOT, 2 GNOT per hour, experts only; education, customer-support, general panel 3, 1 GNOT, 2 GNOT per hour. Medical at 10 minutes shows 4.166667 GNOT = 5 x 5 x 10 / 60, as the realm computes. Cost box: reward + 0.50 deposit + about 0.60 storage. |
| Wallet states (stub, nothing can be sent) | Not installed: "Install Adena wallet". Locked: "Your Adena wallet is locked. Open Adena, unlock it, then try again." Wrong network: Adena asked to switch, then to add Onyx (see the Low row). Connected as a rater: "You are using: Terhemba g17zes…202", stake and wallet shown. Seal: the salt file downloads before Adena opens, a failed or cancelled seal keeps the same salt on retry, Seal and Reveal refuse another Adena account (code `prepareSeal`, `downloadVote` before `call`, `assertCaller`, with tests `salt.test.ts` and `wallet-errors.test.ts`). |
| Outage | With both RPC hosts blocked in the browser: the red banner "The Gno.land testnet server is down or re-syncing…" and, on the page, "The Gno.land test network is not answering right now. Nothing is lost; this page will load by itself when it is back." with a Try again button. A send during the outage reached Adena (stub) and the page showed the banner plus Adena's answer; the real network text says "the transaction may or may not have gone through. Check My record". After unblocking, the page filled in by itself in 2.3 s with no reload and the banner went away. |
| Security quick pass | The client JavaScript contains no key, token, mnemonic, database URL or JWT (only a PEM parser library mentions the BEGIN marker). No `process.env` use in the client bundle. `/api/tick` 401 without or with a wrong bearer; `/api/telegram` webhook checks its secret and the public GET returns only `{ours, healthy}`; `/api/alerts`, `/api/applications`, `/api/demo` need the site's own origin and a signed challenge, and return 400, 403 or 503 for empty posts. Image fetch is https only, with a private-address (SSRF) guard, and the judge prompt fences answer text (`review-final.md` F-items, with tests). |
| Docs | All README, TESTERS and site links return 200 (site, realm and package pages, GitHub repo and issue form, faucet, Adena). README v2 addresses, RPC order (onbloc first) and the `/demo` "in progress" status match the live site. Only the test count is stale (above). The `/package` example imports `jury/v2` with a drawer-only draw. |

## Not covered, and why

- Open-case screens (commit, reveal, appeal), post, approve, draw, settle and the expert application to moderator to badge flow were not driven live: no chain write transactions were allowed and no case is open. They are covered by unit tests and by the earlier real cases (#8 to #13).
- Telegram connect was not run, to avoid sending real messages. The alert state logic is covered by `alerts.test.ts`.
- Dark mode was not checked (light mode only was requested).
