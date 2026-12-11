# Rubric demo video v3: timed script (supersedes SCRIPT-v2.md)

Voice `en-US-BrianNeural` at rate -5%. Word count of the spoken text: **336** (limit 400). Total speech time **120 s**; planned length **3:00** (the gaps are cursor/typing time with no talking).
Times are planned from the real voice (edge-tts word boundaries), so each 'click lands on' time is when that spoken word starts. They move a little if the text changes.
Screens come from the live site (rubric-jury.vercel.app on rubric/v2). Every number comes from `docs/demo/live-data-public.json` (the full `live-data.json` stays local and git-ignored); re-run `scripts/live-data.ts` on recording day. Any scripted rater is labelled 'Test rater N'.

## Shot table

| # | Spoken sentence | Planned start-end | On-screen action / cursor | Click lands on (word @ time) |
|---|---|---|---|---|
| 1 | Who checks the AI? Usually one rater, alone. | 0:00.5-0:04.2 | none (logo intro) | alone @ 0:03.3 |
| 2 | Rubric uses a staked jury of humans and an AI judge, on Gno.land. | 0:06.7-0:11.2 | indigo ring on each card as it is named | staked @ 0:07.7 |
| 3 | Anyone can post a task. Connect Adena, pick the type and a domain, then type your task. | 0:15.5-0:21.2 | post from 'Terhemba - 2' (g1flg0…64d): click 'Connect', click type and domain, click the task box, typing effect | type @ 0:18.6 |
| 4 | The cost box shows the reward and a deposit, so you know the price before you post. | 0:25.0-0:30.0 | cursor circles the cost box; click 'Post'; Adena approve | cost @ 0:25.3 |
| 5 | A moderator approves it, and it goes live. | 0:33.8-0:36.6 | approve from 'Terhemba' (g17zes…202, already a moderator): click 'Approve' | approves @ 0:34.7 |
| 6 | Now the jury. When a task goes live, the chain draws jurors at random, weighted by stake. | 0:45.5-0:51.2 | cursor to the 'Jury' panel | draws @ 0:48.5 |
| 7 | Open the case, read the rubric, and pick an answer. Then seal your vote. Your salt file downloads: keep it safe. | 0:54.1-1:01.2 | click an answer, click 'Seal vote', Adena approve | Seal @ 0:57.5 |
| 8 | When voting ends, reveal. | 1:04.1-1:05.9 | click 'Reveal', Adena approve | reveal @ 1:05.0 |
| 9 | Case nine ended three to nothing: answer A won, and each juror earned 0.4 GNOT. | 1:08.8-1:14.7 | cursor to the result and the earned amount | nothing @ 1:10.2 |
| 10 | Tap Why did I win or lose, and you see your vote, the ruling, and your reward. | 1:17.5-1:22.1 | click 'Why did I win or lose?' | Tap @ 1:17.6 |
| 11 | The AI judge is Gemini. It stakes GNOT and votes like a human, on the same leaderboard. | 1:30.4-1:36.2 | cursor to the 'Gemini judge · AI' row | Gemini @ 1:31.5 |
| 12 | Its reasoning shows on the case page, after the count. | 1:37.2-1:40.4 | cursor to the reasoning panel | reasoning @ 1:37.5 |
| 13 | Gemini's vote matched the final ruling in all seven cases it sat on — though in four, during the outage, it was the only vote revealed. | 1:41.3-1:49.4 | none | matched @ 1:42.4 |
| 14 | To judge medical or coding cases, apply as an expert. A moderator reviews it, and then you get a badge. | 1:50.5-1:57.0 | click 'Apply as an expert', fill the form, submit | apply @ 1:52.8 |
| 15 | Medical and coding cases seat only badge holders. | 1:58.9-2:02.7 | cursor to the 'experts only' tags | Medical @ 1:59.0 |
| 16 | Six testers joined the live test: John, Dracarys, Erling, Bronxx, Diana and Frank. | 2:05.5-2:12.2 | cursor down the leaderboard rows | Six @ 2:05.6 |
| 17 | Five were drawn so far, all at 100% agreement. Cases 11 and 12 were decided by human testers only, with no AI on the jury. | 2:13.7-2:23.3 | cursor to cases 11 and 12 in the list | Five @ 2:13.8 |
| 18 | In cases nine to thirteen, fifteen of fifteen seats were sealed and revealed. The only missed seats were the builder's own two wallets, during the Onyx outage. | 2:24.8-2:34.4 | none | fifteen @ 2:26.8 |
| 19 | When the network went down, the site showed a banner and switched to a backup node. Votes stayed safe on chain. | 2:36.5-2:43.1 | none | banner @ 2:38.8 |
| 20 | Testers asked for clear warnings: locked wallet or network down, the site tells you. | 2:44.5-2:49.8 | none | Testers @ 2:44.6 |
| 21 | A reusable jury package for any Gno app. Try it at rubric-jury.vercel.app, and find the code on GitHub. | 2:51.5-2:58.8 | none | reusable @ 2:51.8 |

