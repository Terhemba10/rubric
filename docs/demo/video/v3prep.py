# PART G prep: times the v3 script with the real voice and writes docs/demo/SCRIPT-v3.md.
# usage: python -I v3prep.py script   (voice per shot -> vo3/, then SCRIPT-v3.md)
import asyncio, json, re, subprocess, edge_tts, sys
VOICE, RATE = "en-US-BrianNeural", "-5%"
SAY = [("rubric-jury.vercel.app", "rubric-jury dot vercel dot app"), ("Gno.land", "Know land"), ("Gno app", "Know app"), ("0.4 GNOT", "zero point four G-NOT"), ("100%", "one hundred percent"), ("11 settled", "eleven settled"), ("15 of 15", "fifteen of fifteen"), ("25 of 33", "twenty-five of thirty-three"), ("cases 11 and 12", "cases eleven and twelve"), ("Cases 11 and 12", "Cases eleven and twelve"), ("cases 9 to 13", "cases nine to thirteen"), ("In cases 9 to 13", "In cases nine to thirteen"), ("all 7 cases", "all seven cases"), ("Eight seats", "Eight seats"), ("GNOT", "G-NOT"),
       ("README", "read me"), ("v1 to v4", "versions one to four")]
def say(t):
    for a, b in SAY: t = t.replace(a, b)
    return t
# sections: (title, start s, end s)
SEC = [("Hook", 0, 15), ("Request: post a task", 15, 45), ("Jury: draw, seal, reveal, result", 45, 90), ("AI judge", 90, 110),
       ("Experts", 110, 125), ("Real test", 125, 156), ("Outage", 156, 171), ("Close", 171, 180)]
# (section index, spoken sentence(s), storyboard, on-screen action / cursor, anchor word the click lands on)
S = [
 (0, "Who checks the AI? Usually one rater, alone.", "3D Rubric Jury logo spins in on white with an indigo glow; title 'Who checks the AI?'", "none (logo intro)", "alone"),
 (0, "Rubric uses a staked jury of humans and an AI judge, on Gno.land.", "Logo settles; three floating cards: Staked, Random, Humans + AI judge", "indigo ring on each card as it is named", "staked"),
 (1, "Anyone can post a task. Connect Adena, pick the type and a domain, then type your task.", "Live /post page flies in tilted, then straightens; the task types in letter by letter", "post from 'Terhemba - 2' (g1flg0…64d): click 'Connect', click type and domain, click the task box, typing effect", "type"),
 (1, "The cost box shows the reward and a deposit, so you know the price before you post.", "Cost box glows with an indigo ring; chips for reward and deposit", "cursor circles the cost box; click 'Post'; Adena approve", "cost"),
 (1, "A moderator approves it, and it goes live.", "Pending review list; the row turns green; the case appears in the open list", "approve from 'Terhemba' (g17zes…202, already a moderator): click 'Approve'", "approves"),
 (2, "Now the jury. When a task goes live, the chain draws jurors at random, weighted by stake.", "Case page shows the jury being drawn; seats fill one by one", "cursor to the 'Jury' panel", "draws"),
 (2, "Open the case, read the rubric, and pick an answer. Then seal your vote. Your salt file downloads: keep it safe.", "Case page tilted in; Seal button glow; download bar flashes", "click an answer, click 'Seal vote', Adena approve", "Seal"),
 (2, "When voting ends, reveal.", "Reveal button glow", "click 'Reveal', Adena approve", "reveal"),
 (2, "Case nine ended three to nothing: answer A won, and each juror earned 0.4 GNOT.", "Real settled case 9 zooms in; 3-0 and the earned chips pulse with indigo rings", "cursor to the result and the earned amount", "nothing"),
 (2, "Tap Why did I win or lose, and you see your vote, the ruling, and your reward.", "'Why did I win or lose?' panel opens", "click 'Why did I win or lose?'", "Tap"),
 (3, "The AI judge is Gemini. It stakes GNOT and votes like a human, on the same leaderboard.", "Leaderboard zoom with an indigo ring on 'Gemini judge · AI'", "cursor to the 'Gemini judge · AI' row", "Gemini"),
 (3, "Its reasoning shows on the case page, after the count.", "Case 9 page: the AI reasoning panel fades in", "cursor to the reasoning panel", "reasoning"),
 (3, "Gemini's vote matched the final ruling in all seven cases it sat on — though in four, during the outage, it was the only vote revealed.", "Chips '7 of 7' and '4 of them: only vote revealed (outage)' (honest note)", "none", "matched"),
 (4, "To judge medical or coding cases, apply as an expert. A moderator reviews it, and then you get a badge.", "Live /apply page, then the moderator's Review applications, then the badge on My record (a REAL tester applies, never the owner's wallets; if none has applied and been approved by recording day, stop at /apply)", "click 'Apply as an expert', fill the form, submit", "apply"),
 (4, "Medical and coding cases seat only badge holders.", "Open medical and coding cases with the 'experts only' tag", "cursor to the 'experts only' tags", "Medical"),
 (5, "Six testers joined the live test: John, Dracarys, Erling, Bronxx, Diana and Frank.", "Leaderboard with the six tester names, indigo rings in turn", "cursor down the leaderboard rows", "Six"),
 (5, "Five were drawn so far, all at 100% agreement. Cases 11 and 12 were decided by human testers only, with no AI on the jury.", "Chips '5 drawn · 100%' and 'No AI on #11, #12'", "cursor to cases 11 and 12 in the list", "Five"),
 (5, "In cases nine to thirteen, fifteen of fifteen seats were sealed and revealed. The only missed seats were the builder's own two wallets, during the Onyx outage.", "Chips '15/15 · 25/33 overall'", "none", "fifteen"),
 (6, "When the network went down, the site showed a banner and switched to a backup node. Votes stayed safe on chain.", "Real outage banner, then the normal page again", "none", "banner"),
 (6, "Testers asked for clear warnings: locked wallet or network down, the site tells you.", "Caption line shown big; the real locked-wallet message only if it is deployed before recording", "none", "Testers"),
 (7, "A reusable jury package for any Gno app. Try it at rubric-jury.vercel.app, and find the code on GitHub.", "Logo, URL pill, GitHub line", "none", "reusable"),
]
norm = lambda t: re.sub(r"[^a-z0-9]", "", t.lower())
async def one(i, t):
    f = f"vo3/s{i:02d}.mp3"; words = []
    c = edge_tts.Communicate(say(t), VOICE, rate=RATE, boundary="WordBoundary")
    with open(f, "wb") as h:
        async for ch in c.stream():
            if ch["type"] == "audio": h.write(ch["data"])
            elif ch["type"] == "WordBoundary": words.append((ch["text"], ch["offset"] / 1e7))
    d = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]))
    return d, words
