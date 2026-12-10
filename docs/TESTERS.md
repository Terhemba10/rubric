# Rubric testers

## Copy-paste invite

> Hi! I built **Rubric** for a Gno.land hackathon: you check AI answers, a jury votes, and people who agree with the jury earn GNOT. It runs on a test network, so the money is free test money and has no value.
> It takes about 10 minutes on a laptop with Chrome (then a bit of waiting).
> Start here: https://rubric-jury.vercel.app/testers
> When you are done, I would love your feedback, good or bad, in this short form: https://github.com/Terhemba10/rubric/issues/new?template=tester-feedback.yml
> No GitHub account? Just reply to me with your feedback.
> Thank you!

## What Rubric is

Rubric is a marketplace on Gno.land where anyone can get their AI's work checked by a staked, randomly drawn jury, and get paid in GNOT for checking it. Jurors seal a vote, then reveal it; the majority decides, and the record of who agrees with the jury is public.

## Please read first

- It is a **testnet** (Gno.land Onyx). Only **test GNOT**, which has no real value.
- **Real people's votes count.** If you are drawn, your vote helps decide a test case.
- **Desktop Chrome with the Adena wallet** only for now. Phones can look but cannot vote.
- The public Onyx RPC is **flaky sometimes**. If a banner appears, wait and reload. Votes are safe on chain.
- Jurors named **"Test rater N"** are wallets run by the builder from scripts, to fill juries. The AI judge is **Google Gemini**.
- The code is unaudited.

## Step by step

1. **Install Adena** ([adena.app](https://adena.app)) in desktop Chrome and create a wallet, then **put it on the Onyx testnet**:
   - Open the **Change Network** page in Adena (the Adena guide lists it under Sidebar Menu, then Settings).
   - Turn on the **Testnet Mode** toggle ("Enable to show testnet networks"). Testnet networks are hidden until you do.
   - In the Gno.land group, choose **Onyx** (chain ID `onyx-1`). According to the Adena docs it is built in, so you should not need to add it.
   - If you do not see Onyx, add it as a custom network: with Testnet Mode on, click the **+** button next to the Gno.land group, and on the **Add Custom Network** page enter **Network Name** `Onyx`, **RPC URL** `https://rpc.onyx.testnets.gno.land:443` and **Chain ID** `onyx-1`, then click **Save**. (An Indexer URL is optional; you can leave it empty.) The explorer is <https://onyx.testnets.gno.land>.
   - Only add networks from sources you trust. These values are from the [Gno.land networks page](https://docs.gno.land/resources/gnoland-networks).
2. **Get test GNOT** at <https://faucet.gno.land>.
3. **Open** <https://rubric-jury.vercel.app>, connect Adena, and choose **Earn GNOT by checking AI**.
4. **Register and stake 2 GNOT.** (The minimum is 1 GNOT; 2 leaves room for fees.) Pick your areas.
5. **Wait about 10 minutes.** Your stake counts in draws only after that.
6. **Check whether you were drawn.** Look at **Open cases** and **My record** for "You've been drawn". Jurors are drawn at random when the cloud drawer runs, so it can take a while and a draw is not guaranteed.
7. **Open the case and pick an answer.**
8. **Seal.** A **salt file downloads before Adena opens: keep it.** Without the salt you cannot reveal, and you lose part of your stake.
9. **Reveal** when the reveal phase opens (after the commit phase ends).
10. **See the result.** When the case settles, open it and read **"Why did I win or lose?"**. Your record is on **My record** and the **Leaderboard**.

## Optional extras

- **Expert quiz:** earn a provisional badge for medical, legal, finance or coding. Expert cases seat only badge holders.
- **Telegram alerts:** on **My record**, "Connect Telegram" messages you when you are drawn or when reveal opens. Everything works without it.
- **Post your own task:** use "Get my AI checked". A moderator approves it first. Use made-up or textbook examples only.
- **Practice mode (`/demo`):** shortened timers, practice results kept off the leaderboard. *Being built; it may not be on the site yet.*

## Tell us how it went

Fill in the feedback form: <https://github.com/Terhemba10/rubric/issues/new?template=tester-feedback.yml>. It needs a GitHub account; if you do not have one, just reply to the person who sent you this. Please do not include seed phrases, keys or salt files. The only personal detail asked for is an optional GitHub handle.

Progress so far: [testers-log.md](testers-log.md).