## Sections

- 0:00.0-0:15.0 Hook
- 0:15.0-0:45.0 Request: post a task
- 0:45.0-1:30.0 Jury: draw, seal, reveal, result
- 1:30.0-1:50.0 AI judge
- 1:50.0-2:05.0 Experts
- 2:05.0-2:36.0 Real test
- 2:36.0-2:51.0 Outage
- 2:51.0-3:00.0 Close

## Storyboard (one line per shot)

1. 3D Rubric Jury logo spins in on white with an indigo glow; title 'Who checks the AI?'
2. Logo settles; three floating cards: Staked, Random, Humans + AI judge
3. Live /post page flies in tilted, then straightens; the task types in letter by letter
4. Cost box glows with an indigo ring; chips for reward and deposit
5. Pending review list; the row turns green; the case appears in the open list
6. Case page shows the jury being drawn; seats fill one by one
7. Case page tilted in; Seal button glow; download bar flashes
8. Reveal button glow
9. Real settled case 9 zooms in; 3-0 and the earned chips pulse with indigo rings
10. 'Why did I win or lose?' panel opens
11. Leaderboard zoom with an indigo ring on 'Gemini judge · AI'
12. Case 9 page: the AI reasoning panel fades in
13. Chips '7 of 7' and '4 of them: only vote revealed (outage)' (honest note)
14. Live /apply page, then the moderator's Review applications, then the badge on My record (a REAL tester applies, never the owner's wallets; if none has applied and been approved by recording day, stop at /apply)
15. Open medical and coding cases with the 'experts only' tag
16. Leaderboard with the six tester names, indigo rings in turn
17. Chips '5 drawn · 100%' and 'No AI on #11, #12'
18. Chips '15/15 · 25/33 overall'
19. Real outage banner, then the normal page again
20. Caption line shown big; the real locked-wallet message only if it is deployed before recording
21. Logo, URL pill, GitHub line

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

## Poster and approver (wallets), user decision

- Post the task from "Terhemba - 2" (g1flg0…64d). Approve it from "Terhemba" (g17zes…202), which is already a moderator (Moderators() lists only g17zes…202, checked on chain). No chain write and no realm change.
- Shot 14 (expert): a REAL tester applies (the user is asking Erling or another friend). The owner's own wallets are never the applicant. If nobody has applied and been approved by recording day, the shot stops at /apply and says approval is reviewed by a moderator.
- What a real approval needs, step by step: (1) the applicant is a registered, staked rater and opens /apply in Adena; (2) picks a non-general domain (e.g. coding), fills years, a short summary (20+ characters), a link (optional) and 3 to 5 answers to the domain questions, then signs the form in Adena (a signature, not a transaction); (3) the moderator (Terhemba g17zes…202) opens Review applications, connects Adena and signs in (signature), reads the application and clicks "Approve and grant badge", then approves the grant transaction in Adena; (4) the applicant's My record shows the badge. Applications are private and deleted after a decision, so only the applicant's own screen or the badge proves it; the applicant must agree to be filmed and uses only test text.
