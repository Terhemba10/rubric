// joins the scenes, builds the sound from the voice files plus ducked music, writes out/rubric-demo.mp4 and rubric-demo.srt
import { execFileSync as x, spawnSync } from "node:child_process"; import fs from "node:fs";
const V = JSON.parse(fs.readFileSync("src/words.json", "utf8"));
const probe = (f, e, s = []) => x("ffprobe", ["-v", "error", ...s, "-show_entries", e, "-of", "csv=p=0", f]).toString().trim().split(",")[0];
const ff = (...a) => x("ffmpeg", ["-loglevel", "error", "-y", ...a]);
const ids = V.map((_, i) => String(i + 1).padStart(2, "0"));
const len = ids.map((i) => Number(probe(`out/s${i}.mp4`, "stream=nb_frames", ["-select_streams", "v"])) / 30);
const INTRO = 1; // the thumbnail is shown for this many seconds first
const off = len.map((_, i) => INTRO + len.slice(0, i).reduce((a, b) => a + b, 0)), total = INTRO + len.reduce((a, b) => a + b, 0);
// picture: thumbnail, then every scene
ff("-loop", "1", "-framerate", "30", "-t", String(INTRO), "-i", "out/thumb.png", ...ids.flatMap((i) => ["-i", `out/s${i}.mp4`]), "-filter_complex", "[0:v]scale=1920:1080,setsar=1,format=yuv420p[t];" + ids.map((_, k) => `[${k + 1}:v]setpts=PTS-STARTPTS,setsar=1,format=yuv420p[v${k}]`).join(";") + ";[t]" + ids.map((_, k) => `[v${k}]`).join("") + `concat=n=${ids.length + 1}:v=1:a=0[v]`, "-map", "[v]", "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p", "-r", "30", "out/picture.mp4");
// voice: each line placed at its scene start, rumble removed, evened out, a little more presence
ff(...ids.flatMap((i) => ["-i", `vo/vo-${i}.mp3`]), "-filter_complex",
  ids.map((_, k) => `[${k}:a]aresample=48000:resampler=soxr,adelay=${Math.round(off[k] * 1000)}:all=1[a${k}]`).join(";") + ";" + ids.map((_, k) => `[a${k}]`).join("") +
  `amix=inputs=${ids.length}:normalize=0:duration=longest,highpass=f=70,equalizer=f=250:t=q:w=1:g=-1.5,equalizer=f=3500:t=q:w=1:g=2.5,acompressor=threshold=-22dB:ratio=2.5:attack=8:release=150:makeup=2,apad,atrim=0:${total.toFixed(4)},aformat=channel_layouts=stereo[v]`,
  "-map", "[v]", "-c:a", "pcm_f32le", "out/voice.wav");
// music: quiet (the owner's music.mp3 only), and ducked by the voice with sidechain compression; fades in and out
ff("-stream_loop", "-1", "-i", "music.mp3", "-i", "out/voice.wav", "-filter_complex",
  `[0:a]aresample=48000,aformat=channel_layouts=stereo,atrim=0:${total.toFixed(4)},volume=0.17,afade=t=in:d=2,afade=t=out:st=${(total - 3).toFixed(3)}:d=3[m];[m][1:a]sidechaincompress=threshold=0.02:ratio=4:attack=40:release=600[d]`,
  "-map", "[d]", "-c:a", "pcm_f32le", "out/music-ducked.wav");
const loud = (args) => { const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", ...args, "-f", "null", "-"], { encoding: "utf8" }).stderr; const s = r.slice(r.lastIndexOf("Summary:")); return { I: Number(/I:\s+(-?[\d.]+) LUFS/.exec(s)[1]), TP: Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(s)?.[1]) }; };
const both = ["-i", "out/voice.wav", "-i", "out/music-ducked.wav", "-filter_complex"], sum = "[0:a][1:a]amix=inputs=2:duration=first:normalize=0";
const before = loud([...both, sum + ",ebur128=peak=true"]);
// one fixed gain to -14 LUFS, then a peak limiter with oversampling so the true peak stays under -1 dBTP
const gain = -14 - before.I;
ff(...both, `${sum},volume=${(gain + 0.3).toFixed(2)}dB,aresample=192000,alimiter=limit=0.80:attack=3:release=60:level=false,aresample=48000[a]`, "-map", "[a]", "-c:a", "pcm_s24le", "out/audio.wav");
ff("-i", "out/picture.mp4", "-i", "out/audio.wav", "-i", "../rubric-thumbnail.png", "-map", "0:v", "-map", "1:a", "-map", "2", "-c:v:0", "copy", "-c:v:1", "png", "-c:a", "aac", "-b:a", "256k", "-disposition:v:1", "attached_pic", "-movflags", "+faststart", "out/rubric-demo.mp4");
const ts = (s) => { const m = Math.round(s * 1000); return `${String(Math.floor(m / 3600000)).padStart(2, "0")}:${String(Math.floor(m / 60000) % 60).padStart(2, "0")}:${String(Math.floor(m / 1000) % 60).padStart(2, "0")},${String(m % 1000).padStart(3, "0")}`; };
let n = 0, srt = "";
V.forEach((v, k) => { for (const l of v.subs) srt += `${++n}\n${ts(off[k] + l.a)} --> ${ts(off[k] + Math.min(l.b, len[k]))}\n${l.text}\n\n`; });
fs.writeFileSync("rubric-demo.srt", srt);
const final = loud(["-i", "out/rubric-demo.mp4", "-map", "0:a", "-af", "ebur128=peak=true"]);
const v = loud(["-i", "out/voice.wav", "-af", "ebur128=peak=true"]), m = loud(["-i", "out/music-ducked.wav", "-af", "ebur128=peak=true"]);
console.log("length", total.toFixed(1), "final", JSON.stringify(final), "voice-only LUFS", v.I, "music-only LUFS", m.I, "voice above music (dB)", (v.I - m.I).toFixed(1), "bad srt order:", (srt.match(/(\d\d:\d\d:\d\d,\d{3}) --> (\d\d:\d\d:\d\d,\d{3})/g) || []).filter((l) => { const [a, b] = l.split(" --> "); return a >= b; }).length);
