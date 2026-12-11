# v2 (fast) cut: times the script with Brian at +0% (sequential, gap 0.35 s) and writes src/v5.json
# usage: python -I v5prep.py
import asyncio, json, re, subprocess, edge_tts
VOICE, RATE = "en-US-BrianNeural", "+0%"
SAY = [("1.2 GNOT", "one point two G-NOT"), ("0.4 GNOT", "point four G-NOT"), ("rubric-jury.vercel.app", "rubric-jury dot vercel dot app"), ("Gno.land", "Know land"), ("Gno app", "Know app"), ("GNOT", "G-NOT"), ("100%", "one hundred percent")]
def say(t):
    for a, b in SAY: t = t.replace(a, b)
    return t
GAP = 0.35
# (spoken text, anchor words whose start time the scene uses)
S = [
 ("Six real testers. Fifteen of fifteen votes revealed in cases nine to thirteen. An AI judge that matched the ruling in seven of seven.", ["Six", "Fifteen", "seven"]),
 ("Who checks the AI? Usually one rater, alone. Rubric uses a staked jury of humans and an AI judge, on Gno.land.", ["Who", "staked", "humans", "judge,"]),
 ("Anyone can post a task and fund the reward. Posted tasks wait in the pending review queue.", ["post", "queue."]),
 ("A moderator approves each task before any rater sees it. Approved tasks become cases.", ["moderator", "become"]),
 ("The poster funds a reward of 1.2 GNOT. In case nine, each of the three jurors who voted with the ruling earned 0.4 GNOT.", ["reward", "each", "earned"]),
 ("Case nine is a plain A or B choice: a prompt, two answers, and a rubric.", ["prompt,", "answers,", "rubric."]),
 ("The chain draws a jury at random, weighted by stake. Each juror seals a vote with a secret salt, then reveals it.", ["draws", "seals", "reveals"]),
 ("Case nine ended three to nothing. Every seat and every vote is public.", ["three", "seat", "vote"]),
 ("The AI judge's reasoning appears after the count, and it changes nothing.", ["reasoning", "changes"]),
 ("That AI judge is Gemini. It stakes GNOT and votes like a human, on the same leaderboard.", ["Gemini.", "stakes", "leaderboard."]),
 ("Its vote matched the ruling in all seven cases it sat on. In four of them, during the outage, it was the only vote revealed.", ["seven", "four"]),
 ("Experts get a badge from a moderator. Erling holds a provisional coding badge, approved after a moderator reviewed his application.", ["Experts", "Erling", "provisional"]),
 ("Medical and coding cases seat only badge holders.", ["Medical", "coding", "badge"]),
 ("Six testers joined the live test: John, Dracarys, Erling, Bronxx, Diana and Frank.", ["John,", "Dracarys,", "Erling,", "Bronxx,", "Diana", "Frank."]),
 ("Five were drawn so far, all at one hundred percent agreement. Cases eleven and twelve had human testers only, with no AI on the jury.", ["Five", "Cases", "only,"]),
 ("In cases nine to thirteen, fifteen of fifteen seats were sealed and revealed. The only missed seats were the builder's own two wallets, during the outage.", ["fifteen", "missed", "outage."]),
 ("When the network went down, the site showed a clear warning, and votes stayed safe on chain.", ["warning,", "safe"]),
 ("Testers asked for clear warnings: locked wallet or network down, the site tells you.", ["Testers", "locked", "network"]),
 ("The rules are public source code on Gno.land, so anyone can check how scores are counted.", ["rules", "check"]),
 ("A reusable jury package for any Gno app. Try it at rubric-jury.vercel.app, and find the code on GitHub.", ["reusable", "Try", "GitHub."]),
]
norm = lambda t: re.sub(r"[^a-z0-9]", "", t.lower())
async def one(i, t):
    f = f"vo5/s{i:02d}.mp3"; words = []
    c = edge_tts.Communicate(say(t), VOICE, rate=RATE, boundary="WordBoundary")
    with open(f, "wb") as h:
        async for ch in c.stream():
            if ch["type"] == "audio": h.write(ch["data"])
            elif ch["type"] == "WordBoundary": words.append((ch["text"], ch["offset"] / 1e7))
    d = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]))
    return d, words
async def main():
    res = []
    for i, s in enumerate(S, 1):
        for n in range(5):
            try: res.append(await one(i, s[0])); break
            except Exception as e: await asyncio.sleep(4 + 4 * n)
    # sequential timing: start_0 = 0.2, then end + GAP
    shots = []; t = 0.2
    for k, (text, anch) in enumerate(S):
        d, wl = res[k]
        an = {}
        for a in anch:
            o = next((o for x, o in wl if norm(x).startswith(norm(a))), None)
            an[a] = round(o if o is not None else 0, 3)
        shots.append({"n": k + 1, "text": text, "start": round(t, 3), "dur": round(d, 3), "anch": an})
        t += d + GAP
    total = shots[-1]["start"] + shots[-1]["dur"] + 0.7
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
    for sh in shots:
        d, wl = res[sh["n"] - 1]
        sh["subs"] = subs(sh["text"], wl, sh["dur"])
    json.dump(shots, open("src/v5.json", "w", encoding="utf8"), ensure_ascii=False)
    words = sum(len(s[0].split()) for s in S)
    print("words", words, "speech", round(sum(r[0] for r in res), 1), "total", round(total, 1), "max gap", GAP)
asyncio.run(main())
