# Reads the narration (lines starting with "> ") from SCRIPT.md and makes one edge-tts file per scene,
# plus src/words.json with word timings and caption lines.
import asyncio, json, re, edge_tts, subprocess, sys
V = [l[2:].strip() for l in open("SCRIPT.md", encoding="utf8") if l.startswith("> ")]
# spoken form only; captions keep the real spelling (longest first)
SAY = [("g1flg0…64d", "g one f l g zero"), ("g17zes…202", "g one seven z e s"), ("0.166667 GNOT", "zero point one six six six six seven G-NOT"),
       ("rubric-web-rho.vercel.app", "rubric-web-rho dot vercel dot app"), ("Gemini 3.6 Flash", "Gemini three point six Flash"),
       ("15% of 80", "fifteen percent of eighty"), ("SHA-256", "S H A two fifty-six"), ("Gno.land", "Gno dot land"),
       ("GNOT", "G-NOT"), ("CI.", "C I."), ("Adena", "Adena")]
def say(t):
    for a, b in SAY: t = t.replace(a, b)
    return t
norm = lambda t: re.sub(r"[^a-z0-9]", "", t.lower())
def split(w):
    n = len(" ".join(w))
    if len(w) <= 10 and n <= 62: return [" ".join(w)]
    def cost(k):
        left = len(" ".join(w[:k])); bonus = 22 if w[k - 1][-1] in ",:;" else 0
        weak = 14 if w[k - 1].lower() in ("a", "an", "the", "and", "to", "of", "in", "on", "its", "my", "with", "for", "from") else 0
        return abs(2 * left - n) - bonus + weak
    k = min(range(3, len(w) - 2), key=cost) if len(w) > 5 else len(w) // 2
    return split(w[:k]) + split(w[k:])
def subtitles(text, words, dur):
    lines = [l for x in re.split(r"(?<=[.!?])\s+", text) for l in split(x.split())]
    full = norm(say(text)); pos = []; cur = 0
    for x in words:
        k = full.find(norm(x["w"]), cur)
        if k < 0 or k > cur + 25: continue
        pos.append((k, x["a"])); cur = k + len(norm(x["w"]))
    out = []; at = 0
    for l in lines:
        n = len(norm(say(l)))
        a = next((t for k, t in pos if k >= at), dur - 0.5)
        out.append({"text": l, "a": round(a, 3)}); at += n
    if at != len(full): raise SystemExit("subtitle mismatch: " + text)
    for j, o in enumerate(out): o["b"] = out[j + 1]["a"] if j + 1 < len(out) else round(dur + 0.3, 3)
    return out
async def one(i, t):
    f = f"vo/vo-{i:02d}.mp3"; words = []
    c = edge_tts.Communicate(say(t), "en-US-AndrewNeural", rate="-5%", boundary="WordBoundary")
    with open(f, "wb") as h:
        async for ch in c.stream():
            if ch["type"] == "audio": h.write(ch["data"])
            elif ch["type"] == "WordBoundary": words.append({"w": ch["text"], "a": ch["offset"] / 1e7, "d": ch["duration"] / 1e7})
    s = float(subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f]))
    print(f, round(s, 2), flush=True)
    return {"text": t, "dur": s, "words": words, "subs": subtitles(t, words, s)}
async def safe(i, t):
    for n in range(6):
        try: return await one(i, t)
        except Exception as e:
            print("retry", i, e, flush=True); await asyncio.sleep(5 + 5 * n)
    raise SystemExit("voice failed")
async def main():
    out = [await safe(i, t) for i, t in enumerate(V, 1)]
    json.dump(out, open("src/words.json", "w", encoding="utf8"), ensure_ascii=False)
    print("scenes", len(out), "voice total", round(sum(o["dur"] for o in out), 1), "with 0.35 pads", round(sum(o["dur"] + .35 for o in out), 1))
asyncio.run(main())
