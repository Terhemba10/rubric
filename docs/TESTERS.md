# Rubric testers

This page matches the site's /testers page (https://rubric-jury.vercel.app/testers). Keep the two in step.

## Copy-paste invite

> Hi! I built **Rubric** for a Gno.land hackathon: you check AI answers, a jury votes, and people who agree with the jury earn GNOT. It runs on a test network, so the money is free test money and has no value.
> It takes about 10 minutes on a laptop with Chrome (then a bit of waiting).
> Start here: https://rubric-jury.vercel.app/testers
> When you are done, I would love your feedback, good or bad, in this short form: https://github.com/Terhemba10/rubric/issues/new?template=tester-feedback.yml
> No GitHub account? Just reply to the person who sent you this.
> Thank you!

## Testers

Thank you for trying Rubric. It takes about 10 minutes, then a little waiting.

**What Rubric is.** You check AI answers, a staked jury votes, and people who agree with the jury earn GNOT. It runs on a test network, so the money is free test money with no real value.

- Testnet only (Gno.land Onyx), **test GNOT only**. The code is unaudited.
- **Desktop Chrome with the Adena wallet** only for now. Phones can look but cannot vote.
- Real people's votes count: if you are drawn, your vote helps decide a test case.
- Jurors named "Test rater N" are wallets run by the builder from scripts, to fill juries. The AI judge is Google Gemini.
- The public chain server is sometimes slow. If a banner appears, wait and reload: your votes are safe on chain.

## Step by step

1. **Install Adena and create a wallet.** Desktop Chrome only ([adena.app](https://adena.app)). Then put the wallet on the Onyx testnet:
   - Open the **Change Network** page in Adena (Sidebar Menu, then Settings).
   - Turn on the **Testnet Mode** toggle ("Enable to show testnet networks"). Testnet networks are hidden until you do.
   - In the Gno.land group, choose **Onyx** (chain ID `onyx-1`). It should be built in.
   - If you do not see Onyx, with Testnet Mode on click the **+** button next to the Gno.land group. On the **Add Custom Network** page enter Network Name `Onyx`, RPC URL `https://rpc.onyx.testnets.gno.land:443` and Chain ID `onyx-1`, then click **Save**. The Indexer URL can stay empty. The explorer is `https://onyx.testnets.gno.land`.
   - Only add networks from sources you trust.
2. **Get test GNOT** at <https://faucet.gno.land>.
3. **Open Rubric and choose "Earn GNOT by checking AI"** at <https://rubric-jury.vercel.app>.
4. **Register and stake 2 GNOT.** The minimum is 1 GNOT; 2 leaves room for fees. Pick your areas.
5. **Wait about 10 minutes.** Your stake counts in draws only after that.
6. **Check whether you were drawn.** Look at Open cases and My record for "You've been drawn". Jurors are drawn at random when the drawer runs, so it can take a while and a draw is not guaranteed.
7. **Open the case and pick an answer, then Seal.** **A salt file downloads before Adena opens: keep it.** Without it you cannot reveal, and you lose part of your stake.
8. **Reveal when the reveal phase opens.** After the commit phase ends. The page tells you the time.
9. **See your result in "Why did I win or lose?"** When the case settles, open it. Your record is on My record and the Leaderboard.

## Optional extras

- Apply as an expert: a moderator reviews your answers and grants the badge. Expert cases seat only badge holders.
- Telegram alerts on My record ("Get alerts on your phone — optional"). Everything works without it.
- Post your own task with "Get my AI checked". A moderator approves it first. Use made-up or textbook examples only.
- Practice: shortened timers on a separate realm, kept off the leaderboard (when it is live).

## Tell us how it went

Fill in the Tester feedback form: <https://github.com/Terhemba10/rubric/issues/new?template=tester-feedback.yml>. No GitHub account? Just reply to the person who sent you this. Please do not include seed phrases or private keys.

Progress so far: [testers-log.md](testers-log.md).
