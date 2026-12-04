# Rubric: brief for Claude Code (read this fully before writing any code)

Hackathon: Gnome Tavern (Gno.land, DoraHacks). Deadline 2026-12-18 01:00 UTC.
Judging: technical quality 40%, user appeal 20%, creativity 20%, docs + demo 20%.
Required: live deployment on Gno testnet + link, public repo, a real Gno realm/package, README, demo video, short description.
Name rule: project name must NOT start with "Gno" or imply official Gno.land branding. Working name: Rubric.

## One-line pitch
Kleros-style juries meet Sapien-style evaluator records, as a reusable Gno package, with an AI judge that has to earn its rank like every human.

## The real-life problem
People who evaluate AI (raters, annotators, AI trainers) cannot prove their quality. Their record is locked inside each platform.
Rubric gives every evaluator (human or AI) a public, verifiable accuracy record, earned by agreeing with a staked jury on public calibration tasks.

## Proven references (study the ideas, write our own code)
- Kleros (Ethereum/Arbitrum): stake-weighted random jurors, commit hashed vote, reveal, appeal; majority rewarded, minority loses part of stake. Read their docs/yellow paper for mechanism; do not copy code.
- Sapien (Base): contributors stake, peer validation, public reputation from accuracy, reputation gates harder work.
- Gnome Tavern check (192 entries, 2026-12-04): no entry mentions jury, juror, rubric, rater or annotator.

## Network (verified 2026-12-04, docs.gno.land/resources/gnoland-networks)
Use Onyx: chain ID onyx-1, RPC https://rpc.onyx.testnets.gno.land:443, faucet available.
Topaz, Sapphire, Test13 are archived. Pearl/Betanet retired. Staging down. Mainnet has no faucet: never use.
gnomcp's built-in profiles may still point to old testnets: add an Onyx profile by hand.
Onyx runs mainnet code. Read CURRENT docs and current example realms (e.g. gno.land/r/gnoland/wugnot) before writing syntax. Do not trust memory.

## Architecture
1. jury/p/jury  (pure package, importable by ANY realm: this is the reusable part)
   - Case lifecycle: Open -> Commit -> Reveal -> (Appeal) -> Final
   - Juror selection: stake-weighted, random (see Randomness below)
   - Commit = hash(vote + salt + juror address); reveal checks hash
   - Coherence: jurors matching final majority rewarded; minority and non-revealers lose part of stake
   - Appeal: anyone pays a fee, new round with more jurors (e.g. 2n+1)
   - Ties, no-reveal, too few jurors: explicit, tested rules
   - Integer math only, no floats; no dust left behind
2. jury/r/rubric  (the app realm, uses the package)
   - Tasks: a prompt + 2 AI answers (A/B) or 1 answer + 1-5 rubric score
   - Evaluators register, stake test GNOT, get drawn onto cases
   - Evaluator record: cases, coherence rate, stake won/lost, by category
   - AI judge is a normal registered evaluator with its own key, ranked on the same board
   - Render(): home, leaderboard, evaluator/<addr>, case/<id> (with phase, votes after reveal), how-it-works
3. judge/  (the AI judge agent, TypeScript)
   - Own key, own stake. Reads open cases, asks the LLM to score, commits, later reveals. Stores salt safely.
   - Anthropic API key from env only. Never commit keys or mnemonics.
4. web/  (optional polish, only after 1-3 work): Next.js, LIGHT mode default, dark toggle remembered (storage in try/catch), Adena wallet for signing. Clean dashboard style: left sidebar, small uppercase labels, monospace numbers, one accent colour.

## Randomness (must verify, do not assume)
Find what Gno/Onyx offers for randomness in realms. Block hash / time based randomness can be influenced: document the weakness honestly.
Acceptable for hackathon: juror commit-reveal seeds combined, or a documented simple source. Write the README section "How jurors are chosen and how it could be gamed".

## Order of work (stop wherever time runs out; 1-2 alone is a complete entry)
1. Package + tests  2. Realm + Render + deploy on Onyx  3. AI judge agent  4. Seed 20-30 PUBLIC calibration tasks  5. Web app  6. Telegram bot for raters (only if time)

## Rules for tasks / data
NEVER use real tasks from Outlier, Turing, Micro1, Mercor or any client (confidentiality). Use public datasets or self-written tasks only. Credit any dataset used.

