# Rubric demo video: script

Target: under 3:00. Voice: `en-US-AndrewNeural`, rate -5%. `vo.py` reads the narration lines (lines starting with `> `) from this file, so edit the words here and re-run the pipeline.

Spoken fixes are applied in `vo.py` only (captions keep the real spelling): Gno.land is said "Gno dot land", GNOT is said "G-NOT", SHA-256 is said "S H A two fifty-six", CI is said "C I", short addresses are said by their first letters.

Scenes marked **[V2 PLACEHOLDER]** show a placeholder card because the real screen only exists once the v2 pages are live. The words of those scenes describe v2 and must be re-checked before the video is published.

## 1. The problem (about 20 s)

### Scene 1: Locked in
> AI answers are everywhere, but who says which one is good? The people who grade them work inside big platforms, and their skill stays locked in there. You can't check it, or take it with you.

## 2. What Rubric is (about 20 s)

### Scene 2: One jury for humans and AI
> Rubric is a jury on Gno.land. Humans and an AI judge grade the same answers, and one jury of staked raters ranks them all. Every vote has real tokens behind it, so careful work pays and guessing costs.

## 3. Beginner walkthrough with real case 9 (about 1:30)

### Scene 3: Wallet and faucet (clips 1)
> Let's join as a beginner, using real case nine. First, install the Adena wallet, a free browser extension. Then open the faucet and get free test GNOT. It's play money, so there's no risk.

### Scene 4: Connect, register, stake [V2 PLACEHOLDER] (clips 2, 3)
> Open the Rubric site, click connect, and approve in Adena. Register as a juror and stake some GNOT. That stake is your skin in the game. Then wait about ten minutes, until your stake is active.

### Scene 5: Get drawn [V2 PLACEHOLDER]
> When a case needs a jury, the chain draws jurors by stake and chance. Now you've been drawn.

### Scene 6: Read the case and the rubric
> Case nine asks: what is 15% of 80? Answer A says twelve. Answer B says fourteen. Read the task and the rubric, which lists what a good answer needs. Pick one, and seal your vote.

### Scene 7: Seal, salt, reveal [V2 PLACEHOLDER] (clips 4, 5, 6)
> Sealing hides your vote. Download your salt file and keep it safe, because you need it to reveal. When voting closes, reveal.

### Scene 8: Result and rewards
> Case nine ended three to nothing: answer A won. The jurors, g1flg0…64d with 5 GNOT staked, g17zes…202 with 4, and the AI judge, Gemini 3.6 Flash, each earned 0.166667 GNOT.

### Scene 9: Record and Telegram alerts [V2 PLACEHOLDER] (clip 7)
> Every vote lands on your public record. Connect Telegram, and you get an alert when you're drawn, so you never miss a case.

### Scene 10: Post a task [V2 PLACEHOLDER] (clip 8)
> And anyone can post a task with a reward. The owner approves it first, so jurors only see real work.

## 4. Under the hood (about 30 s)

### Scene 11: Commit and reveal
> Under the hood, votes are sealed with SHA-256 and revealed later, so nobody can copy a vote.

### Scene 12: The draw
> The draw is weighted by stake and uses a secret hash chain held by the drawer, so nobody can predict the jury. New jurors wait ten minutes before they count.

### Scene 13: Appeals, package, judge, tests
> Anyone can appeal to a bigger, fresh jury. The jury is a reusable package, its source is on chain, the Gemini judge runs in the cloud, and tests run in CI.

## 5. Honest limits and links (about 15 s)

### Scene 14: Limits and links
> Honest limits: a majority is not always right, this is testnet only, and the Gemini judge uses a free tier. Try it at rubric-web-rho.vercel.app.

## Facts used (all real, from case 9 on Onyx)

- Case 9 "e2e-test": what is 15% of 80? Answer A = 12, answer B = 14. Verdict: A won 3-0.
- Voters: juror g1flg0…64d (5 GNOT staked), juror g17zes…202 (4 GNOT), AI judge g1tx5c…txz, labelled "Gemini 3.6 Flash".
- Reward: +0.166667 GNOT each.
- Transaction links for the closing screen: `docs/transactions.md`.
- Site: https://rubric-web-rho.vercel.app (Onyx testnet).
