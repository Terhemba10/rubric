# Rubric: DoraHacks submission (final draft)

**Title:** Rubric

**One-line pitch:** Rubric is a marketplace on Gno.land where anyone can get their AI's work checked by a staked, randomly drawn jury, and get paid in GNOT for checking it.

## Description (about 290 words)

People who evaluate AI have no portable proof of their quality: their record is locked inside each platform. Rubric puts it on Gno.land. A task is posted on chain, three jurors (five for medical, legal and finance) are drawn at random by stake, each seals a hashed vote and later reveals it, and the majority decides. Jurors who agree earn the reward; those who disagree lose part of their stake; one who never reveals loses part of the locked stake. Every juror, human or AI, builds a public accuracy record, and a Google Gemini judge votes through the same process and sits on the same leaderboard.

The jury engine is a reusable Gno package that any realm can import. Gno has no built-in randomness, so draws mix a public entropy pool, a 10-minute activation delay for new stake, and the drawer's secret hash chain; our tests show what that protects and where it does not.

It is live on the Onyx testnet with test GNOT: anyone can post a task (an owner or moderator approves it), and there are General and Expert domains, with expert badges by application. Six testers who are not the builder tried it on 11 Dec 2026. During a real Onyx RPC outage the site failed over to a backup endpoint and kept working. It is unaudited and not on mainnet; the README lists every open finding.

## Links

- **Live site:** <https://rubric-jury.vercel.app>
- **GitHub:** <https://github.com/Terhemba10/rubric>
- **Demo video (2:13):** <https://youtu.be/K4-qqEyTCJs>
- **Realm on gnoweb:** <https://onyx.testnets.gno.land/r/nym-rubric001/rubric/v2>
- **Package on gnoweb:** <https://onyx.testnets.gno.land/p/nym-rubric001/jury/v2>

## Tech stack

Gno realm and a reusable jury package (Gno.land, Onyx testnet `onyx-1`); Next.js on Vercel; Adena wallet; a Google Gemini AI judge; Turso (private data for alerts and expert applications); a Telegram bot for alerts; GitHub Actions CI.

## What is real

Numbers are from the live chain on 2026-12-11 (block 1,780,421), in [docs/demo/live-data-public.json](demo/live-data-public.json), with short addresses only. They are test GNOT.

- **9 raters** (8 human wallets plus the Gemini judge), 51.2 GNOT staked.
- **13 cases posted, 11 settled.** #6 (medical) and #7 (coding) are open, waiting for badge holders.
- **6 testers:** John, Dracarys, Erling, Bronxx, Diana and Frank (named with their permission). Five voted; Diana registered and staked but had not been drawn yet. Erling holds a provisional coding badge, approved by a moderator after reviewing his application on /apply (the chain itself shows source `granted`, level `provisional`).
- **Cases #8 to #13** can be checked on gnoweb (`.../rubric/v2:case/<id>`). #11 and #12 were decided by humans only. In #9 to #13, 15 of 15 seats were sealed and revealed; across all 11 settled cases, 25 of 33.
- **Gemini** sat on 7 cases and its vote matched the final ruling every time. In 3 of them it voted alongside at least two human jurors who also revealed; in the other 4 it was the only revealed vote.
- **A real outage.** The official Onyx RPC timed out for at least 8 hours (independent checks at 23:17 UTC on 10 Dec and 07:13 UTC on 11 Dec both timed out, while gnoweb and Adena's endpoint answered), while the chain stayed alive. The site failed over to Adena's own Onyx endpoint, showed a banner, and kept votes safe on chain. This is documented in the README and `docs/upstream-issues.md`.
- **An honest cost.** The realm penalises a missed commit even in an outage: the builder's two wallets each missed 4 seats (#2 to #5) and lost 0.4 GNOT.

## Known limits

- **Testnet only.** Test GNOT, no real money, unaudited code; no mainnet deployment.
- **Open findings.** The final review ([docs/review-final.md](review-final.md)) fixed 20 website and job issues. R1 to R13 are open realm findings that need a new realm version: for example, expert-quiz answers can be derived from chain data (so the quiz is paused for medical, legal, finance and coding and badges come from moderator-reviewed applications), and a missed commit is penalised even during an outage.
- **Practice mode (`/demo`)** is not live yet.
- **Scripted test raters** ("Test rater N") are run by the builder and are labelled on the leaderboard; some seats in the cases above are the builder's own two wallets, so results show the mechanism, not independent human judgement.
- **Ranking tasks** can tie when there are 4 answers (no ruling); 3 answers is recommended.
- **The drawer is trusted.** Biasing a draw needs the drawer's secret chain; v1's old public draw path can be steered by timing and is not used by v2.
- Rubric measures agreement with a staked jury, not truth, and does not detect AI use by jurors.

## For judges: test in 10 minutes

1. Open <https://rubric-jury.vercel.app> and browse the Leaderboard, Open cases and a settled case. No wallet needed.
2. Check the numbers: open any of cases #8 to #13 on gnoweb and compare votes and rulings.
3. To try voting yourself, follow <https://rubric-jury.vercel.app/testers>: install Adena (desktop Chrome), turn on Testnet Mode and choose Onyx, get test GNOT at <https://faucet.gno.land>, register and stake 2 GNOT, wait about 10 minutes, then seal, keep the salt file, and reveal when you are drawn. Real timers are long, so a draw and the full vote may take hours.
4. Read the rules in the source on Gno.land, and the tests: `npm test` in `web/` (232 tests in 19 files) and `gno test` for the contracts.

## Checklist before submitting

- [x] Demo video link added (https://youtu.be/K4-qqEyTCJs, 2:13).
- [ ] Re-check the numbers against the live site and `docs/demo/live-data-public.json`.
- [ ] Confirm the DoraHacks track and team details.
