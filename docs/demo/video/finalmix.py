# voice track (Brian) placed on the v3 timeline, -14 LUFS with a limiter; then muxes the rough cut (no music) and writes the .srt
import json, subprocess, re, sys
INTRO = 0.0  # the thumbnail is overlaid on the first second, so it adds no time
V = json.load(open("src/v4.json", encoding="utf8"))
total = INTRO + V[-1]["start"] + V[-1]["dur"] + 0.8
def run(*a):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-y", *a], capture_output=True, text=True); return r.stderr
ins = []; fc = []
for k, s in enumerate(V):
    ins += ["-i", f"vo4/s{s['n']:02d}.mp3"]
    fc.append(f"[{k}:a]aresample=48000,aformat=channel_layouts=stereo,adelay={round((INTRO + s['start']) * 1000)}:all=1[a{k}]")
graph = ";".join(fc) + ";" + "".join(f"[a{k}]" for k in range(len(V))) + f"amix=inputs={len(V)}:normalize=0:duration=longest,highpass=f=70,equalizer=f=250:t=q:w=1:g=-1.5,equalizer=f=3500:t=q:w=1:g=2.5,acompressor=threshold=-22dB:ratio=2.5:attack=8:release=150:makeup=2,apad,atrim=0:{total:.3f}[v]"
run(*ins, "-filter_complex", graph, "-map", "[v]", "-c:a", "pcm_f32le", "out/voice-pre.wav")
r = run("-i", "out/voice-pre.wav", "-af", "loudnorm=I=-14:TP=-2.0:LRA=7:print_format=json", "-f", "null", "-")
j = json.loads(r[r.rindex("{\n"):r.rindex("}") + 1])
ln = (f"loudnorm=I=-14:TP=-2.0:LRA=7:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true,"
      "aresample=192000,alimiter=limit=0.80:attack=3:release=60:level=false,aresample=48000")
run("-i", "out/voice-pre.wav", "-af", ln, "-c:a", "pcm_s24le", "out/voice-v4.wav")
run("-i", "out/voice-v4.wav", "-c:a", "libmp3lame", "-b:a", "192k", "../audio/voice-brian-v4.mp3")
def meas(f):
    m = run("-i", f, "-af", "ebur128=peak=true", "-f", "null", "-"); s = m[m.rindex("Summary:"):]
    return float(re.search(r"I:\s+(-?[\d.]+) LUFS", s).group(1)), float(re.search(r"Peak:\s+(-?[\d.]+) dBFS", s).group(1))
print("voice track", "length", round(total, 1), "LUFS/TP wav", meas("out/voice-v4.wav"), "mp3", meas("../audio/voice-brian-v4.mp3"))
# srt
ts = lambda x: f"{int(x // 3600):02d}:{int(x // 60) % 60:02d}:{int(x) % 60:02d},{int(round((x % 1) * 1000)):03d}"
n = 0; srt = ""
for s in V:
    for l in s["subs"]:
        n += 1; srt += f"{n}\n{ts(INTRO + s['start'] + l['a'])} --> {ts(INTRO + s['start'] + min(l['b'], s['dur'] + 0.3))}\n{l['text']}\n\n"
open("out/rubric-demo.srt", "w", encoding="utf8").write(srt)
if len(sys.argv) > 1 and sys.argv[1] == "mux":
    MUS = "../audio/music/music.mp3"
    dur = total
    # music: loop to length, quiet bed, ducked by the voice (sidechain), fades; then voice + bed summed and normalised to -14 LUFS
    g = (f"[0:a]aresample=48000,aformat=channel_layouts=stereo,asplit=2[v1][v2];"
         f"[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.30,afade=t=in:st=0:d=2,afade=t=out:st={dur-3:.2f}:d=3[m];"
         f"[m][v1]sidechaincompress=threshold=0.02:ratio=9:attack=15:release=450:makeup=1[md];"
         f"[v2][md]amix=inputs=2:normalize=0:duration=first[mix]")
    musn = int(dur // 34) + 2
    MUSL = "out/music-loop.wav"
    ci = ["-i", MUS] * musn
    ch = "".join(["[0:a][1:a]acrossfade=d=3:c1=tri:c2=tri[x1];"] + [f"[x{i}][{i+1}:a]acrossfade=d=3:c1=tri:c2=tri[x{i+1}];" for i in range(1, musn - 1)])
    run(*ci, "-filter_complex", ch.rstrip(";"), "-map", f"[x{musn-1}]", "-c:a", "pcm_f32le", MUSL)
    MUS = MUSL
    run("-i", "out/voice-v4.wav", "-i", MUS, "-filter_complex", g, "-map", "[mix]", "-c:a", "pcm_f32le", "out/mix-pre.wav")
    r = run("-i", "out/mix-pre.wav", "-af", "loudnorm=I=-14:TP=-2.0:LRA=9:print_format=json", "-f", "null", "-")
    j = json.loads(r[r.rindex("{\n"):r.rindex("}") + 1])
    ln = (f"loudnorm=I=-14:TP=-2.0:LRA=9:measured_I={j['input_i']}:measured_TP={j['input_tp']}:measured_LRA={j['input_lra']}:measured_thresh={j['input_thresh']}:offset={j['target_offset']}:linear=true,"
          "aresample=192000,alimiter=limit=0.80:attack=3:release=60:level=false,aresample=48000")
    run("-i", "out/mix-pre.wav", "-af", ln, "-c:a", "pcm_s24le", "out/mix-final.wav")
    print("mix LUFS/TP", meas("out/mix-final.wav"))
    run("-i", "out/final.mp4", "-loop", "1", "-framerate", "30", "-t", "1", "-i", "out/thumb2.png", "-i", "out/mix-final.wav", "-filter_complex",
        f"[1:v]scale=1920:1080,setsar=1,format=rgba,fade=t=out:st=0.7:d=0.3:alpha=1[t];[0:v][t]overlay=enable='lt(t,1)',format=yuv420p[v]", "-map", "[v]", "-map", "2:a",
        "-c:v", "libx264", "-crf", "20", "-preset", "medium", "-r", "30", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", "../rubric-demo.mp4")
    d = subprocess.check_output(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", "../rubric-demo.mp4"]).decode().strip()
    print("rubric-demo.mp4 duration", d, "LUFS/TP", meas("../rubric-demo.mp4"))
