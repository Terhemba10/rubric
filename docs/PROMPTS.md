# Prompts for Claude Code (paste one at a time, wait for each to finish)

## Prompt 1: setup and verification (no app code yet)
Read docs/BRIEF.md fully. Do not write the jury code yet. Do this:
1. Install gnomcp from https://mcp.gno.dev (read its install script first). Add an Onyx profile (chain onyx-1, RPC https://rpc.onyx.testnets.gno.land:443) and check it can read and write.
2. Install gno + gnokey. Create three test keys: owner, judge (AI agent), rater1. Fund them from the Onyx faucet. Put no keys or mnemonics in the repo; add a .gitignore for .env and key files.
3. From CURRENT docs and current example realms, report the exact syntax for: realm functions (cur realm), caller/origin checks, receiving coins (OriginSend), sending coins from a realm (banker), avl trees, sha256 hashing, block height/time, and what randomness is available.
4. Deploy a tiny hello realm to Onyx to prove the pipeline works. Give me its gnoweb link.
5. Init git and a README stub. Stop and report.

## Prompt 2: the jury package
Write jury/p/jury as a pure Gno package following "Architecture 1" in docs/BRIEF.md: case lifecycle, stake-weighted juror selection, commit-reveal with salted hashes, coherence rewards and penalties, appeals, and explicit rules for ties, no-reveals and too few jurors. Integer math only. Keep the public API small and documented, because other realms should import it. Write thorough tests for every phase and edge case, run them, and fix failures. Never change a test just to make it pass without telling me why.

## Prompt 3: the Rubric realm
Write jury/r/rubric using the package ("Architecture 2"): tasks (A/B and 1-5 score), evaluator registration and staking, drawing jurors, evaluator records, and Render pages (home, leaderboard, evaluator/<addr>, case/<id>, how-it-works). Tests, then deploy to Onyx. Run a full case end to end with the test keys and give me every transaction link and the gnoweb pages.

## Prompt 4: the AI judge agent
Build judge/ in TypeScript ("Architecture 3"). It has its own key and stake, finds cases it was drawn for, asks the Anthropic API to score using the task's rubric, commits the hashed vote, saves the salt locally (git-ignored), and reveals in time. It logs its reasoning to a local file. API key from env only. Show it completing at least 3 cases on Onyx.

## Prompt 5: seed tasks
Write 20-30 public calibration tasks (self-written or from a public dataset with credit, never client work). Load them on Onyx. Then give me a short guide I can send to 10-20 people so they can join as raters with testnet GNOT.

## Prompt 6: web app (only if 1-5 are done)
Build web/ in Next.js + TypeScript, following "Architecture 4" in docs/BRIEF.md: light mode default, dark toggle, Adena wallet. Pages: Overview, Open cases (commit/reveal), Leaderboard, Evaluator profile, How it works. Read from the chain, no fake data. Check contrast in both themes.

## Prompt 7: README, demo, submission
Write README.md: problem, how it works (diagram), live links, how to import the package (example), how to run the judge, tests, "How jurors are chosen and how it could be gamed", "What it protects and what it doesn't", honest numbers of real raters. Write a 2-3 minute demo script. Then give me the DoraHacks submission text.
