# Rubric demo video v3: timed script (supersedes SCRIPT-v2.md)

Voice `en-US-BrianNeural` at rate -5%. Word count of the spoken text: **315** (limit 400). Total speech time **115 s**; planned length **3:00** (the gaps are cursor/typing time with no talking).
Times are planned from the real voice (edge-tts word boundaries), so each 'click lands on' time is when that spoken word starts. They move a little if the text changes.
Screens: rubric-jury.vercel.app on rubric/v2. Every number comes from `docs/demo/live-data-public.json`, re-read at block 1780483 (2026-12-11 11:00 UTC); the full `live-data.json` stays local and git-ignored. The footage is real pages of the live site, captured read-only at 1440x900, light mode. Any scripted rater is labelled 'Test rater N'.

## Shot table

| # | Spoken sentence | Planned start-end | On-screen action / cursor | Click lands on (word @ time) |
|---|---|---|---|---|
| 1 | Who checks the AI? Usually one rater, alone. | 0:00.5-0:04.2 | none (logo intro) | alone @ 0:03.3 |
| 2 | Rubric uses a staked jury of humans and an AI judge, on Gno.land. | 0:06.7-0:11.2 | indigo ring on each card as it is named | staked @ 0:07.7 |
| 3 | Anyone can post a task and fund the reward. Here are tasks people have posted, waiting in the pending review queue. | 0:15.5-0:22.1 | cursor to the first request, click 'Show task' | queue @ 0:21.4 |
| 4 | The owner or a moderator approves a task before any rater sees it. Approved tasks become cases. | 0:24.9-0:31.6 | cursor on the 'Approved' list | approves @ 0:26.6 |
| 5 | Each case shows the prompt, two answers, the rubric, and who posted and approved it. | 0:34.5-0:39.4 | cursor to the prompt, the answers, the rubric | prompt @ 0:35.5 |
| 6 | Then the chain draws a jury at random, weighted by stake. Every juror seals a vote with a secret salt, then reveals it. | 0:45.5-0:52.4 | cursor along the phase tracker | draws @ 0:46.3 |
| 7 | Case nine ended three to nothing: answer A won. Every seat and every vote is public. | 0:58.5-1:04.4 | camera pan, indigo rings on the seats and the tally | nothing @ 0:59.9 |
| 8 | The AI judge's reasoning appears after the count, and it changes nothing. | 1:10.5-1:14.8 | cursor to the reasoning panel | reasoning @ 1:11.6 |
| 9 | The AI judge is Gemini. It stakes GNOT and votes like a human, on the same leaderboard. | 1:30.5-1:36.3 | cursor to the Gemini row | Gemini @ 1:31.6 |
| 10 | Gemini's vote matched the final ruling in all seven cases it sat on — though in four, during the outage, it was the only vote revealed. | 1:38.6-1:46.7 | none | matched @ 1:39.7 |
| 11 | Experts get a badge from a moderator. Erling holds a provisional coding badge, approved after a moderator reviewed his application. | 1:50.5-1:58.4 | cursor to Erling's badge | Erling @ 1:53.0 |
| 12 | Medical and coding cases seat only badge holders. | 2:00.2-2:04.0 | cursor to the two rows, then the Experts only tag | Medical @ 2:00.3 |
| 13 | Six testers joined the live test: John, Dracarys, Erling, Bronxx, Diana and Frank. | 2:06.5-2:13.2 | cursor down the rows | Six @ 2:06.6 |
| 14 | Five were drawn so far, all at 100% agreement. Cases 11 and 12 were decided by human testers only, with no AI on the jury. | 2:14.7-2:24.3 | none | Five @ 2:14.8 |
| 15 | In cases nine to thirteen, fifteen of fifteen seats were sealed and revealed. The only missed seats were the builder's own two wallets, during the Onyx outage. | 2:25.8-2:35.4 | none | fifteen @ 2:27.8 |
| 16 | When the network went down, the site showed a clear warning, switched to a backup node, and votes stayed safe on chain. | 2:37.4-2:44.1 | none | warning @ 2:40.0 |
| 17 | Testers asked for clear warnings: locked wallet or network down, the site tells you. | 2:45.1-2:50.4 | none | Testers @ 2:45.2 |
| 18 | A reusable jury package for any Gno app. Try it at rubric-jury.vercel.app, and find the code on GitHub. | 2:51.5-2:58.8 | none | reusable @ 2:51.8 |

## Sections

- 0:00.0-0:15.0 Hook
- 0:15.0-0:45.0 Request: post and approve
- 0:45.0-1:30.0 Jury: draw, seal, reveal, result
- 1:30.0-1:50.0 AI judge
- 1:50.0-2:06.0 Experts
- 2:06.0-2:37.0 Real test
- 2:37.0-2:51.0 Outage
- 2:51.0-3:00.0 Close

## Storyboard (one line per shot)

1. 3D Rubric Jury logo spins in on white with an indigo glow; title 'Who checks the AI?'
2. Logo settles; three floating cards: Staked, Random, Humans + AI judge
3. Live Pending review page tilts in; indigo ring on the first request, then the cursor clicks 'Show task'
4. Live Pending review, 'Approved' filter, rings on approved requests
5. Live case 9 page: rings on the prompt, the answers and the rubric
6. Case 9 phase tracker lights up: Drawn, Commit, Reveal, Settled
7. Case 9 pans down to the settled box, the three seats and the counted votes
8. Case 9 reasoning panel with an indigo ring
9. Live leaderboard, indigo ring on the 'Gemini judge' row
10. Leaderboard with chips '7 of 7' and '4: only vote revealed (outage)'
11. Leaderboard zoom on Erling's 'Coding expert, provisional' badge, indigo ring
12. Open cases list: coding and medical rows ringed, then case 6 'Experts only' tag
13. Full leaderboard, indigo rings down the tester rows
14. Chips '5 drawn · 100%' and 'No AI on #11, #12'; case 12 page
15. Chips '15/15 · 25/33 overall'
16. Illustration of the site's warning message (text from the app), labelled as such
17. Caption line shown big
18. Logo, URL pill, GitHub line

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

`docs/demo/audio/music/music.mp3` (placed by the owner). No credit appears in the video; the owner puts it in the YouTube description.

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