## Security and honesty (README section required)
Protects: hidden votes during commit; stake makes lazy/random voting costly; rules are public source on-chain.
Does not protect: collusion / bribery outside the chain; a majority that is wrong; weak randomness; testnet resets; unaudited code. "Majority = truth" is an assumption, say so.
Test GNOT only. No real money.

## Retention prize (keep in mind)
Judges later count unique users, transactions, other projects importing the package, community size. So: make the package easy to import (clear API, example realm, docs) and make joining as a rater easy.

## UPDATE after Step 0 (2026-12-04) - these override anything above
- Onyx runs gno v1.8.1. Use the v1.8.1 tag as the syntax reference. AVL is gno.land/p/nt/avl/v0 (paths carry /v0).
- Windows: gno/gnokey/gnomcp built from source. Run `gno test` via scripts/gno.sh (Docker, Linux gno). Docker Desktop must be running. gnomcp has a local one-line Windows fsync patch (report upstream later).
- Package path: register nym-rubric001 -> gno.land/p/nym-rubric001/jury and gno.land/r/nym-rubric001/rubric. If registration is costly or slow, fall back to the owner address.
- Randomness: NO native source. Use a rolling entropy pool: pool = sha256(pool || revealed salt) on every reveal. Draw = sha256(pool || caseID || height || time), in a LATER tx than case creation. Cold start: also mix in a hash each rater commits at registration. README must explain bias by last revealer and block proposer.
- New deploys are inert ~1 minute until approved: scripts and demo must wait for status "live".
- Storage deposit ~0.2 GNOT per 2 KB, faucet 50 GNOT/address/24h: keep per-vote records small, keep per-rater aggregates (not full history), minimum stake ~1 GNOT.
- Keys live in C:\Users\alumo\.rubric-secrets\ (outside repo). Never print or commit them.

## UPDATE: LIVE LAUNCH REQUIREMENTS (owner decision 2026-12-04) - overrides anything above
The product must run with ZERO installs for users except the Adena wallet. No Docker, no CLI, nothing on the owner's laptop.
- Realm + package: on Onyx. Gnoweb page works in any browser.
- Web app (web/): deploy to Vercel (owner already has an account). Users connect Adena, get test GNOT via a faucet link, rate. This is now REQUIRED, not optional.
- AI judge: runs in the cloud on its own (Vercel cron or small always-on host), signs with a JS client (verify @gnolang/gno-js-client / @gnolang/tm2-js-client work with Onyx v1.8.1). Judge key stored only in Vercel env secrets.
- Tests: move off local Docker. Add GitHub Actions CI that runs `gno test` on Linux on every push, plus a status badge in the README. scripts/gno.sh (Docker) stays only as an optional local tool.
- Check whether Adena works on mobile. If not, say so in the app ("vote from desktop").
- Onboarding in the app: connect wallet -> faucet link -> register + stake (min ~1 GNOT) -> first case. Must work for a first-time user in under 3 minutes.

## UPDATE: DESIGN (owner decision 2026-12-04) - overrides anything above
- LIGHT MODE ONLY. No dark mode, no theme toggle, do not follow the OS dark setting.
- Follow the approved design: https://claude.ai/artifact/F7DwwJL2vWguNt5dpCvBw8 (two screens: Overview and "Vote on a case").
- Colors: page #F7F8FA, cards #FFFFFF, borders #E4E7EC, text #101828, secondary text #475467, accent indigo #4338CA (hover #3730A3, soft #EEF0FF), success #067647 on #ECFDF3, warning #B54708 on #FFFAEB, loss #B42318.
- Fonts: Inter (body), Space Grotesk (headings), JetBrains Mono (numbers, addresses, case ids).
- Layout: left sidebar (Workspace: Overview, Open cases, Leaderboard, My record; Learn: How it works, Use the jury package, View realm source; "Onyx testnet" dot at bottom). Cards 14px radius, small UPPERCASE letter-spaced labels.
- Must work on a phone: sidebar stacks, tables scroll sideways.
- LOGO (chosen 2026-12-04): option B "The Jury": seven seats in an arc around a verdict tick, white on indigo #4338CA rounded square. File: web/public/logo.svg. Use it in the sidebar, as the favicon and in the README. Wordmark "Rubric" in Space Grotesk 700. At 16px the dots blur: for the favicon, test it and if needed use a simplified 5-dot version.
- 3D HOVER (owner request 2026-12-04): every card/section (summary cards, cases table, leaderboard, "how it works" steps, answer cards) tilts toward the mouse in 3D: perspective(900px), rotateX/rotateY up to 6 degrees from the pointer position, lift 4px, indigo border + soft indigo glow while hovered, smooth return on mouse leave (~140ms). The sidebar highlights the section the mouse is in (indigo pill + dot). Table rows get a light indigo hover. Respect prefers-reduced-motion (no tilt). On touch devices skip the tilt, keep the highlight. Keep it light mode.

