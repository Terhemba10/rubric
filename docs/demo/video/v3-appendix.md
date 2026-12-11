
## Numbers used (all from `docs/demo/live-data-public.json`, read 2026-12-11 09:44 UTC; re-run `scripts/live-data.ts` on recording day and update)

- Case 9, "Which summary is better?": answer A won 3-0; each juror's delta +0.4 GNOT (Erling, Terhemba g17zes…202, Gemini judge).
- Gemini sat on 7 cases (#1-#5, #8, #9), matched the ruling in 7 of 7; in #2-#5 it was the only revealed vote.
- Cases #11 and #12: three human testers each, no AI seat.
- Seats sealed and revealed: #9-#13 15 of 15 (spoken); 25 of 33 over all 11 settled cases is shown only as a caption chip. The only missed seats were the builder's own two wallets, during the Onyx outage.
- Testers: John, Dracarys, Erling, Bronxx, Diana, Frank. 5 drawn so far, all at 100% agreement (Diana is staked, not drawn yet).
- Short addresses: first 6 + last 3 characters.

Wording the lead fixed, used as written in the script: "Cases #11 and #12 were decided by human testers only, with no AI on the jury"; "#9–#13: 15 of 15 seats sealed and revealed. Across all 11 settled cases: 25 of 33 (8 seats were missed during the Onyx outage)"; "Gemini's vote matched the final ruling in all 7 cases it sat on" plus the note about #2-#5; "6 testers, 5 drawn so far, all at 100% agreement".

## Pronunciation (Brian, rate -5%)

- Gno.land is spoken "Know land", Gno app "Know app", GNOT "G-NOT", `rubric-jury.vercel.app` "rubric-jury dot vercel dot app". Numbers in the spoken text are written as words so the voice reads them right; captions keep digits and the real spelling.
- Adena is sent as the plain word (no phoneme control in edge-tts); please check by ear.

## Music

`docs/demo/audio/music/music.mp3` (placed by the owner). Add the credit line once its source and licence are known (the earlier sample used "prettyjohn1 via Pixabay").

## Screens and actions to record on the live site (1440x900, light mode)

The user does every Adena approval; nothing with a seed phrase, private key, env value, Vercel setting or Telegram bot token on screen; addresses in short form only.

1. /post: Connect, type and domain, typing the task, the cost box (reward + deposit), Post, Adena approve (user clicks Approve).
2. Moderator: Pending review, Approve on the new request (moderator wallet; user clicks).
3. The new case appearing as open, then drawn.
4. Case page for a case the user is drawn on: pick an answer, Seal vote (salt file download bar), Adena approve (user), Reveal, Adena approve (user).
5. Settled case 9: 3-0 result, earned 0.4 GNOT, "Why did I win or lose?".
6. Case 9 page with the Gemini reasoning panel; the leaderboard with "Gemini judge · AI" and the six tester names.
7. /apply form (and a real approved application only if one exists by then; no fake approval); open medical (#6) and coding (#7) cases with the experts-only tag.
8. Cases #11 and #12 pages (human-only jury); the chips use data from live-data.json.
9. The real outage banner (only if one can be captured honestly; otherwise use the logged wording as a caption) and the locked-wallet message only if it is deployed before recording.
10. Closing: live link and GitHub repo page.

## Poster and approver (wallets)

- Plan: post the task from "Terhemba" (g17zes…202); approve it from "Terhemba - 2" (g1flg0…64d). g1flg0…64d is NOT a moderator today (Moderators() lists only g17zes…202), so this needs the owner to add it as a moderator first (the user decides).
- Alternative (needs no chain change): post from "Terhemba - 2" (g1flg0…64d) and approve from "Terhemba" (g17zes…202), which IS a moderator. The shot table works either way; only the wallet labels in shots 3-5 swap.
