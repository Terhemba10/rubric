# Rubric v1 review and security audit

Scope: `jury/p/jury/` (incl. fairness_test.gno), `jury/r/rubric/`, `web/` (pages, components, lib/server incl. alerts/, app/api/*, globals.css), `judge/`, `scripts/`, `.github/workflows/`, `README.md`. v2 (`jury2`, `rubric2`) excluded.

Basis: repository source as provided, not verified against the deployed v1 on Onyx. No tests were run. Nothing was edited, committed or sent.

Result: no High-severity findings. No path found for an outsider to take funds from the v1 realm or package.

## Findings, ranked

### Medium

**M1. Salt backup file input is not keyboard-reachable** (`web/components/case-screen.tsx:478-481`)
The control is a `<label>` wrapping `<input type="file" hidden>`. `hidden` makes the input unfocusable and the label is not focusable.
Scenario: a keyboard-only or screen-reader juror clears site data or switches browser, cannot restore the salt, cannot reveal, and loses the non-reveal penalty on that seat.
Fix: use a visually-hidden input with a visible focus ring on the label, or a `<button>` that calls `input.click()`.

**M2. Wallet connect errors are invisible on case pages** (`web/components/case-screen.tsx:77, 284-297`; error stored at `wallet.tsx:89-98`, rendered only in `ui.tsx:358` PageHeader)
Scenario: Adena is on the wrong network or the user declines; they click "Connect Adena wallet" and nothing happens.
Fix: render `useWallet().error` in `CaseScreen` (or inside `WalletButton`).

### Low-medium

**L1. Unauthenticated callers can trigger Telegram API calls** (`web/app/api/alerts/route.ts:39`, `web/app/api/telegram/route.ts:13-24`, `web/app/api/tick/route.ts:45`)
`POST /api/alerts` with `action:"connect"` calls `setWebhook()` before the signature is verified. `GET /api/telegram` is commented "public and read-only" but also calls `setWebhook()` and returns Telegram's `last_error_message`. A flood can burn function time and Telegram rate limit; a failing `setWebhook` in `tick` throws before `runAlerts`, so the alerts pass is skipped.
Fix: call `setWebhook` only after `signedBy` succeeds (or drop it, `tick` already does it); do not let a `setWebhook` failure block `runAlerts`; make GET really read-only.

**L2. "Draw secret fixed before the case existed" is overstated** (`README.md:95`, `web/app/how-it-works/page.tsx:187`, `jury/r/rubric/rubric.gno:371-379`)
`SetDrawAnchor` is owner-callable at any time and nothing ties the anchor to a case's creation height. README:132 partly admits this, so the text contradicts itself.
Fix: reword to "the owner/drawer's secret chain, which the owner can restart". v1 is immutable, so wording only.

**L3. HELD_CASES is cosmetic on chain** (`web/lib/server/drawer.ts:13,35`, `rubric.gno:268`, `case-screen.tsx:317-333`)
`HELD_CASES` only stops the cloud drawer. Cases 3-7 are past the 975-block public-draw delay, and the UI shows every user a "Draw the jury" button. Any eligible rater (or a stake-heavy sybil) can draw at a chosen time, the public-path steering already documented in `fairness_test.gno`.
Fix: hide the button for held ids and say the hold is cosmetic, or only post cases once testers exist.

**L4. No LICENSE file** (README "Licence: To be decided")
Public repo for hackathon submission and for others to import the package.
Fix: add a LICENSE (e.g. MIT/Apache-2.0) and update the README line.

### Low

**L5. `SetDrawAnchor` accepts uppercase hex that can never match** (`rubric.gno:371-379` vs `SecretHash` lowercase output, `draw.gno:24-27`, check at `rubric.gno:277`)
`hex.DecodeString` accepts `A-F`; `SecretHash` returns lowercase, so every secret draw then fails until the owner resets. Fix: require lowercase or lowercase before storing. v1 immutable: operator note, fix in v2.

**L6. "Votes stay sealed until counted" is inaccurate after Reveal** (`web/app/how-it-works/page.tsx:169`, `render.gno:318`)
A Reveal transaction carries the vote in its arguments, so it is public on chain once sent. Only commit-phase hiding is real. README:143 is already worded correctly. Fix: say "hidden until each juror reveals".

**L7. One-step `TransferOwnership`** (`rubric.gno:416-419`)
A typo in the new address permanently loses NewTask, TakeTreasury, SweepSurplus, MarkAI. Fix: two-step handover in v2.

**L8. `.alert.success` is undefined** (`web/components/telegram-alerts.tsx:273`; `web/app/globals.css:122-124` defines only `.warning` and `.loss`). The "Connected" message is unstyled. Fix: add the rule or reuse an existing class.

**L9. Identical tab title on every page except /package** (`web/app/layout.tsx:13` template, only `/package` sets a title; WCAG 2.4.2). Fix: per-route `layout.tsx` exporting `metadata`.

**L10. Form control contrast and keyboard gaps** (`web/app/globals.css:127`, `:91`; sidebar)
Input border `#d0d5dd` on white is 1.47:1 (needs 3:1, WCAG 1.4.11). No skip link before the 7 sidebar links. `.table-card{overflow-x:auto}` scroll regions are not focusable. Fix: darker border (about `#8a94a6`), skip link, `tabIndex={0}` with role and label on scroll regions.

**L11. No security headers** (`web/next.config.ts`, `web/vercel.json`)
No CSP, `frame-ancestors` or Referrer-Policy. Adena's confirmation popup limits clickjacking impact. Fix: add headers in `next.config.ts`.

**L12. Alerts challenge not bound to the requesting site** (`web/lib/server/alerts/account.ts:24`, `challenge` action unauthenticated)
Anyone can request a challenge for any address and have a victim sign it on a look-alike page, then link the attacker's Telegram to the victim's wallet. Exposure is only public-on-chain jury activity. Fix: put the site origin in the signed text and verify it. Sessions (30 days) are also not revocable.

**L13. UI robustness and polish**
- `useQuery` key includes `version`, so the case page blanks to "Reading from Onyx…" and remounts after each tx (`case-screen.tsx`).
- `key={line}` duplicates when a rubric repeats a line (`case-screen.tsx:~124`), which logs a React warning.
- Plain `<a href="/how-it-works#draws">` instead of `Link` (`web/components/package-page.tsx:316`).
- Hard-coded "1 GNOT", "3 raters", "10-minute" in `web/app/page.tsx:50`, `web/app/cases/page.tsx:34`; they can drift from on-chain config.
- `getOpenCaseIds` is capped at 100; the Telegram status poll never stops.
- GitHub Actions are pinned by tag, not by commit SHA.
- Stray empty untracked `c/Users/` folder at the repo root.

## Checked and fine

- **Caller checks:** every realm function derives identity from `cur.Previous()`; none takes an address argument as identity. The Court lives in an unexported var and only copies are returned. No pointer or callback leaks.
- **Payments:** `receive` / `receive0` require `IsUserCall` before `OriginSend`, single-denom check; every non-payable function calls `noCoins`.
- **Solvency:** `assertSolvent` runs after every coin move. Accounting is consistent across abandoned-appeal refund, no-majority path (pot to treasury) and finalize remainder distribution. Amounts are capped by `MaxAmount`, penalties are at most the lock, `uniform` is unbiased.
- **Owner functions:** all owner-gated. `Draw` requires a direct user call; the secret must hash to the anchor; a failed draw reverts the anchor.
- **On-chain text rendering:** goes through `sanitize.InlineText` / `TableCell` / `block()`; the extra `$` escape is correct; names and categories are charset-restricted; SVG card uses `xmlEscape`.
- **Alerts auth:** webhook secret is an HMAC compared with `timingSafeEqual`; challenge tickets are MAC-bound to address, nonce and expiry; nonces single-use via atomic `INSERT OR IGNORE`; ADR-036 signature verified over exact bytes and address derivation matches; sessions MAC-bound.
- **Storage and errors:** all SQL parameterised, table names from a constant list; Telegram errors strip the token; Gemini key sent in a header and stripped from errors.
- **Cron and CI:** `/api/tick` checks `CRON_SECRET` with `timingSafeEqual`. `tick.yml` passes inputs via env and `curl --config` stdin, minimal permissions, checksum-verified gno binary.
- **Secrets:** scan of tracked files for Gemini, Anthropic, Telegram, GitHub, Turso and private-key patterns found nothing; `.gitignore` covers env, keys and mnemonics; scripts never print the seed.
- **Drawer and judge:** simulate before broadcasting, so a failing Draw does not publish its secret (README:135 accurate); chain-ID check before signing.
- **Web rendering:** no `dangerouslySetInnerHTML`; external links use `rel="noreferrer"`; nothing server-only reaches the client bundle; `evaluate` expressions built only from validated addresses and integers.
- **Design:** light-only enforced (`color-scheme: only light`); text contrast at least 5.2:1 for all pairs computed; tables scroll sideways and sidebar stacks on mobile.
- **README test counts** match (62 package, 38 realm, 1 example, 35 web).
- Documented limits (sybil pool fill, public-path steering, trusted owner/drawer) are not repeated as new findings.

## Could not verify

- That the deployed v1 on Onyx matches the repo source (not fetched with gnomcp).
- The fairness numbers quoted in README (e.g. 8 of 400, 281 of 1,500); tests were not run and only assert `hits <= 8` and `goodCount > 0`.
- Real Adena behaviour (`SignArbitrary`, mobile in-app browser), gnoweb rendering, browser console, keyboard and mobile rendering.
- Visual match against `docs/design/*.dc.html` (compared by reading only).
- Vercel Hobby honouring `maxDuration = 120`.
- That Gemini model name `gemini-3.6-flash` and Claude beta flag `server-side-fallback-2026-07-01` exist.
- `InlineText` coverage beyond the escape set that was read.