## UPDATE: SCORE BOOSTERS (owner decision 2026-12-04) - build AFTER the realm, judge and web app work
Research checked against all 209 entries (2026-12-04): none mention Cohen's kappa / inter-rater agreement, LLM-judge position bias, a model-vs-model judge leaderboard, or Telegram.
Priority order (stop when time runs out):
1. AI JUDGE ARENA: more than one AI judge, each its own rater key + stake, labelled by model (e.g. "Claude Sonnet", "Claude Haiku"; add other providers only if the owner supplies keys). Leaderboard tab "AI judges" ranks them by agreement with the human-majority jury, per category. Anyone can plug in their own AI judge via the judge/ SDK or gnomcp (document how). Never claim a model is "best" overall: rankings are per category and per task set.
2. POSITION-BIAS CHECK: for A/B tasks each AI judge scores both orders (A,B) and (B,A). If the two verdicts disagree it abstains (does not commit) and logs "order-inconsistent". Show each AI judge's consistency rate on its profile.
3. HONEST AGREEMENT: show Cohen's kappa (chance-corrected) next to raw agreement % for every evaluator with enough cases (e.g. >= 10), computed from on-chain votes (in the web app is fine; in the realm only if cheap, integer basis points). Explain in "How it works": raw % overstates agreement.
4. SHAREABLE EVALUATOR CARD: Render path evaluator/<addr>/card returns a small on-chain SVG card (name, cases, agreement, kappa, top category, Rubric logo) + a "Copy link for your CV/LinkedIn" button in the web app. Light theme colors. Escape all user text.
5. TELEGRAM ALERTS (optional): opt-in bot message when you are drawn and before your reveal deadline, so raters don't lose stake. No private data stored beyond the chat id.
6. ADOPTION DEMO: a second tiny realm (e.g. gno.land/r/nym-rubric001/disputes, a simple escrow whose disputes are settled by the jury package) to prove the package is reusable. Link it in the README.
Skip: gold/honeypot questions (research shows colluders can detect them; the staked majority already covers quality).

## UPDATE: NO 3D MOTION (owner decision 2026-12-04, 22:51) - overrides the "3D HOVER" section above
- REMOVE the 3D tilt completely: no perspective/rotateX/rotateY, no lift (translateY), no pointer-following movement, on every card and page.
- Cards stay still. A plain hover is fine only for links, buttons and table rows (colour change, no movement).
- Keep the sidebar showing the current page/section (indigo pill + dot), but it must not depend on mouse-move tracking over cards.
- Remove any tilt-related code, hooks and CSS so nothing is left unused.

## UPDATE: ALERTS (owner decision 2026-12-04, 23:52) - build right AFTER the cloud jobs work, BEFORE booster 1
Raters must not lose stake because they were offline. Opt-in alerts by Telegram (first) and email (second).
- Connect: on the rater's profile, "Connect Telegram" (bot deep link with a one-time code, valid ~10 min, only issued to the connected wallet) and "Add email" (6-digit verification code). Prove wallet ownership before linking (signed message or connected Adena session).
- Alerts: drawn for case X (vote within ~2h) / reveal open / 30 min left to reveal (warn about the 20% penalty) / case settled with result and GNOT change. Every alert has a button/link to the case page. One-click unsubscribe; "stop" works in Telegram.
- Privacy: chat ids and emails NEVER go on chain. Store them off-chain in a small private DB (Turso or Vercel KV), keyed by wallet address. Store emails only after verification. Delete on disconnect.
- Sending: from the existing cloud tick job (it already sees draws/phases). No duplicate alerts (remember what was sent).
- Secrets: TELEGRAM_BOT_TOKEN in Vercel (owner creates the bot with @BotFather and pastes the token himself). Email provider key + a verified domain later; without a domain, ship Telegram only and say so.
- The booster-5 Telegram item is replaced by this section.
