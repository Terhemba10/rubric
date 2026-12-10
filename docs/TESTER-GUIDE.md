# Tester guide

Thank you for trying Rubric. It takes about 10 minutes of your time, plus waiting.

**Please read first**

- This is a **testnet** (Gno.land Onyx). Only **test GNOT** is used; it has no value. No real money is involved.
- **Real people's votes count.** If you are drawn, your vote helps decide a real test case.
- Desktop **Chrome** with the **Adena** wallet only for now. Phones can look but cannot vote.
- The public Onyx testnet RPC is **flaky sometimes**. If a banner appears, wait and reload. Your votes are safe on chain.
- Jurors named **"Test rater N"** are wallets run by the builder from scripts, to fill juries. The AI judge is **Google Gemini**.
- The code is unaudited.

## Steps

1. **Install Adena** ([adena.app](https://adena.app)) in desktop Chrome, create a wallet and switch it to the Onyx testnet.
2. **Get test GNOT** at <https://faucet.gno.land>.
3. **Open** <https://rubric-jury.vercel.app>, connect Adena, and choose **Earn GNOT by checking AI**.
4. **Register and stake** (the minimum is 1 GNOT). Pick your areas. Your stake counts in draws after about 10 minutes.
5. **Wait to be drawn.** Jurors are drawn at random when the cloud drawer runs, so it can take a while and a draw is not guaranteed. Telegram alerts are optional: on **My record**, press "Connect Telegram" to get a message when you are drawn.
6. **Vote.** Open your case, pick an answer and press **Seal**. A **salt file downloads before Adena opens: keep it.** Without the salt you cannot reveal, and you lose part of your stake. After the commit phase ends, press **Reveal**.
7. **See the result.** When the case settles, open it and read **"Why did I win or lose?"**. Your record is on **My record** and the **Leaderboard**.

## Practice mode (`/demo`)

Practice mode lets you try the whole flow in minutes instead of hours, with shortened timers and results kept off the leaderboard. *It is being built and may not be on the site yet.* If `/demo` is not there, use the steps above.

## Tell us how it went

Please fill in the short feedback form: <https://github.com/Terhemba10/rubric/issues/new?template=tester-feedback.yml>. A GitHub account is needed; if you do not have one, tell the person who sent you this guide. Do not include seed phrases, keys or salt files. The only personal detail asked for is an optional GitHub handle.