def mmss(x): return f"{int(x // 60)}:{x % 60:04.1f}"
async def main():
    res = []
    for i, s in enumerate(S, 1):
        for n in range(5):
            try: res.append(await one(i, s[1])); break
            except Exception as e: await asyncio.sleep(4 + 4 * n)
    rows, flags = [], []
    for si, (name, a, b) in enumerate(SEC):
        ids = [i for i, s in enumerate(S) if s[0] == si]
        T = sum(res[i][0] for i in ids); gap = (b - a - T) / len(ids)
        if gap < 0.3: flags.append(f"{name}: speech {T:.0f}s in a {b - a}s window, ends {mmss(a + T + 0.3 * len(ids))} instead of {mmss(b)}")
        t = a
        for i in ids:
            d, w = res[i]; st = t + min(gap, 1.2) * 0.4; en = st + d
            an = next((o for x, o in w if norm(x).startswith(norm(S[i][4]))), 0)
            rows.append((i + 1, si, st, en, st + an)); t = en + max(gap, 0.3) * 0.6
    words = sum(len(s[1].split()) for s in S)
    out = ["# Rubric demo video v3: timed script (supersedes SCRIPT-v2.md)", "",
           f"Voice `{VOICE}` at rate {RATE}. Word count of the spoken text: **{words}** (limit 400). Total speech time **{sum(r[0] for r in res):.0f} s**; planned length **3:00** (the gaps are cursor/typing time with no talking).",
           "Times are planned from the real voice (edge-tts word boundaries), so each 'click lands on' time is when that spoken word starts. They move a little if the text changes.",
           "Screens come from the live site (rubric-jury.vercel.app on rubric/v2). Every number comes from `docs/demo/live-data-public.json` (the full `live-data.json` stays local and git-ignored); re-run `scripts/live-data.ts` on recording day. Any scripted rater is labelled 'Test rater N'.", ""]
    if flags: out += ["**Timing warnings:** " + "; ".join(flags), ""]
    out += ["## Shot table", "", "| # | Spoken sentence | Planned start-end | On-screen action / cursor | Click lands on (word @ time) |", "|---|---|---|---|---|"]
    for n, si, st, en, at in rows:
        s = S[n - 1]; out.append(f"| {n} | {s[1]} | {mmss(st)}-{mmss(en)} | {s[3]} | {s[4]} @ {mmss(at)} |")
    out += ["", "## Sections", ""] + [f"- {mmss(a)}-{mmss(b)} {name}" for name, a, b in SEC]
    out += ["", "## Storyboard (one line per shot)", ""] + [f"{n}. {S[n - 1][2]}" for n, *_ in rows]
    open("../SCRIPT-v3.md", "w", encoding="utf8").write("\n".join(out) + "\n" + open("v3-appendix.md", encoding="utf8").read())
    import json
    def split(w):
        n = len(" ".join(w))
        if len(w) <= 10 and n <= 62: return [" ".join(w)]
        def cost(k):
            left = len(" ".join(w[:k])); bonus = 22 if w[k - 1][-1] in ",:;" else 0
            weak = 14 if w[k - 1].lower() in ("a", "an", "the", "and", "to", "of", "in", "on", "its", "my", "with", "for", "from") else 0
            return abs(2 * left - n) - bonus + weak
        k = min(range(3, len(w) - 2), key=cost) if len(w) > 5 else len(w) // 2
        return split(w[:k]) + split(w[k:])
    def subs(text, wl, dur):
        lines = [l for x in re.split(r"(?<=[.!?])\s+", text) for l in split(x.split())]
        full = norm(say(text)); pos = []; cur = 0
        for x, o in wl:
            k = full.find(norm(x), cur)
            if k < 0 or k > cur + 25: continue
            pos.append((k, o)); cur = k + len(norm(x))
        o2 = []; at = 0
        for l in lines:
            n = len(norm(say(l))); a = next((t for k, t in pos if k >= at), dur - 0.5); o2.append({"text": l, "a": round(a, 3)}); at += n
        for j, o in enumerate(o2): o["b"] = o2[j + 1]["a"] if j + 1 < len(o2) else round(dur + 0.3, 3)
        return o2
    shots = []
    for n, si, st, en, at in rows:
        d, wl = res[n - 1]
        shots.append({"n": n, "section": SEC[si][0], "text": S[n - 1][1], "story": S[n - 1][2], "act": S[n - 1][3], "start": round(st, 3), "dur": round(d, 3), "click": round(at, 3), "subs": subs(S[n - 1][1], wl, d)})
    json.dump(shots, open("src/v3.json", "w", encoding="utf8"), ensure_ascii=False)
    print("words", words, "speech", round(sum(r[0] for r in res), 1), "flags", flags)
asyncio.run(main())
