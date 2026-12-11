import React from "react";
import { AbsoluteFill, Composition, Sequence, Easing, Img, interpolate, registerRoot, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadGrotesk } from "@remotion/google-fonts/SpaceGrotesk";
import { loadFont as loadMono } from "@remotion/google-fonts/JetBrainsMono";
import words from "./words.json";
import v3 from "./v3.json";
import v4 from "./v4.json";
import v5 from "./v5.json";

const inter = loadInter("normal", { weights: ["400", "500", "600", "700"], subsets: ["latin"] }).fontFamily;
const grot = loadGrotesk("normal", { weights: ["500", "700"], subsets: ["latin"] }).fontFamily;
const mono = loadMono("normal", { weights: ["500", "700"], subsets: ["latin"] }).fontFamily;
const FPS = 30, PAD = 0.35;
const C = { bg: "#F7F8FA", card: "#FFFFFF", ink: "#0F172A", mute: "#64748B", line: "#E2E8F0", ind: "#4338CA", indSoft: "#EEF2FF", green: "#15803D", greenSoft: "#DCFCE7", amber: "#B45309", amberSoft: "#FEF3C7", red: "#B91C1C" };
type W = { w: string; a: number; d: number };
const V = words as { text: string; dur: number; words: W[]; subs: { text: string; a: number; b: number }[] }[];
const ease = Easing.bezier(0.45, 0, 0.15, 1);
const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
/** the second a word is spoken in scene s (n = which occurrence) */
const at = (s: number, word: string, n = 1) => { let k = 0; for (const x of V[s - 1].words) if (norm(x.w).startsWith(norm(word)) && ++k === n) return x.a; return 0; };
const D = (s: number) => V[s - 1].dur + PAD;
const useT = () => useCurrentFrame() / FPS;
const fade = (t: number, from: number, len = 0.5) => interpolate(t, [from, from + len], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });

/* ---------- logo ("Rubric Jury", same drawing as web/components/logo.tsx) ---------- */
const seats = [[5.6, 19, 1.9], [6.9, 13.7, 1.9], [10.6, 9.9, 1.9], [16, 8.4, 2.6], [21.4, 9.9, 1.9], [25.1, 13.7, 1.9], [26.4, 19, 1.9]];
const LogoMark: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 32 32">
    <rect width="32" height="32" rx="8" fill="#4338CA" />
    {seats.map(([cx, cy, r]) => <circle key={cx} cx={cx} cy={cy} r={r} fill="#FFFFFF" />)}
    <path d="M12.6 19.4l2.4 2.4 4.6-4.9" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const Wordmark: React.FC<{ size?: number }> = ({ size = 40 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.3, fontFamily: grot, fontWeight: 700, fontSize: size * 0.8, color: C.ink }}>
    <LogoMark size={size} /> Rubric Jury
  </div>
);

/* ---------- focus: which item glows, the rest are dimmed ---------- */
type Step = { t: number; p: number; click?: boolean };
const useFocus = (steps: Step[]) => {
  const t = useT();
  if (!steps.length) return (_: number) => ({ glow: 0, dim: 0 });
  const IN = 0.4, LEAD = 0.25;
  let c = -1; steps.forEach((s, k) => { if (t >= s.t - LEAD) c = k; });
  const dimAll = fade(t, steps[0].t - LEAD, IN);
  return (i: number) => {
    let glow = 0;
    if (c >= 0) {
      const inn = fade(t, steps[c].t - LEAD, IN);
      if (steps[c].p === i) glow = Math.max(glow, inn);
      if (c > 0 && steps[c - 1].p === i && steps[c - 1].p !== steps[c].p) glow = Math.max(glow, 1 - inn);
    }
    return { glow, dim: dimAll * (1 - glow) };
  };
};
const glowStyle = (g: { glow: number; dim: number }): React.CSSProperties => ({
  opacity: 1 - 0.62 * g.dim,
  boxShadow: g.glow > 0.01 ? `0 0 0 ${3 * g.glow}px ${C.ind}, 0 0 ${80 * g.glow}px ${10 * g.glow}px rgba(67,56,202,${0.38 * g.glow}), 0 20px 50px rgba(15,23,42,0.12)` : "0 8px 24px rgba(15,23,42,0.08)",
  transform: `scale(${1 + 0.025 * g.glow})`,
});

/* ---------- background, captions, shell ---------- */
const Bg: React.FC = () => {
  const t = useT();
  return (
    <AbsoluteFill style={{ background: C.bg, overflow: "hidden" }}>
      {[0, 1].map((i) => <div key={i} style={{ position: "absolute", width: 1100, height: 1100, borderRadius: 1100, left: [1250, -350][i] + Math.sin(t * 0.25 + i) * 50, top: [-500, 520][i] + Math.cos(t * 0.2 + i) * 40, background: "radial-gradient(circle,rgba(67,56,202,0.10),transparent 65%)" }} />)}
    </AbsoluteFill>
  );
};
const Subs: React.FC<{ s: number }> = ({ s }) => {
  const t = useT();
  const l = V[s - 1].subs.find((x) => t >= x.a - 0.08 && t < x.b - 0.08);
  return l ? (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 40, display: "flex", justifyContent: "center" }}>
      <div style={{ background: "rgba(15,23,42,0.92)", color: "#fff", fontFamily: inter, fontSize: 42, fontWeight: 600, padding: "14px 34px", borderRadius: 16, maxWidth: 1640, textAlign: "center", lineHeight: 1.25, boxShadow: "0 10px 30px rgba(15,23,42,0.25)" }}>{l.text}</div>
    </div>
  ) : null;
};
const Tag: React.FC<{ section: string; v2?: boolean }> = ({ section, v2 }) => (
  <>
    <div style={{ position: "absolute", left: 56, top: 40 }}><Wordmark size={44} /></div>
    <div style={{ position: "absolute", right: 56, top: 48, display: "flex", gap: 14, alignItems: "center", fontFamily: mono, fontWeight: 500, fontSize: 24, color: C.mute }}>
      {v2 && <span style={{ background: C.amberSoft, color: C.amber, border: `2px solid ${C.amber}`, borderRadius: 999, padding: "6px 18px", fontWeight: 700 }}>V2 PLACEHOLDER</span>}
      <span>{section}</span>
    </div>
  </>
);
const Shell: React.FC<{ s: number; section: string; v2?: boolean; children: React.ReactNode }> = ({ s, section, v2, children }) => {
  const t = useT(), end = D(s);
  return (
    <AbsoluteFill style={{ fontFamily: inter, background: C.bg, color: C.ink }}>
      <Bg />
      <AbsoluteFill style={{ opacity: Math.min(fade(t, 0, 0.3), 1 - fade(t, end - 0.25, 0.25)) }}>
        <Tag section={section} v2={v2} />
        {children}
      </AbsoluteFill>
      <AbsoluteFill style={{ opacity: Math.min(fade(t, 0, 0.3), 1 - fade(t, end - 0.25, 0.25)) }}><Subs s={s} /></AbsoluteFill>
    </AbsoluteFill>
  );
};

/* ---------- placeholder screen: tilted 3D plane, glow on the active panel, animated cursor ---------- */
type Panel = { x: number; y: number; w: number; h: number; title: string; lines?: string[]; big?: string; tone?: "good" | "ind" };
type Cam = { t: number; x: number; y: number; z: number; rx?: number; ry?: number };
const PW = 1600, PH = 900;
const Cursor: React.FC<{ steps: Step[]; panels: Panel[] }> = ({ steps, panels }) => {
  const t = useT();
  if (!steps.length) return null;
  const pos = steps.map((s) => ({ x: panels[s.p].x + panels[s.p].w * 0.62, y: panels[s.p].y + panels[s.p].h * 0.62 }));
  const xs: number[] = [], px: number[] = [], py: number[] = [];
  steps.forEach((s, k) => {
    const prevT = k ? steps[k - 1].t : -1;
    const start = k ? Math.max(prevT + Math.min(0.3, (s.t - prevT) / 2), s.t - 0.9) : Math.max(0.02, s.t - 1.3);
    xs.push(start, s.t); const from = k ? pos[k - 1] : { x: PW - 120, y: PH - 80 };
    px.push(from.x, pos[k].x); py.push(from.y, pos[k].y);
  });
  const x = interpolate(t, xs, px, { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const y = interpolate(t, xs, py, { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const press = steps.some((s) => s.click && t >= s.t && t < s.t + 0.18) ? 0.82 : 1;
  return (
    <>
      {steps.filter((s) => s.click && t >= s.t && t < s.t + 0.8).map((s, i) => {
        const k = (t - s.t) / 0.8;
        return <div key={i} style={{ position: "absolute", left: pos[steps.indexOf(s)].x - 70 * k - 6, top: pos[steps.indexOf(s)].y - 70 * k - 6, width: 140 * k + 12, height: 140 * k + 12, borderRadius: 999, border: `5px solid ${C.ind}`, opacity: 1 - k, background: `rgba(67,56,202,${0.18 * (1 - k)})` }} />;
      })}
      <svg width="54" height="64" viewBox="0 0 24 28" style={{ position: "absolute", left: x - 4, top: y - 3, transform: `scale(${press})`, transformOrigin: "4px 3px", filter: "drop-shadow(0 6px 8px rgba(15,23,42,0.35))" }}>
        <path d="M3 2l0 19 5-4.6 3.4 7.8 3-1.4-3.4-7.6 7-.2z" fill="#0F172A" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" />
      </svg>
    </>
  );
};
const Screen: React.FC<{ what: string; url: string; panels: Panel[]; steps?: Step[]; cams: Cam[]; v2?: boolean; real?: boolean; shiftX?: number }> = ({ what, url, panels, steps = [], cams, v2, real, shiftX = 0 }) => {
  const t = useT(), f = useCurrentFrame(), { fps } = useVideoConfig();
  const focus = useFocus(steps);
  const v = (k: "x" | "y" | "z" | "rx" | "ry") => (cams.length === 1 ? (cams[0][k] ?? 0) : interpolate(t, cams.map((c) => c.t), cams.map((c) => c[k] ?? 0), { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease }));
  const enter = spring({ frame: f, fps, config: { damping: 20, stiffness: 70 } });
  const sway = Math.sin(t * 0.6) * 1.2;
  return (
    <AbsoluteFill style={{ perspective: 2600 }}>
      <div style={{ position: "absolute", left: 960 + shiftX, top: 520 + (1 - enter) * 60, width: 0, height: 0, transformStyle: "preserve-3d", transform: `rotateX(${v("rx")}deg) rotateY(${v("ry") + sway}deg) scale(${v("z") * 0.84 * (0.9 + 0.1 * enter)})`, opacity: Math.min(1, enter * 1.5) }}>
        <div style={{ position: "absolute", left: -v("x"), top: -v("y"), width: PW, height: PH, borderRadius: 26, overflow: "hidden", background: C.card, border: `2px solid ${C.line}`, boxShadow: "0 50px 120px rgba(15,23,42,0.22), 0 0 0 10px rgba(255,255,255,0.7)" }}>
          <div style={{ height: 64, background: "#F1F5F9", borderBottom: `2px solid ${C.line}`, display: "flex", alignItems: "center", gap: 12, padding: "0 24px" }}>
            {["#FCA5A5", "#FCD34D", "#86EFAC"].map((c) => <div key={c} style={{ width: 16, height: 16, borderRadius: 16, background: c }} />)}
            <div style={{ marginLeft: 20, flex: 1, background: "#fff", border: `2px solid ${C.line}`, borderRadius: 999, padding: "6px 22px", fontFamily: mono, fontSize: 20, color: C.mute }}>{url}</div>
            <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 18, color: C.amber, background: C.amberSoft, border: `2px solid ${C.amber}`, borderRadius: 8, padding: "4px 12px" }}>{real ? "PLACEHOLDER LAYOUT · REAL DATA" : "PLACEHOLDER"}</div>
          </div>
          <div style={{ position: "absolute", left: 0, top: 64, width: PW, height: PH - 64, backgroundImage: "repeating-linear-gradient(135deg,rgba(67,56,202,0.045) 0 16px,transparent 16px 32px)" }}>
            <div style={{ position: "absolute", left: 0, top: -64, width: PW, height: PH }}>
              {panels.map((p, i) => {
                const g = focus(i), tone = p.tone === "good" ? { bg: C.greenSoft, bd: C.green } : { bg: C.card, bd: C.line };
                return (
                  <div key={i} style={{ position: "absolute", left: p.x, top: p.y, width: p.w, height: p.h, boxSizing: "border-box", background: tone.bg, border: `2px solid ${tone.bd}`, borderRadius: 18, padding: "20px 26px", overflow: "hidden", ...glowStyle(g) }}>
                    <div style={{ fontFamily: grot, fontWeight: 700, fontSize: 32, color: C.ink }}>{p.title}</div>
                    {p.big && <div style={{ fontFamily: grot, fontWeight: 700, fontSize: 62, color: p.tone === "good" ? C.green : C.ind, marginTop: 6, lineHeight: 1.1 }}>{p.big}</div>}
                    {p.lines?.map((l, k) => <div key={k} style={{ fontFamily: mono, fontWeight: 500, fontSize: 26, color: C.mute, marginTop: 10, lineHeight: 1.3 }}>{l}</div>)}
                    {!p.lines && !p.big && [0.9, 0.6].map((w, k) => <div key={k} style={{ height: 14, width: `${w * 100}%`, background: C.line, borderRadius: 7, marginTop: 14 }} />)}
                  </div>
                );
              })}
              <Cursor steps={steps} panels={panels} />
            </div>
          </div>
          <div style={{ position: "absolute", left: 24, bottom: 18, fontFamily: mono, fontWeight: 700, fontSize: 22, color: v2 ? C.amber : C.mute, background: v2 ? C.amberSoft : "rgba(255,255,255,0.9)", border: `2px dashed ${v2 ? C.amber : C.mute}`, borderRadius: 10, padding: "6px 16px" }}>
            {v2 ? "V2 PLACEHOLDER · " : "PLACEHOLDER · "}real screen goes here: {what}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------- tilted info cards (3D motion, video only) ---------- */
type Item = { icon?: string; title: string; body?: string; from: number; mono?: string; tone?: "good" | "warn" };
const Cards: React.FC<{ items: Item[]; w: number; h: number; top: number; steps?: Step[]; cols?: number; gap?: number; ry?: number }> = ({ items, w, h, top, steps = [], cols = items.length, gap = 50, ry = 12 }) => {
  const t = useT(), f = useCurrentFrame(), { fps } = useVideoConfig();
  const focus = useFocus(steps);
  const rows = Math.ceil(items.length / cols), left0 = (1920 - (cols * w + (cols - 1) * gap)) / 2;
  return (
    <AbsoluteFill style={{ perspective: 2200 }}>
      {items.map((c, i) => {
        const s = spring({ frame: f - c.from * fps, fps, config: { damping: 18, stiffness: 70 } });
        const col = i % cols, row = Math.floor(i / cols), mid = (cols - 1) / 2;
        const g = focus(i), warn = c.tone === "warn", good = c.tone === "good";
        return (
          <div key={i} style={{ position: "absolute", left: left0 + col * (w + gap), top: top + row * (h + gap) - (rows > 1 ? 0 : 0) + (1 - s) * 90, width: w, height: h, opacity: Math.min(1, s * 1.5), transform: `rotateY(${(mid - col) * ry * 0.9 + Math.sin(t * 0.7 + i) * 2}deg) rotateX(${5 + Math.cos(t * 0.6 + i) * 1.2}deg)` }}>
            <div style={{ width: "100%", height: "100%", boxSizing: "border-box", borderRadius: 30, padding: 34, background: good ? C.greenSoft : warn ? C.amberSoft : C.card, border: `2px solid ${good ? C.green : warn ? C.amber : C.line}`, ...glowStyle(g) }}>
              {c.icon && <div style={{ fontSize: 70, lineHeight: 1 }}>{c.icon}</div>}
              <div style={{ fontFamily: grot, fontWeight: 700, fontSize: 46, marginTop: c.icon ? 18 : 0, lineHeight: 1.12 }}>{c.title}</div>
              {c.mono && <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 30, color: C.ind, marginTop: 14, wordBreak: "break-all" }}>{c.mono}</div>}
              {c.body && <div style={{ fontSize: 30, marginTop: 14, lineHeight: 1.3, color: C.mute }}>{c.body}</div>}
            </div>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};
const Headline: React.FC<{ from: number; children: React.ReactNode; top?: number; size?: number; color?: string }> = ({ from, children, top = 150, size = 72, color = C.ink }) => {
  const o = fade(useT(), from, 0.6);
  return <div style={{ position: "absolute", left: 0, right: 0, top, textAlign: "center", fontFamily: grot, fontWeight: 700, fontSize: size, color, opacity: o, transform: `translateY(${(1 - o) * 24}px)`, letterSpacing: -1.5 }}>{children}</div>;
};

/* ---------- scenes ---------- */
const S01: React.FC = () => (
  <Shell s={1} section="1 · The problem">
    <Headline from={0.2}>Rater skill is locked inside platforms</Headline>
    <Cards w={480} h={420} top={290} gap={70} items={[
      { icon: "🔒", title: "Platform A", body: "Its graders, its scores, its rules", from: at(1, "people") },
      { icon: "🔒", title: "Platform B", body: "Skill stays inside the walls", from: at(1, "inside", 1) + 0.4 },
      { icon: "🔒", title: "Platform C", body: "Can't check it. Can't take it with you.", from: at(1, "You") },
    ]} steps={[{ t: at(1, "locked"), p: 0 }, { t: at(1, "locked") + 0.9, p: 1 }, { t: at(1, "check"), p: 2 }]} />
  </Shell>
);
const S02: React.FC = () => {
  const t = useT();
  return (
    <Shell s={2} section="2 · What Rubric is">
      <Headline from={0.1} top={140} size={64}>One staked jury ranks humans and AI</Headline>
      <Cards w={450} h={330} top={320} gap={120} items={[
        { icon: "🧑", title: "Humans", body: "People answer the task", from: at(2, "Humans") },
        { icon: "🤖", title: "AI judge", body: "Gemini answers the same task", from: at(2, "AI") },
        { icon: "⚖️", title: "Staked jury", body: "Ranks every answer, tokens on the line", from: at(2, "one") },
      ]} steps={[{ t: at(2, "Humans"), p: 0 }, { t: at(2, "AI"), p: 1 }, { t: at(2, "one"), p: 2 }, { t: at(2, "Every"), p: 2 }]} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 730, textAlign: "center", fontFamily: mono, fontWeight: 700, fontSize: 34, color: C.ind, opacity: fade(t, at(2, "Every")) }}>careful work pays · guessing costs</div>
    </Shell>
  );
};
const S03: React.FC = () => (
  <Shell s={3} section="3 · Walkthrough · case 9">
    <Screen what="Adena account, then the faucet" url="adena.app · faucet.gno.land" cams={[{ t: 0, x: 800, y: 450, z: 0.72, rx: 12, ry: -18 }, { t: 3, x: 560, y: 420, z: 1.0, rx: 4, ry: -6 }, { t: 8, x: 1040, y: 420, z: 1.0, rx: 4, ry: 6 }]}
      panels={[{ x: 60, y: 90, w: 700, h: 330, title: "1 · Install Adena", lines: ["free browser extension", "make an account"] }, { x: 840, y: 90, w: 700, h: 330, title: "2 · Faucet", big: "free test GNOT", lines: ["play money, no risk"] }, { x: 60, y: 480, w: 1480, h: 250, title: "Account", lines: ["g1…  ·  Onyx testnet  ·  balance"] }]}
      steps={[{ t: at(3, "install"), p: 0, click: true }, { t: at(3, "faucet"), p: 1, click: true }, { t: at(3, "play"), p: 2 }]} />
  </Shell>
);
const S04: React.FC = () => (
  <Shell s={4} section="3 · Walkthrough · case 9" v2>
    <Screen v2 what="connect, register, stake" url="rubric-jury.vercel.app" cams={[{ t: 0, x: 800, y: 450, z: 0.72, rx: 12, ry: 18 }, { t: 3, x: 700, y: 400, z: 1.0, rx: 4, ry: 6 }, { t: 9, x: 900, y: 480, z: 0.95, rx: 5, ry: -6 }]}
      panels={[{ x: 60, y: 90, w: 700, h: 260, title: "Connect wallet", lines: ["approve in Adena"] }, { x: 840, y: 90, w: 700, h: 260, title: "Register as juror", big: "stake GNOT", lines: ["your skin in the game"] }, { x: 60, y: 420, w: 1480, h: 300, title: "Stake becomes active in about 10 minutes", lines: ["status: waiting…"] }]}
      steps={[{ t: at(4, "click"), p: 0, click: true }, { t: at(4, "Register"), p: 1, click: true }, { t: at(4, "Then"), p: 2 }]} />
  </Shell>
);
const S05: React.FC = () => (
  <Shell s={5} section="3 · Walkthrough · case 9" v2>
    <Screen v2 what="'You were drawn' for a case" url="rubric-jury.vercel.app/cases" cams={[{ t: 0, x: 800, y: 450, z: 0.75, rx: 12, ry: -16 }, { t: 3, x: 800, y: 430, z: 1.0, rx: 4, ry: 4 }]}
      panels={[{ x: 60, y: 90, w: 700, h: 280, title: "Chance, weighted by stake", lines: ["more stake, more chance"] }, { x: 840, y: 90, w: 700, h: 280, title: "Case 9 · e2e-test", big: "You are drawn", tone: "ind" }, { x: 60, y: 430, w: 1480, h: 280, title: "Other cases", lines: ["waiting for a jury"] }]}
      steps={[{ t: at(5, "draws"), p: 0 }, { t: at(5, "drawn"), p: 1 }]} />
  </Shell>
);
const S06: React.FC = () => (
  <Shell s={6} section="3 · Walkthrough · case 9">
    <Screen real what="case 9 page with the rubric" url="rubric-jury.vercel.app/case/9" cams={[{ t: 0, x: 800, y: 450, z: 0.72, rx: 12, ry: 18 }, { t: 3.4, x: 800, y: 330, z: 1.0, rx: 4, ry: 5 }, { t: 7, x: 800, y: 520, z: 1.0, rx: 4, ry: -5 }]}
      panels={[{ x: 60, y: 60, w: 1480, h: 150, title: "Case 9 · e2e-test", lines: ["What is 15% of 80?"] }, { x: 60, y: 250, w: 720, h: 220, title: "Answer A", big: "12" }, { x: 820, y: 250, w: 720, h: 220, title: "Answer B", big: "14" }, { x: 60, y: 520, w: 1480, h: 250, title: "Rubric", lines: ["what a good answer needs:", "correct, short, shows the working"] }]}
      steps={[{ t: at(6, "what"), p: 0 }, { t: at(6, "Answer"), p: 1 }, { t: at(6, "Answer", 2), p: 2 }, { t: at(6, "rubric"), p: 3 }, { t: at(6, "Pick"), p: 1, click: true }]} />
  </Shell>
);
const S07: React.FC = () => (
  <Shell s={7} section="3 · Walkthrough · case 9" v2>
    <Screen v2 what="seal, download salt, reveal" url="rubric-jury.vercel.app/case/9" cams={[{ t: 0, x: 800, y: 450, z: 0.72, rx: 12, ry: -18 }, { t: 2.5, x: 800, y: 430, z: 1.0, rx: 4, ry: 5 }, { t: 6, x: 800, y: 430, z: 1.0, rx: 4, ry: -5 }]}
      panels={[{ x: 60, y: 90, w: 480, h: 480, title: "Seal vote", big: "hidden", lines: ["only a hash goes on chain"] }, { x: 560, y: 90, w: 480, h: 480, title: "Download salt", lines: ["salt-case-9.json", "keep it safe"] }, { x: 1060, y: 90, w: 480, h: 480, title: "Reveal", big: "A", lines: ["after voting closes"] }]}
      steps={[{ t: at(7, "Sealing"), p: 0, click: true }, { t: at(7, "Download"), p: 1, click: true }, { t: at(7, "reveal", 2), p: 2, click: true }]} />
  </Shell>
);
const S08: React.FC = () => (
  <Shell s={8} section="3 · Walkthrough · case 9">
    <Screen real what="case 9 result and rewards" url="rubric-jury.vercel.app/case/9" cams={[{ t: 0, x: 800, y: 450, z: 0.72, rx: 12, ry: 18 }, { t: 3, x: 800, y: 380, z: 1.0, rx: 4, ry: 4 }, { t: 9, x: 800, y: 560, z: 1.0, rx: 4, ry: -4 }]}
      panels={[{ x: 60, y: 60, w: 1480, h: 150, title: "Case 9 · e2e-test · 15% of 80", lines: ["Verdict: A won 3–0"] }, { x: 60, y: 250, w: 720, h: 200, title: "Answer A", big: "12  ✓ won 3–0", tone: "good" }, { x: 820, y: 250, w: 720, h: 200, title: "Answer B", big: "14" },
        { x: 60, y: 500, w: 480, h: 290, title: "Juror g1flg0…64d", lines: ["5 GNOT staked", "voted A", "+0.166667 GNOT"] }, { x: 560, y: 500, w: 480, h: 290, title: "Juror g17zes…202", lines: ["4 GNOT staked", "voted A", "+0.166667 GNOT"] }, { x: 1060, y: 500, w: 480, h: 290, title: "AI judge g1tx5c…txz", lines: ["Gemini 3.6 Flash", "voted A", "+0.166667 GNOT"] }]}
      steps={[{ t: at(8, "three"), p: 1 }, { t: at(8, "g"), p: 3 }, { t: at(8, "g", 3), p: 4 }, { t: at(8, "AI"), p: 5 }, { t: at(8, "earned"), p: 5 }]} />
  </Shell>
);
const S09: React.FC = () => (
  <Shell s={9} section="3 · Walkthrough · case 9" v2>
    <Screen v2 what="juror record, then Telegram alert" url="rubric-jury.vercel.app/record" cams={[{ t: 0, x: 800, y: 450, z: 0.72, rx: 12, ry: -18 }, { t: 3, x: 640, y: 430, z: 1.0, rx: 4, ry: -6 }, { t: 5, x: 1000, y: 430, z: 1.0, rx: 4, ry: 6 }]}
      panels={[{ x: 60, y: 90, w: 900, h: 560, title: "Public record", lines: ["case 9 · voted A · with the jury · +0.166667 GNOT", "case 8 · …", "case 7 · …"] }, { x: 1000, y: 90, w: 540, h: 560, title: "Telegram alert", big: "You are drawn", lines: ["case 9 needs your vote"] }]}
      steps={[{ t: at(9, "record"), p: 0 }, { t: at(9, "Connect"), p: 1, click: true }]} />
  </Shell>
);
const S10: React.FC = () => (
  <Shell s={10} section="3 · Walkthrough · case 9" v2>
    <Screen v2 what="post a task with a reward" url="rubric-jury.vercel.app/post" cams={[{ t: 0, x: 800, y: 450, z: 0.72, rx: 12, ry: 18 }, { t: 2.5, x: 800, y: 430, z: 1.0, rx: 4, ry: 4 }]}
      panels={[{ x: 60, y: 90, w: 700, h: 560, title: "New task", lines: ["task text", "answers A and B", "reward: 1 GNOT"] }, { x: 840, y: 90, w: 700, h: 260, title: "Owner approves", big: "pending", tone: "ind" }, { x: 840, y: 400, w: 700, h: 250, title: "Then the jury sees it", lines: ["only real, approved work"] }]}
      steps={[{ t: at(10, "post"), p: 0, click: true }, { t: at(10, "owner"), p: 1 }, { t: at(10, "jurors"), p: 2 }]} />
  </Shell>
);
const S11: React.FC = () => {
  const t = useT();
  const a = at(11, "sealed"), b = at(11, "revealed");
  return (
    <Shell s={11} section="4 · Under the hood">
      <Headline from={0.1} top={140} size={64}>Commit, then reveal</Headline>
      <Cards w={470} h={360} top={290} gap={130} items={[
        { title: "Your vote + salt", mono: "A + a1b2c3…", body: "only you know both", from: at(11, "Under") + 0.3 },
        { title: "SHA-256", mono: "hash(vote + salt)", body: "one-way, can't be reversed", from: a },
        { title: "On chain", mono: "9f2c4be0…", body: "sealed, nobody can copy it", from: a + 0.5 },
      ]} steps={[{ t: at(11, "Under"), p: 0 }, { t: a, p: 1 }, { t: a + 0.7, p: 2 }, { t: b, p: 0 }]} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 740, textAlign: "center", fontFamily: mono, fontWeight: 700, fontSize: 34, color: C.ind, opacity: fade(t, b) }}>reveal: show vote + salt → chain re-hashes → must match</div>
    </Shell>
  );
};
const S12: React.FC = () => {
  const t = useT();
  const bars = [5, 4, 3, 2, 1];
  return (
    <Shell s={12} section="4 · Under the hood">
      <Headline from={0.1} top={130} size={60}>A draw nobody can predict</Headline>
      <Cards w={560} h={400} top={260} gap={60} cols={3} ry={8} items={[
        { title: "Weighted by stake", body: "more GNOT staked, a bigger chance", from: 0.3 },
        { title: "Secret hash chain", body: "the drawer holds the secret, so the jury can't be predicted", from: at(12, "secret") },
        { title: "10-minute delay", body: "new stake only counts after ten minutes", from: at(12, "New") },
      ]} steps={[{ t: at(12, "weighted"), p: 0 }, { t: at(12, "secret"), p: 1 }, { t: at(12, "New"), p: 2 }]} />
      <div style={{ position: "absolute", left: 160, right: 160, top: 720, display: "flex", gap: 14, alignItems: "flex-end", height: 120, opacity: fade(t, 0.8) }}>
        {bars.map((b, i) => <div key={i} style={{ width: 70 + 50 * 0, height: b * 22 * fade(t, 1 + i * 0.15, 0.6), background: C.ind, opacity: 0.35 + 0.13 * b, borderRadius: 8 }} />)}
        <div style={{ fontFamily: mono, fontWeight: 700, fontSize: 28, color: C.mute, marginLeft: 20, alignSelf: "center" }}>stake → chance</div>
      </div>
    </Shell>
  );
};
const S13: React.FC = () => (
  <Shell s={13} section="4 · Under the hood">
    <Headline from={0.1} top={140} size={60}>Built to be checked</Headline>
    <Cards w={330} h={400} top={300} gap={40} cols={5} ry={6} items={[
      { icon: "🔁", title: "Appeals", body: "a bigger, fresh jury", from: at(13, "appeal") },
      { icon: "📦", title: "Reusable package", body: "other apps can use the jury", from: at(13, "reusable") },
      { icon: "🔗", title: "Source on chain", body: "read it on Gno.land", from: at(13, "source") },
      { icon: "☁️", title: "Gemini in the cloud", body: "the AI judge runs by itself", from: at(13, "Gemini") },
      { icon: "✅", title: "Tests in CI", body: "every change is checked", from: at(13, "tests") },
    ]} steps={[{ t: at(13, "appeal"), p: 0 }, { t: at(13, "reusable"), p: 1 }, { t: at(13, "source"), p: 2 }, { t: at(13, "Gemini"), p: 3 }, { t: at(13, "tests"), p: 4 }]} />
  </Shell>
);
const S14: React.FC = () => {
  const t = useT();
  return (
    <Shell s={14} section="5 · Honest limits">
      <Headline from={0.1} top={120} size={60}>Honest limits</Headline>
      <Cards w={500} h={300} top={240} gap={60} cols={3} ry={8} items={[
        { title: "Majority ≠ truth", body: "a majority is not always right", from: at(14, "majority") - 0.4, tone: "warn" },
        { title: "Testnet only", body: "Onyx, test GNOT, no real money", from: at(14, "testnet") - 0.4, tone: "warn" },
        { title: "Free-tier judge", body: "Gemini runs on a free tier", from: at(14, "Gemini") - 0.4, tone: "warn" },
      ]} steps={[{ t: at(14, "majority"), p: 0 }, { t: at(14, "testnet"), p: 1 }, { t: at(14, "Gemini"), p: 2 }]} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 660, textAlign: "center", opacity: fade(t, at(14, "Try") - 0.2), transform: `translateY(${(1 - fade(t, at(14, "Try") - 0.2)) * 20}px)` }}>
        <div style={{ display: "inline-flex", alignItems: "center", gap: 20, background: C.card, border: `2px solid ${C.ind}`, borderRadius: 24, padding: "20px 44px", boxShadow: "0 0 70px rgba(67,56,202,0.28)" }}><LogoMark size={64} /><span style={{ fontFamily: grot, fontWeight: 700, fontSize: 56, color: C.ind }}>rubric-jury.vercel.app</span></div>
        <div style={{ fontFamily: mono, fontWeight: 500, fontSize: 26, color: C.mute, marginTop: 20 }}>Onyx testnet · transactions: docs/transactions.md in the repo</div>
      </div>
    </Shell>
  );
};

/* ---------- thumbnail (intro frame and rubric-thumbnail.png) ---------- */
const Thumb: React.FC = () => (
  <AbsoluteFill style={{ fontFamily: inter, background: C.bg, overflow: "hidden" }}>
    <div style={{ position: "absolute", left: 1000, top: -400, width: 1300, height: 1300, borderRadius: 1300, background: "radial-gradient(circle,rgba(67,56,202,0.16),transparent 65%)" }} />
    <div style={{ position: "absolute", left: 110, top: 150, display: "flex", alignItems: "center", gap: 36 }}>
      <LogoMark size={170} />
      <div style={{ fontFamily: grot, fontWeight: 700, fontSize: 210, color: C.ink, letterSpacing: -8, lineHeight: 1 }}>Rubric</div>
    </div>
    <div style={{ position: "absolute", left: 110, top: 440, fontFamily: grot, fontWeight: 700, fontSize: 84, lineHeight: 1.08, color: C.ink, letterSpacing: -2 }}>Humans and AI,<br /><span style={{ color: C.ind }}>judged by the same jury</span></div>
    <div style={{ position: "absolute", left: 110, top: 760, fontFamily: mono, fontWeight: 700, fontSize: 36, color: C.mute }}>Gno.land · staked jury · Gemini judge</div>
    <AbsoluteFill style={{ perspective: 1800 }}>
      <div style={{ position: "absolute", left: 1210, top: 170, width: 600, height: 640, transform: "rotateY(-22deg) rotateX(8deg) rotateZ(3deg)", background: C.card, border: `2px solid ${C.line}`, borderRadius: 34, padding: "34px 38px", boxSizing: "border-box", boxShadow: "0 60px 110px rgba(15,23,42,0.28), 0 0 0 10px rgba(255,255,255,0.8)" }}>
        <div style={{ fontFamily: grot, fontWeight: 700, fontSize: 40, color: C.ink }}>Case 9 jury</div>
        {[["A", "Juror g1flg0…64d", "5 GNOT staked"], ["B", "Juror g17zes…202", "4 GNOT staked"], ["AI", "g1tx5c…txz", "Gemini 3.6 Flash"]].map(([r, n, p], i) => (
          <div key={r} style={{ marginTop: 24, padding: "16px 20px", borderRadius: 18, background: i === 0 ? C.indSoft : "#F8FAFC", border: i === 0 ? `3px solid ${C.ind}` : `2px solid ${C.line}`, boxShadow: i === 0 ? "0 0 40px rgba(67,56,202,0.35)" : "none" }}>
            <div style={{ fontFamily: inter, fontWeight: 700, fontSize: 30, color: C.ink }}>{n}</div>
            <div style={{ display: "flex", justifyContent: "space-between", marginTop: 6, fontFamily: mono, fontWeight: 700, fontSize: 24 }}><span style={{ color: C.mute }}>{p}</span><span style={{ color: C.green }}>+0.166667</span></div>
          </div>
        ))}
        <div style={{ marginTop: 26, fontFamily: mono, fontWeight: 700, fontSize: 24, color: C.green }}>Answer A won 3–0 ✓</div>
      </div>
    </AbsoluteFill>
  </AbsoluteFill>
);

const Thumb2: React.FC = () => (
  <AbsoluteFill style={{ fontFamily: inter, background: C.bg, overflow: "hidden" }}>
    <div style={{ position: "absolute", left: 1000, top: -400, width: 1300, height: 1300, borderRadius: 1300, background: "radial-gradient(circle,rgba(67,56,202,0.18),transparent 65%)" }} />
    <div style={{ position: "absolute", left: 100, top: 90 }}><Wordmark size={96} /></div>
    <div style={{ position: "absolute", left: 100, top: 300, fontFamily: grot, fontWeight: 700, fontSize: 190, lineHeight: 1, letterSpacing: -7, color: C.ink }}>Who checks<br /><span style={{ color: C.ind }}>the AI?</span></div>
    <div style={{ position: "absolute", left: 100, top: 800, fontFamily: mono, fontWeight: 700, fontSize: 38, color: C.mute }}>Staked jury · humans + AI · Gno.land</div>
    <AbsoluteFill style={{ perspective: 1800 }}>
      <div style={{ position: "absolute", left: 1230, top: 90, width: 520, height: 900, transform: "rotateY(-20deg) rotateX(6deg) rotateZ(4deg)", borderRadius: 70, background: "#fff", border: "14px solid #1E1B4B", boxShadow: "0 70px 120px rgba(15,23,42,0.35), 0 0 120px rgba(67,56,202,0.35)", overflow: "hidden" }}>
        <div style={{ background: C.ind, padding: "44px 28px 20px", color: "#fff", fontFamily: grot, fontWeight: 700, fontSize: 30 }}>Rubric Jury</div>
        <div style={{ margin: "34px 22px 0", background: C.indSoft, border: `3px solid ${C.ind}`, borderRadius: 24, padding: 26, boxShadow: "0 0 50px rgba(67,56,202,0.35)" }}>
          <div style={{ fontFamily: grot, fontWeight: 700, fontSize: 40, color: C.ink, lineHeight: 1.15 }}>You've been drawn</div>
          <div style={{ fontSize: 27, color: C.mute, marginTop: 12, lineHeight: 1.35 }}>A case needs your vote.</div>
          <div style={{ marginTop: 24, background: C.ind, color: "#fff", borderRadius: 16, textAlign: "center", padding: "16px 0", fontWeight: 700, fontSize: 28 }}>Open case</div>
        </div>
        <div style={{ margin: "26px 22px 0", border: `2px solid ${C.line}`, borderRadius: 24, padding: 22 }}>
          <div style={{ fontFamily: grot, fontWeight: 700, fontSize: 30 }}>Leaderboard</div>
          <div style={{ fontSize: 25, color: C.ind, fontWeight: 700, marginTop: 10 }}>Gemini judge · AI</div>
          <div style={{ fontSize: 25, color: C.mute, marginTop: 6 }}>Test rater 1 · human</div>
        </div>
      </div>
    </AbsoluteFill>
  </AbsoluteFill>
);

/* ---------- rough cut (v3): one composition, a Sequence per shot, placeholder screens ---------- */
type Shot = (typeof v3)[number];
const LEAD = 0.4;
const bnd = (i: number) => (i === 0 ? 0 : v3[i].start - LEAD);
const ROUGH_TOTAL = v3[v3.length - 1].start + v3[v3.length - 1].dur + 0.8;
const urlFor = (n: number) => (n <= 5 ? "rubric-jury.vercel.app/post" : n <= 12 ? "rubric-jury.vercel.app/cases" : n <= 15 ? "rubric-jury.vercel.app/apply" : "rubric-jury.vercel.app/leaderboard");
const RSubs: React.FC<{ shot: Shot; lead: number }> = ({ shot, lead }) => {
  const t = useT() - lead;
  const l = shot.subs.find((x) => t >= x.a - 0.08 && t < x.b - 0.08);
  return l ? (
    <div style={{ position: "absolute", left: 0, right: 0, bottom: 40, display: "flex", justifyContent: "center" }}>
      <div style={{ background: "rgba(15,23,42,0.92)", color: "#fff", fontFamily: inter, fontSize: 42, fontWeight: 600, padding: "14px 34px", borderRadius: 16, maxWidth: 1640, textAlign: "center", lineHeight: 1.25 }}>{l.text}</div>
    </div>
  ) : null;
};
const ChipRow: React.FC<{ items: string[]; from: number; top: number }> = ({ items, from, top }) => {
  const t = useT();
  return (
    <div style={{ position: "absolute", left: 0, right: 0, top, display: "flex", justifyContent: "center", gap: 28 }}>
      {items.map((x, i) => { const o = fade(t, from + i * 0.5, 0.5); return <div key={i} style={{ opacity: o, transform: `translateY(${(1 - o) * 20}px)`, background: C.card, border: `3px solid ${C.ind}`, color: C.ind, borderRadius: 999, padding: "16px 34px", fontFamily: grot, fontWeight: 700, fontSize: 44, boxShadow: "0 0 50px rgba(67,56,202,0.3)" }}>{x}</div>; })}
    </div>
  );
};
const RShot: React.FC<{ i: number }> = ({ i }) => {
  const shot = v3[i], lead = shot.start - bnd(i), t = useT(), f = useCurrentFrame(), { fps } = useVideoConfig();
  const at = (k: number) => lead + (k - shot.start);
  const click = at(shot.click);
  const n = shot.n;
  let body: React.ReactNode;
  if (n === 1) {
    const sp = spring({ frame: f, fps, config: { damping: 15, stiffness: 55 } });
    body = (
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 170, perspective: 1600 }}>
        <div style={{ transform: `rotateY(${(1 - sp) * -95 + Math.sin(t * 0.8) * 6}deg) scale(${0.5 + sp * 0.5})`, opacity: Math.min(1, sp * 1.6), filter: "drop-shadow(0 40px 50px rgba(67,56,202,0.35))" }}><LogoMark size={300} /></div>
        <div style={{ fontFamily: grot, fontWeight: 700, fontSize: 150, letterSpacing: -5, marginTop: 40, opacity: fade(t, 0.8, 0.7) }}>Who checks the AI?</div>
      </AbsoluteFill>
    );
  } else if (n === 2) {
    body = <><Headline from={0.1} top={150} size={64}>A staked jury, humans and AI</Headline><Cards w={450} h={330} top={330} gap={120} items={[{ icon: "💰", title: "Staked", body: "Tokens behind every vote", from: at(shot.click) }, { icon: "🎲", title: "Random", body: "Jurors drawn by chance", from: at(shot.click) + 1.2 }, { icon: "🧑‍⚖️", title: "Humans + AI judge", body: "One leaderboard", from: at(shot.click) + 2.4 }]} steps={[{ t: at(shot.click), p: 0 }, { t: at(shot.click) + 1.2, p: 1 }, { t: at(shot.click) + 2.4, p: 2 }]} /></>;
  } else if (n === 13) {
    body = <><Headline from={0.1} top={170} size={64}>Gemini on the leaderboard</Headline><ChipRow top={400} from={click} items={["7 of 7 matched the ruling", "4: only vote revealed (outage)"]} /></>;
  } else if (n === 18) {
    body = <><Headline from={0.1} top={170} size={64}>Real test, from the chain</Headline><ChipRow top={400} from={click} items={["15/15 sealed + revealed (#9–#13)", "25/33 overall"]} /></>;
  } else if (n === 21) {
    body = (
      <AbsoluteFill style={{ alignItems: "center", paddingTop: 210 }}>
        <LogoMark size={200} />
        <div style={{ fontFamily: grot, fontWeight: 700, fontSize: 84, marginTop: 40, opacity: fade(t, 0.3, 0.6) }}>A reusable jury package for any Gno app</div>
        <div style={{ marginTop: 40, background: C.card, border: `2px solid ${C.ind}`, borderRadius: 24, padding: "18px 44px", fontFamily: grot, fontWeight: 700, fontSize: 56, color: C.ind, opacity: fade(t, at(shot.click) + 0.8, 0.6), boxShadow: "0 0 70px rgba(67,56,202,0.28)" }}>rubric-jury.vercel.app</div>
        <div style={{ fontFamily: mono, fontSize: 30, color: C.mute, marginTop: 22, opacity: fade(t, at(shot.click) + 1.6, 0.6) }}>github.com · Onyx testnet</div>
      </AbsoluteFill>
    );
  } else {
    const hasClick = !/^none/.test(shot.act);
    const steps: Step[] = hasClick ? [{ t: click, p: 0, click: true }, { t: click + 1.4, p: 1 }] : [{ t: click, p: 0 }];
    const sign = i % 2 ? 1 : -1;
    body = (
      <>
        <Screen what={shot.story.slice(0, 70)} url={urlFor(n)} v2={false}
          cams={[{ t: 0, x: 800, y: 450, z: 0.74, rx: 11, ry: 16 * sign }, { t: lead + 0.8, x: 800, y: 420, z: 0.98, rx: 4, ry: 5 * sign }, { t: lead + 6, x: 800, y: 430, z: 1.0, rx: 4, ry: -5 * sign }]}
          panels={[{ x: 60, y: 90, w: 1480, h: 380, title: `Shot ${n}: real live-site recording goes here`, lines: [shot.story] }, { x: 60, y: 520, w: 1480, h: 260, title: "Cursor / action", lines: [shot.act] }]} steps={steps} />
        {n === 17 && <ChipRow top={110} from={click} items={["5 drawn · 100% agreement", "No AI on #11, #12"]} />}
      </>
    );
  }
  return (
    <AbsoluteFill style={{ fontFamily: inter, background: C.bg, color: C.ink }}>
      <Bg />
      <AbsoluteFill style={{ opacity: Math.min(fade(t, 0, 0.25), 1 - fade(t, Math.max(0.5, (i + 1 < v3.length ? bnd(i + 1) : ROUGH_TOTAL) - bnd(i) - 0.25), 0.25)) }}>
        <Tag section={shot.section} />
        {body}
      </AbsoluteFill>
      <RSubs shot={shot} lead={lead} />
    </AbsoluteFill>
  );
};
const Rough: React.FC = () => (
  <AbsoluteFill>
    {v3.map((s, i) => {
      const from = Math.round(bnd(i) * FPS), end = Math.round((i + 1 < v3.length ? bnd(i + 1) : ROUGH_TOTAL) * FPS);
      return <Sequence key={i} from={from} durationInFrames={end - from}><RShot i={i} /></Sequence>;
    })}
  </AbsoluteFill>
);

/* ---------- final cut (v4): real screenshots of the live site, 3D tilt, rings, cursor, ripples ---------- */
type S4 = (typeof v4)[number];
const bnd4 = (i: number) => (i === 0 ? 0 : v4[i].start - LEAD);
const FINAL_TOTAL = v4[v4.length - 1].start + v4[v4.length - 1].dur + 0.8;
type Img = { src: string; h: number };
type R4 = { t: number; to?: number; x: number; y: number; w: number; h: number; img?: number };
type Cur4 = { t: number; x: number; y: number; click?: boolean }[];
type Cam4 = { t: number; x: number; y: number; z: number; rx: number; ry: number };
const IW = 1440;
const Real: React.FC<{ imgs: Img[]; swap?: number[]; rings: R4[]; cursor: Cur4; cams: Cam4[] }> = ({ imgs, swap = [], rings, cursor, cams }) => {
  const t = useT(), f = useCurrentFrame(), { fps } = useVideoConfig();
  const cur = swap.filter((x) => t >= x).length, img = imgs[Math.min(cur, imgs.length - 1)];
  const cv = (k: "x" | "y" | "z" | "rx" | "ry") => interpolate(t, cams.map((c) => c.t), cams.map((c) => c[k]), { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const enter = spring({ frame: f, fps, config: { damping: 20, stiffness: 70 } });
  const px = cursor.length ? interpolate(t, cursor.flatMap((c, k) => [Math.max(k ? cursor[k - 1].t + 0.2 : 0, c.t - 0.9), c.t]), cursor.flatMap((c, k) => [k ? cursor[k - 1].x : IW - 160, c.x]), { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease }) : 0;
  const py = cursor.length ? interpolate(t, cursor.flatMap((c, k) => [Math.max(k ? cursor[k - 1].t + 0.2 : 0, c.t - 0.9), c.t]), cursor.flatMap((c, k) => [k ? cursor[k - 1].y : 700, c.y]), { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease }) : 0;
  const pulse = 1 + Math.sin(t * 4) * 0.05;
  return (
    <AbsoluteFill style={{ perspective: 2600 }}>
      <div style={{ position: "absolute", left: 960, top: 500 + (1 - enter) * 60, width: 0, height: 0, transformStyle: "preserve-3d", transform: `rotateX(${cv("rx")}deg) rotateY(${cv("ry") + Math.sin(t * 0.6) * 1.2}deg) scale(${cv("z") * (0.9 + 0.1 * enter)})`, opacity: Math.min(1, enter * 1.5) }}>
        <div style={{ position: "absolute", left: -cv("x"), top: -cv("y"), width: IW, height: img.h, borderRadius: 18, overflow: "hidden", boxShadow: "0 50px 120px rgba(15,23,42,0.25), 0 0 0 8px rgba(255,255,255,0.8)", background: "#fff" }}>
          <Img src={staticFile(img.src)} style={{ width: IW, height: img.h, display: "block" }} />
          {rings.filter((r) => (r.img ?? 0) === Math.min(cur, imgs.length - 1)).map((r, i) => {
            const a = Math.min(fade(t, r.t, 0.35), 1 - fade(t, r.to ?? 999, 0.35));
            return a > 0.01 ? <div key={i} style={{ position: "absolute", left: r.x - 6, top: r.y - 5, width: r.w + 12, height: r.h + 10, borderRadius: 12, border: `4px solid ${C.ind}`, boxShadow: `0 0 ${38 * pulse}px ${6 * pulse}px rgba(67,56,202,0.5)`, background: "rgba(67,56,202,0.05)", opacity: a, boxSizing: "border-box" }} /> : null;
          })}
          {cursor.filter((c) => c.click && t >= c.t && t < c.t + 0.8).map((c, i) => { const k = (t - c.t) / 0.8; return <div key={i} style={{ position: "absolute", left: c.x - 60 * k - 6, top: c.y - 60 * k - 6, width: 120 * k + 12, height: 120 * k + 12, borderRadius: 999, border: `4px solid ${C.ind}`, opacity: 1 - k, background: `rgba(67,56,202,${0.2 * (1 - k)})` }} />; })}
          {cursor.length > 0 && <svg width="46" height="54" viewBox="0 0 24 28" style={{ position: "absolute", left: px - 3, top: py - 2, filter: "drop-shadow(0 6px 8px rgba(15,23,42,0.4))", transform: `scale(${cursor.some((c) => c.click && t >= c.t && t < c.t + 0.18) ? 0.82 : 1})`, transformOrigin: "3px 2px" }}><path d="M3 2l0 19 5-4.6 3.4 7.8 3-1.4-3.4-7.6 7-.2z" fill="#0F172A" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>}
        </div>
      </div>
    </AbsoluteFill>
  );
};
const row = (y: number, h = 90) => ({ x: 281, y, w: 1118, h });
const LB: Img = { src: "shots/leaderboard.png", h: 900 }, LBT: Img = { src: "shots/leaderboard-tall.png", h: 1331 }, C9: Img = { src: "shots/case9.png", h: 900 }, C9T: Img = { src: "shots/case9-tall.png", h: 1562 };
const cam = (t: number, x: number, y: number, z: number, rx: number, ry: number): Cam4 => ({ t, x, y, z, rx, ry });
function fcfg(n: number, F: (x: number) => number, lead: number, end: number) {
  const sg = n % 2 ? 1 : -1, W = { x: 760, y: 450 };
  const wide = (cx = W.x, cy = W.y, z = 0.78) => [cam(0, cx, cy, z - 0.12, 10, 15 * sg), cam(F(0.15), cx, cy, z, 3, 4 * sg), cam(end, cx, cy, z + 0.06, 3, -4 * sg)];
  switch (n) {
    case 3: return { imgs: [{ src: "shots/review-pending.png", h: 900 }], rings: [{ t: F(0.38), to: F(0.8), ...{ x: 280, y: 297, w: 1120, h: 110 } }, { t: F(0.6), ...{ x: 280, y: 183, w: 150, h: 41 } }], cursor: [{ t: F(0.45), x: 1333, y: 343, click: true }], cams: wide(840, 380, 0.88) };
    case 4: return { imgs: [{ src: "shots/review-approved.png", h: 900 }], rings: [{ t: F(0.3), ...{ x: 280, y: 297, w: 1120, h: 93 } }, { t: F(0.62), ...{ x: 1168, y: 326, w: 118, h: 34 } }], cursor: [{ t: F(0.7), x: 1222, y: 343, click: true }], cams: wide(840, 400, 0.88) };
    case 5: return { imgs: [C9], rings: [{ t: F(0.12), to: F(0.34), x: 280, y: 233, w: 1120, h: 148 }, { t: F(0.34), to: F(0.55), x: 280, y: 410, w: 1120, h: 121 }, { t: F(0.55), to: F(0.72), x: 280, y: 680, w: 1120, h: 90 }, { t: F(0.78), x: 305, y: 343, w: 560, h: 20 }], cursor: [{ t: F(0.2), x: 900, y: 290 }, { t: F(0.42), x: 700, y: 480 }, { t: F(0.62), x: 800, y: 735 }, { t: F(0.85), x: 700, y: 352 }], cams: wide(840, 450, 0.8) };
    case 6: return { imgs: [C9], rings: [{ t: F(0.22), to: F(0.42), x: 280, y: 167, w: 273, h: 38 }, { t: F(0.42), to: F(0.6), x: 562, y: 167, w: 273, h: 38 }, { t: F(0.6), to: F(0.78), x: 844, y: 167, w: 273, h: 38 }, { t: F(0.78), x: 1126, y: 167, w: 274, h: 38 }], cursor: [{ t: F(0.25), x: 420, y: 190 }, { t: F(0.45), x: 700, y: 190 }, { t: F(0.62), x: 980, y: 190 }, { t: F(0.8), x: 1260, y: 190 }], cams: wide(840, 300, 0.95) };
    case 7: return { imgs: [C9T], rings: [{ t: F(0.12), to: F(0.4), x: 280, y: 799, w: 1120, h: 83 }, { t: F(0.4), to: F(0.72), x: 280, y: 948, w: 415, h: 92 }, { t: F(0.72), x: 280, y: 1318, w: 1120, h: 86 }], cursor: [{ t: F(0.2), x: 700, y: 840 }, { t: F(0.5), x: 480, y: 1000 }, { t: F(0.78), x: 700, y: 1380 }], cams: [cam(0, 840, 800, 0.7, 10, 14), cam(F(0.15), 840, 860, 0.85, 3, 4), cam(F(0.45), 600, 1000, 0.88, 3, -4), cam(F(0.75), 840, 1330, 0.85, 3, 4), cam(end, 840, 1340, 0.85, 3, -3)] };
    case 8: return { imgs: [C9T], rings: [{ t: F(0.22), x: 280, y: 1134, w: 1120, h: 116 }], cursor: [{ t: F(0.3), x: 900, y: 1200 }], cams: [cam(0, 840, 1100, 0.7, 10, -14), cam(F(0.2), 840, 1190, 0.86, 3, -4), cam(end, 840, 1190, 0.9, 3, 4)] };
    case 9: return { imgs: [LB], rings: [{ t: F(0.45), ...row(367) }], cursor: [{ t: F(0.5), x: 560, y: 412 }], cams: wide(840, 400, 0.88) };
    case 10: return { imgs: [LB], rings: [{ t: F(0.1), ...row(367) }], cursor: [], cams: wide(840, 400, 0.84) };
    case 11: return { imgs: [LB], rings: [{ t: F(0.3), ...row(457) }, { t: F(0.62), x: 397, y: 509, w: 230, h: 26 }], cursor: [{ t: F(0.65), x: 510, y: 522 }], cams: [cam(0, 840, 450, 0.68, 10, 15), cam(F(0.25), 700, 500, 1.02, 3, 4), cam(end, 700, 500, 1.08, 3, -3)] };
    case 12: return { imgs: [{ src: "shots/cases.png", h: 900 }, { src: "shots/case6.png", h: 900 }], swap: [F(0.62)], rings: [{ t: F(0.12), x: 280, y: 310, w: 1120, h: 62 }, { t: F(0.38), x: 280, y: 373, w: 1120, h: 62 }, { t: F(0.72), img: 1, x: 1048, y: 122, w: 92, h: 24 }], cursor: [{ t: F(0.18), x: 700, y: 341 }, { t: F(0.42), x: 700, y: 404 }], cams: wide(840, 380, 0.85) };
    case 13: { const names: [number, number][] = [[742, 0.4], [612, 0.5], [457, 0.58], [677, 0.67], [937, 0.78], [547, 0.9]]; return { imgs: [LBT], rings: names.map(([y, f], i) => ({ t: F(f), to: i < 5 ? F(names[i + 1][1]) : undefined, ...row(y, y === 457 ? 90 : 65) })), cursor: names.map(([y, f]) => ({ t: F(f), x: 560, y: y + 30 })), cams: [cam(0, 840, 600, 0.52, 9, 14), cam(F(0.2), 840, 700, 0.66, 3, 4), cam(end, 840, 720, 0.68, 3, -3)] }; }
    case 16: return { imgs: [{ src: "shots/outage-0.png", h: 900 }, { src: "shots/outage-2.png", h: 900 }], swap: [F(0.78)], rings: [{ t: F(0.2), to: F(0.75), x: 280, y: 31, w: 1120, h: 45 }, { t: F(0.82), img: 1, ...row(367) }], cursor: [{ t: F(0.3), x: 800, y: 54 }], cams: [cam(0, 840, 300, 0.7, 10, 15), cam(F(0.15), 840, 200, 1.0, 3, 4), cam(end, 840, 300, 0.85, 3, -3)] };
    case 14: return { imgs: [LBT], rings: [], cursor: [], cams: [cam(0, 840, 600, 0.52, 9, -14), cam(F(0.2), 840, 640, 0.62, 3, -4), cam(end, 840, 640, 0.66, 3, 3)] };
    default: return null;
  }
}
const FShot: React.FC<{ i: number }> = ({ i }) => {
  const shot = v4[i], lead = shot.start - bnd4(i), t = useT(), f = useCurrentFrame(), { fps } = useVideoConfig();
  const n = shot.n, end = (i + 1 < v4.length ? bnd4(i + 1) : FINAL_TOTAL) - bnd4(i);
  const F = (x: number) => lead + shot.dur * x, A = lead + shot.click - shot.start;
  const c = fcfg(n, F, lead, end);
  let body: React.ReactNode = null;
  if (c) body = <Real imgs={c.imgs} swap={(c as { swap?: number[] }).swap} rings={c.rings} cursor={c.cursor} cams={c.cams} />;
  if (n === 1) {
    const sp = spring({ frame: f, fps, config: { damping: 15, stiffness: 55 } });
    body = <AbsoluteFill style={{ alignItems: "center", paddingTop: 170, perspective: 1600 }}><div style={{ transform: `rotateY(${(1 - sp) * -95 + Math.sin(t * 0.8) * 6}deg) scale(${0.5 + sp * 0.5})`, opacity: Math.min(1, sp * 1.6), filter: "drop-shadow(0 40px 50px rgba(67,56,202,0.35))" }}><LogoMark size={300} /></div><div style={{ fontFamily: grot, fontWeight: 700, fontSize: 150, letterSpacing: -5, marginTop: 40, opacity: fade(t, 0.8, 0.7) }}>Who checks the AI?</div></AbsoluteFill>;
  } else if (n === 2) {
    body = <><Headline from={0.1} top={150} size={64}>A staked jury, humans and AI</Headline><Cards w={450} h={330} top={330} gap={120} items={[{ icon: "💰", title: "Staked", body: "Tokens behind every vote", from: A }, { icon: "🎲", title: "Random", body: "Jurors drawn by chance", from: A + 1.2 }, { icon: "🧑‍⚖️", title: "Humans + AI judge", body: "One leaderboard", from: A + 2.4 }]} steps={[{ t: A, p: 0 }, { t: A + 1.2, p: 1 }, { t: A + 2.4, p: 2 }]} /></>;
  } else if (n === 10) {
    body = <>{body}<ChipRow top={90} from={A} items={["7 of 7 matched the ruling", "4: only vote revealed (outage)"]} /></>;
  } else if (n === 14) {
    body = <>{body}<ChipRow top={90} from={A} items={["5 drawn · 100% agreement", "No AI on #11, #12"]} /></>;
  } else if (n === 15) {
    body = <><Headline from={0.1} top={190} size={64}>Real test, from the chain</Headline><ChipRow top={420} from={A} items={["15/15 sealed + revealed (#9–#13)", "25/33 overall"]} /></>;
  } else if (n === 16) {
    body = <>{body}<ChipRow top={90} from={A} items={["network blocked on purpose for this shot", "then unblocked: the page recovers"]} /></>;
  } else if (n === 17) {
    body = <AbsoluteFill style={{ alignItems: "center", paddingTop: 300 }}><div style={{ fontFamily: grot, fontWeight: 700, fontSize: 84, textAlign: "center", maxWidth: 1500, lineHeight: 1.1, opacity: fade(t, 0.3, 0.6) }}>Testers asked for clear warnings</div><div style={{ fontFamily: mono, fontWeight: 700, fontSize: 40, color: C.ind, marginTop: 40, opacity: fade(t, 1.2, 0.6) }}>locked wallet · network down · the site tells you</div></AbsoluteFill>;
  } else if (n === 18) {
    body = <AbsoluteFill style={{ alignItems: "center", paddingTop: 210 }}><LogoMark size={200} /><div style={{ fontFamily: grot, fontWeight: 700, fontSize: 84, marginTop: 40, opacity: fade(t, 0.3, 0.6) }}>A reusable jury package for any Gno app</div><div style={{ marginTop: 40, background: C.card, border: `2px solid ${C.ind}`, borderRadius: 24, padding: "18px 44px", fontFamily: grot, fontWeight: 700, fontSize: 56, color: C.ind, opacity: fade(t, A + 0.8, 0.6), boxShadow: "0 0 70px rgba(67,56,202,0.28)" }}>rubric-jury.vercel.app</div><div style={{ fontFamily: mono, fontSize: 30, color: C.mute, marginTop: 22, opacity: fade(t, A + 1.6, 0.6) }}>GitHub · Onyx testnet</div></AbsoluteFill>;
  }
  return (
    <AbsoluteFill style={{ fontFamily: inter, background: C.bg, color: C.ink }}>
      <Bg />
      <AbsoluteFill style={{ opacity: Math.min(fade(t, 0, 0.25), 1 - fade(t, Math.max(0.5, end - 0.25), 0.25)) }}><Tag section={shot.section} />{body}</AbsoluteFill>
      <RSubs shot={shot as unknown as Shot} lead={lead} />
    </AbsoluteFill>
  );
};
const Final: React.FC = () => (
  <AbsoluteFill>
    {v4.map((s, i) => { const from = Math.round(bnd4(i) * FPS), end = Math.round((i + 1 < v4.length ? bnd4(i + 1) : FINAL_TOTAL) * FPS); return <Sequence key={i} from={from} durationInFrames={end - from}><FShot i={i} /></Sequence>; })}
  </AbsoluteFill>
);

/* ---------- v2 fast cut: screens fill the frame, push-ins on the spoken element, whip transitions ---------- */
const W5 = 0.3, GAP5 = 0.35;
const bnd5 = (i: number) => (i === 0 ? 0 : v5[i].start - W5);
const TOTAL5 = v5[v5.length - 1].start + v5[v5.length - 1].dur + 0.7;
type Tg = [number, number, number, number, number?, number?]; // t, page x, page y, zoom, rx, ry
type Rg = { t: number; to?: number; x: number; y: number; w: number; h: number; img?: number };
type Cu = { t: number; x: number; y: number; click?: boolean }[];
const clampc = (x: number, y: number, z: number, h: number) => {
  const cx = 1440 * z <= 1920 ? 720 : Math.min(Math.max(x, 960 / z), 1440 - 960 / z);
  const cy = h * z <= 1080 ? h / 2 + 40 / z : Math.min(Math.max(y, 500 / z), h - 580 / z);
  return [cx, cy];
};
const Real5: React.FC<{ imgs: { src: string; h: number }[]; swap?: number[]; tg: Tg[]; rings?: Rg[]; cursor?: Cu; veil?: number }> = ({ imgs, swap = [], tg, rings = [], cursor: cursorIn = [], veil = 0 }) => {
  const t = useT();
  const cursor: Cu = []; cursorIn.forEach((c) => { const p = cursor.length ? cursor[cursor.length - 1].t : -9; cursor.push({ ...c, t: Math.max(c.t, p + 0.25) }); });
  const cur = Math.min(swap.filter((x) => t >= x).length, imgs.length - 1), img = imgs[cur];
  // keyframes: hold, then a quick move (<= 0.7 s) to each target
  const kt: number[] = [], kv: number[][] = [];
  const tgs: Tg[] = []; tg.forEach((g) => { const prev = tgs.length ? tgs[tgs.length - 1][0] : -1; tgs.push([Math.max(g[0], prev + 0.08), ...g.slice(1)] as Tg); });
  tgs.forEach((g, i) => {
    const [cx, cy] = clampc(g[1], g[2], g[3], img.h); const v = [cx, cy, g[3], g[4] ?? 3, g[5] ?? (i % 2 ? -4 : 4)];
    if (i > 0) { const mv = Math.min(0.7, (g[0] - tgs[i - 1][0]) * 0.9); kt.push(Math.max(g[0] - mv, kt[kt.length - 1] + 0.01)); kv.push(kv[kv.length - 1]); }
    kt.push(Math.max(g[0], kt.length ? kt[kt.length - 1] + 0.01 : g[0])); kv.push(v);
  });
  const ks = kt;
  const cv = (k: number) => interpolate(t, ks, kv.map((v) => v[k]), { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const z = cv(2) * (1 + 0.012 * t), pulse = 1 + Math.sin(t * 5) * 0.05;
  const cx = cv(0), cy = cv(1);
  const px = cursor.length ? interpolate(t, cursor.flatMap((c, k) => [Math.max(k ? cursor[k - 1].t + 0.1 : 0, c.t - 0.5), c.t]), cursor.flatMap((c, k) => [k ? cursor[k - 1].x : 1200, c.x]), { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease }) : 0;
  const py = cursor.length ? interpolate(t, cursor.flatMap((c, k) => [Math.max(k ? cursor[k - 1].t + 0.1 : 0, c.t - 0.5), c.t]), cursor.flatMap((c, k) => [k ? cursor[k - 1].y : 700, c.y]), { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease }) : 0;
  return (
    <AbsoluteFill style={{ perspective: 2400 }}>
      <div style={{ position: "absolute", left: 960, top: 500, width: 0, height: 0, transformStyle: "preserve-3d", transform: `rotateX(${cv(3)}deg) rotateY(${cv(4) + Math.sin(t * 0.9) * 1.2}deg) scale(${z})` }}>
        <div style={{ position: "absolute", left: -cx, top: -cy, width: 1440, height: img.h, borderRadius: 14, overflow: "hidden", boxShadow: "0 40px 100px rgba(15,23,42,0.28)", background: "#fff" }}>
          <Img src={staticFile(img.src)} style={{ width: 1440, height: img.h, display: "block" }} />
          {rings.filter((r) => (r.img ?? 0) === cur).map((r, i) => {
            const a = Math.min(fade(t, r.t, 0.18), 1 - fade(t, r.to ?? 999, 0.18));
            return a > 0.01 ? <div key={i} style={{ position: "absolute", left: r.x - 5, top: r.y - 4, width: r.w + 10, height: r.h + 8, borderRadius: 10, border: `3.5px solid ${C.ind}`, boxShadow: `0 0 ${30 * pulse}px ${5 * pulse}px rgba(67,56,202,0.5)`, background: "rgba(67,56,202,0.06)", opacity: a, boxSizing: "border-box" }} /> : null;
          })}
          {cursor.filter((c) => c.click && t >= c.t && t < c.t + 0.6).map((c, i) => { const k = (t - c.t) / 0.6; return <div key={i} style={{ position: "absolute", left: c.x - 50 * k - 6, top: c.y - 50 * k - 6, width: 100 * k + 12, height: 100 * k + 12, borderRadius: 999, border: `3.5px solid ${C.ind}`, opacity: 1 - k, background: `rgba(67,56,202,${0.22 * (1 - k)})` }} />; })}
          {cursor.length > 0 && <svg width="34" height="40" viewBox="0 0 24 28" style={{ position: "absolute", left: px - 2, top: py - 2, filter: "drop-shadow(0 4px 6px rgba(15,23,42,0.4))", transform: `scale(${cursor.some((c) => c.click && t >= c.t && t < c.t + 0.15) ? 0.8 : 1})`, transformOrigin: "3px 2px" }}><path d="M3 2l0 19 5-4.6 3.4 7.8 3-1.4-3.4-7.6 7-.2z" fill="#0F172A" stroke="#fff" strokeWidth="1.6" strokeLinejoin="round" /></svg>}
        </div>
      </div>
      {veil > 0 && <AbsoluteFill style={{ background: `rgba(247,248,250,${veil})` }} />}
    </AbsoluteFill>
  );
};
const Pop: React.FC<{ at: number; x?: number; y: number; size?: number; cap?: string; tone?: "ind" | "amber"; children: React.ReactNode; rot?: number }> = ({ at, x = 960, y, size = 64, cap, tone = "ind", children, rot = 0 }) => {
  const t = useT(), f = useCurrentFrame(), { fps } = useVideoConfig();
  const sp = spring({ frame: Math.max(0, f - Math.round(at * FPS)), fps, config: { damping: 11, stiffness: 190, mass: 0.6 } });
  if (t < at) return null;
  const col = tone === "ind" ? C.ind : C.amber;
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: `translate(-50%,0) scale(${0.4 + 0.6 * sp}) rotate(${(1 - sp) * rot}deg)`, opacity: Math.min(1, sp * 2), textAlign: "center" }}>
      <div style={{ display: "inline-block", background: tone === "ind" ? "#fff" : C.amberSoft, border: `4px solid ${col}`, color: col, borderRadius: 999, padding: "10px 40px", fontFamily: grot, fontWeight: 700, fontSize: size, whiteSpace: "nowrap", boxShadow: "0 18px 60px rgba(67,56,202,0.35)" }}>{children}</div>
      {cap && <div style={{ marginTop: 10, display: "inline-block", fontFamily: inter, fontWeight: 600, fontSize: Math.round(size * 0.46), color: C.ink, background: "rgba(255,255,255,0.92)", borderRadius: 12, padding: "4px 16px" }}>{cap}</div>}
    </div>
  );
};
const LBT5 = { src: "shots/leaderboard-tall.png", h: 1331 }, C9T5 = { src: "shots/case9-tall.png", h: 1562 }, C11T5 = { src: "shots/case11-tall.png", h: 1408 }, C12T5 = { src: "shots/case12-tall.png", h: 1694 }, C6T5 = { src: "shots/case6-tall.png", h: 980 };
const rowL = (y: number, h = 65) => ({ x: 281, y, w: 1118, h });
const FShot5: React.FC<{ i: number }> = ({ i }) => {
  const shot = v5[i], t = useT(), f = useCurrentFrame(), { fps } = useVideoConfig();
  const lead = shot.start - bnd5(i), n = shot.n;
  const an = shot.anch as unknown as Record<string, number>;
  const A = (w: string) => lead + (an[w] ?? 0);
  const F = (x: number) => lead + shot.dur * x;
  const wide = (y = 450, z = 1.15): Tg => [0, 720, y, z, 9, 14];
  let body: React.ReactNode = null, bgOnly = false;
  switch (n) {
    case 1: body = <><Real5 imgs={[LBT5]} tg={[[0, 840, 700, 1.0, 9, 14], [A("Six") + 0.5, 840, 640, 1.55, 3, 4], [A("Fifteen") + 0.4, 840, 560, 1.45, 3, -4], [A("seven") - 0.2, 780, 412, 2.0, 3, 4], [F(0.97), 840, 520, 1.3, 3, -3]]} rings={[{ t: A("Six") + 0.5, to: A("Fifteen") - 0.2, x: 281, y: 457, w: 1118, h: 490 }, { t: A("seven") + 0.1, ...rowL(367, 90) }]} />
      <Pop at={A("Six")} x={270} y={70} size={54} rot={-6}>6 real testers</Pop><Pop at={A("Fifteen")} x={930} y={70} size={54} cap="cases #9–#13" rot={4}>15/15 votes revealed</Pop><Pop at={A("seven")} x={1530} y={70} size={54} cap="matched the ruling" rot={-4}>AI judge 7/7</Pop></>; break;
    case 2: bgOnly = true; body = <><Headline from={0.15} top={100} size={104}>Who checks the AI?</Headline><Cards w={500} h={320} top={400} gap={80} items={[{ icon: "💰", title: "Staked", body: "Tokens behind every vote", from: A("staked") }, { icon: "🎲", title: "Random", body: "Jurors drawn by chance", from: A("humans") - 0.2 }, { icon: "🧑‍⚖️", title: "Humans + AI judge", body: "One leaderboard", from: A("humans") }]} steps={[{ t: A("staked"), p: 0 }, { t: A("humans") - 0.2, p: 1 }, { t: A("humans"), p: 2 }]} /></>; break;
    case 3: body = <Real5 imgs={[{ src: "shots/review-pending.png", h: 900 }]} tg={[wide(), [A("post") + 0.6, 840, 355, 1.7], [A("queue.") - 0.2, 1100, 345, 2.3]]} rings={[{ t: A("post") + 0.5, to: A("queue.") - 0.2, x: 280, y: 297, w: 1120, h: 110 }, { t: A("queue.") - 0.1, x: 1286, y: 326, w: 95, h: 35 }]} cursor={[{ t: A("queue.") + 0.2, x: 1333, y: 343, click: true }]} />; break;
    case 4: body = <Real5 imgs={[{ src: "shots/review-approved.png", h: 900 }]} tg={[wide(), [A("moderator") + 0.3, 560, 215, 2.2], [A("become") - 0.3, 1100, 355, 2.1]]} rings={[{ t: A("moderator") + 0.3, to: A("become") - 0.4, x: 436, y: 183, w: 99, h: 41 }, { t: A("become") - 0.3, x: 1172, y: 326, w: 104, h: 34 }]} cursor={[{ t: A("moderator") + 0.5, x: 485, y: 204, click: true }, { t: A("become") + 0.1, x: 1224, y: 343, click: true }]} />; break;
    case 5: body = <Real5 imgs={[{ src: "shots/review-approved.png", h: 900 }, C9T5]} swap={[A("each") - 0.4]} tg={[wide(), [A("reward") + 0.2, 600, 367, 2.6], [A("each") - 0.2, 840, 990, 1.9], [F(0.96), 480, 990, 2.3]]} rings={[{ t: A("reward") + 0.1, x: 405, y: 358, w: 125, h: 20 }, { t: A("each") - 0.2, img: 1, x: 280, y: 948, w: 415, h: 92 }]} />; break;
    case 6: body = <Real5 imgs={[C9T5]} tg={[wide(), [A("prompt,") - 0.1, 840, 300, 1.7], [A("answers,") - 0.1, 840, 470, 1.8], [A("rubric.") - 0.1, 840, 730, 1.8]]} rings={[{ t: A("prompt,") - 0.1, to: A("answers,") - 0.1, x: 280, y: 233, w: 1120, h: 148 }, { t: A("answers,") - 0.1, to: A("rubric.") - 0.1, x: 280, y: 410, w: 1120, h: 121 }, { t: A("rubric.") - 0.1, x: 280, y: 680, w: 1120, h: 90 }]} cursor={[{ t: A("prompt,"), x: 900, y: 295 }, { t: A("answers,"), x: 700, y: 480 }, { t: A("rubric."), x: 800, y: 735 }]} />; break;
    case 7: body = <Real5 imgs={[C9T5]} tg={[wide(), [A("draws") - 0.1, 560, 186, 2.0], [A("seals") - 0.1, 700, 186, 2.0], [A("reveals") - 0.1, 990, 186, 2.0], [F(0.9), 1260, 186, 2.0]]} rings={[{ t: A("draws") - 0.1, to: A("seals") - 0.1, x: 280, y: 167, w: 273, h: 38 }, { t: A("seals") - 0.1, to: A("reveals") - 0.1, x: 562, y: 167, w: 273, h: 38 }, { t: A("reveals") - 0.1, to: F(0.9), x: 844, y: 167, w: 273, h: 38 }, { t: F(0.9), x: 1126, y: 167, w: 274, h: 38 }]} cursor={[{ t: A("draws"), x: 420, y: 190 }, { t: A("seals"), x: 700, y: 190 }, { t: A("reveals"), x: 980, y: 190 }, { t: F(0.92), x: 1260, y: 190 }]} />; break;
    case 8: body = <Real5 imgs={[C9T5]} tg={[wide(900), [A("three") - 0.4, 700, 1360, 2.3], [A("seat") - 0.3, 480, 990, 2.2], [A("vote") - 0.3, 700, 1360, 2.0]]} rings={[{ t: A("three") - 0.4, to: A("seat") - 0.3, x: 280, y: 1318, w: 1120, h: 86 }, { t: A("seat") - 0.3, to: A("vote") - 0.3, x: 280, y: 948, w: 415, h: 92 }, { t: A("vote") - 0.3, x: 280, y: 1318, w: 1120, h: 86 }]} cursor={[{ t: A("three"), x: 585, y: 1380 }, { t: A("seat"), x: 488, y: 990 }, { t: A("vote"), x: 600, y: 1380 }]} />; break;
    case 9: body = <Real5 imgs={[C9T5]} tg={[wide(1100), [A("reasoning") - 0.2, 840, 1190, 1.9], [A("changes") - 0.3, 1000, 1222, 2.4]]} rings={[{ t: A("reasoning") - 0.2, to: A("changes") - 0.3, x: 280, y: 1134, w: 1120, h: 116 }, { t: A("changes") - 0.3, x: 300, y: 1206, w: 760, h: 30 }]} cursor={[{ t: A("reasoning"), x: 800, y: 1170 }, { t: A("changes"), x: 900, y: 1222 }]} />; break;
    case 10: body = <Real5 imgs={[LBT5]} tg={[wide(), [A("Gemini.") - 0.2, 700, 412, 1.9], [A("stakes") + 0.1, 1250, 412, 2.2], [A("leaderboard.") - 0.3, 840, 600, 1.25]]} rings={[{ t: A("Gemini.") - 0.2, to: A("leaderboard.") - 0.3, ...rowL(367, 90) }, { t: A("stakes") + 0.1, to: A("leaderboard.") - 0.3, x: 1252, y: 398, w: 106, h: 28 }]} cursor={[{ t: A("Gemini."), x: 560, y: 412, click: true }]} />; break;
    case 11: body = <><Real5 imgs={[LBT5]} tg={[[0, 900, 412, 1.5, 6, 10], [A("seven") - 0.1, 920, 412, 2.4], [A("four") - 0.1, 1000, 412, 2.2]]} rings={[{ t: A("seven") - 0.1, x: 885, y: 398, w: 30, h: 28 }, { t: A("seven") + 0.1, x: 996, y: 398, w: 176, h: 28 }]} />
      <Pop at={A("seven")} y={110} size={68} rot={-4}>7 of 7 matched the ruling</Pop><Pop at={A("four")} y={300} size={68} rot={4} cap="during the outage">4: only vote revealed</Pop></>; break;
    case 12: body = <Real5 imgs={[LBT5]} tg={[wide(), [A("Experts") + 0.3, 840, 500, 1.5], [A("Erling") - 0.1, 520, 500, 2.4], [A("provisional") - 0.1, 500, 515, 2.9]]} rings={[{ t: A("Erling") - 0.1, to: A("provisional") - 0.1, ...rowL(457, 90) }, { t: A("provisional") - 0.1, x: 397, y: 509, w: 232, h: 26 }]} cursor={[{ t: A("Erling"), x: 470, y: 482 }, { t: A("provisional"), x: 520, y: 523 }]} />; break;
    case 13: body = <Real5 imgs={[{ src: "shots/cases.png", h: 900 }, C6T5]} swap={[A("badge") - 0.2]} tg={[wide(), [A("Medical") - 0.1, 840, 375, 2.0], [A("badge") - 0.3, 840, 375, 2.1], [A("badge") + 0.1, 1050, 112, 2.8]]} rings={[{ t: A("Medical") - 0.1, x: 280, y: 373, w: 1120, h: 62 }, { t: A("coding") - 0.1, x: 280, y: 310, w: 1120, h: 62 }, { t: A("badge") + 0.1, img: 1, x: 1050, y: 121, w: 88, h: 24 }]} cursor={[{ t: A("Medical"), x: 700, y: 404 }, { t: A("coding"), x: 700, y: 341 }]} />; break;
    case 14: { const rows: [string, number][] = [["John,", 742], ["Dracarys,", 612], ["Erling,", 457], ["Bronxx,", 677], ["Diana", 937], ["Frank.", 547]]; body = <Real5 imgs={[LBT5]} tg={[wide(600, 1.1), ...rows.map(([w, y]) => [A(w) - 0.1, 840, y + 30, 1.7] as Tg)]} rings={rows.map(([w, y], k) => ({ t: A(w) - 0.1, to: k < 5 ? A(rows[k + 1][0]) - 0.1 : undefined, ...rowL(y, y === 457 ? 90 : 65) }))} cursor={rows.map(([w, y]) => ({ t: A(w), x: 560, y: y + 30 }))} />; break; }
    case 15: body = <><Real5 imgs={[LBT5, C12T5]} swap={[A("Cases") - 0.2]} tg={[[0, 1100, 600, 1.4, 6, 10], [A("Five") + 0.4, 1100, 620, 1.7], [A("Cases") - 0.1, 480, 1320, 2.2], [A("only,") + 0.2, 640, 1320, 2.3]]} rings={[{ t: A("Five") + 0.1, x: 990, y: 380, w: 190, h: 480 }, { t: A("Cases") - 0.1, img: 1, x: 280, y: 1285, w: 415, h: 70 }]} />
      <Pop at={A("Five")} y={110} size={68} rot={-4}>5 drawn · 100% agreement</Pop><Pop at={A("Cases")} y={300} size={68} rot={4}>No AI on #11, #12</Pop></>; break;
    case 16: body = <><Real5 imgs={[C11T5, C12T5, LBT5]} swap={[F(0.3), F(0.62)]} veil={0.4} tg={[[0, 720, 1000, 1.3, 9, 14], [F(0.15), 480, 1060, 1.7, 3, 4], [F(0.3), 480, 1320, 1.7, 3, -4], [F(0.55), 640, 1450, 1.7, 3, 4], [F(0.62), 840, 600, 1.25, 3, -4], [F(0.96), 840, 700, 1.3, 3, 4]]} rings={[{ t: A("fifteen") + 0.1, to: F(0.3), x: 280, y: 999, w: 415, h: 70 }, { t: F(0.3), to: F(0.62), img: 1, x: 280, y: 1285, w: 415, h: 70 }]} />
      <Pop at={A("fifteen")} y={90} size={92} cap="cases #9–#13" rot={-4}>15/15 sealed + revealed</Pop><Pop at={A("missed")} y={330} size={92} cap="8 missed seats, all the builder's two wallets (#2–#5)" rot={4}>25/33 overall</Pop></>; break;
    case 17: body = <><Real5 imgs={[{ src: "shots/outage-0.png", h: 900 }, { src: "shots/outage-2.png", h: 900 }]} swap={[A("safe") - 0.2]} tg={[wide(), [A("warning,") - 0.4, 840, 54, 1.65], [A("safe") - 0.4, 840, 54, 1.6], [A("safe") + 0.1, 720, 450, 1.2], [F(0.97), 840, 420, 1.3]]} rings={[{ t: A("warning,") - 0.4, to: A("safe") - 0.2, x: 280, y: 31, w: 1120, h: 45 }, { t: A("safe") + 0.3, img: 1, ...rowL(367, 90) }]} cursor={[{ t: A("warning,"), x: 800, y: 54 }]} />
      <Pop at={0.4} y={850} size={40} tone="amber">network blocked on purpose for this shot</Pop><Pop at={A("safe") + 0.2} y={850} size={40}>then unblocked: the page recovers</Pop></>; break;
    case 18: body = <><Real5 imgs={[{ src: "shots/outage-0.png", h: 900 }]} veil={0.5} tg={[[0, 840, 120, 1.25, 8, 12], [F(0.5), 840, 60, 1.6, 3, -4], [F(0.97), 840, 120, 1.5, 3, 3]]} />
      <Pop at={A("Testers")} y={300} size={86} rot={-3}>Testers asked for clear warnings</Pop><Pop at={A("locked")} x={620} y={500} size={64} rot={4}>locked wallet</Pop><Pop at={A("network")} x={1280} y={500} size={64} rot={-4}>network down</Pop></>; break;
    case 19: body = <Real5 imgs={[C9T5]} tg={[wide(1300), [A("rules") - 0.1, 700, 1500, 2.4], [A("check") - 0.1, 1020, 1500, 2.2]]} rings={[{ t: A("rules") - 0.1, to: A("check") - 0.1, x: 280, y: 1494, w: 525, h: 26 }, { t: A("check") - 0.1, x: 877, y: 1494, w: 292, h: 26 }]} cursor={[{ t: A("rules"), x: 500, y: 1506 }, { t: A("check"), x: 1020, y: 1506 }]} />; break;
    case 20: bgOnly = true; { const sp = spring({ frame: f, fps, config: { damping: 14, stiffness: 90 } }); body = <AbsoluteFill style={{ alignItems: "center", paddingTop: 140, perspective: 1600 }}><div style={{ transform: `rotateY(${(1 - sp) * -80 + Math.sin(t * 1.2) * 8}deg) scale(${0.6 + sp * 0.4})`, filter: "drop-shadow(0 30px 40px rgba(67,56,202,0.35))" }}><LogoMark size={210} /></div><div style={{ fontFamily: grot, fontWeight: 700, fontSize: 92, marginTop: 36, opacity: fade(t, A("reusable") - 0.1, 0.25) }}>A reusable jury package for any Gno app</div><div style={{ marginTop: 34, background: C.card, border: `3px solid ${C.ind}`, borderRadius: 24, padding: "16px 44px", fontFamily: grot, fontWeight: 700, fontSize: 64, color: C.ind, opacity: fade(t, A("Try") - 0.05, 0.25), boxShadow: "0 0 70px rgba(67,56,202,0.3)" }}>rubric-jury.vercel.app</div><div style={{ fontFamily: mono, fontSize: 36, color: C.mute, marginTop: 24, opacity: fade(t, A("GitHub."), 0.25) }}>GitHub · Onyx testnet</div></AbsoluteFill>; } break;
  }
  // whip transition: slide in over W5 s from the right (the previous shot slides out to the left)
  const endL = (i + 1 < v5.length ? bnd5(i + 1) : TOTAL5) - bnd5(i);
  const inP = i === 0 ? 1 : interpolate(t, [0, W5], [0, 1], { extrapolateRight: "clamp", easing: Easing.bezier(0.7, 0, 0.2, 1) });
  const outP = i + 1 < v5.length ? interpolate(t, [endL, endL + W5], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: Easing.bezier(0.7, 0, 0.2, 1) }) : 0;
  const mv = (1 - inP) * 1920 - outP * 1920, blur = Math.sin(Math.PI * (1 - inP)) * 10 + Math.sin(Math.PI * outP) * 10;
  return (
    <AbsoluteFill style={{ fontFamily: inter, background: C.bg, color: C.ink, transform: `translateX(${mv}px)`, filter: blur > 0.3 ? `blur(${blur}px)` : undefined }}>
      {bgOnly && <Bg />}
      {body}
      <RSubs shot={shot as unknown as Shot} lead={lead} />
    </AbsoluteFill>
  );
};
const FinalV2: React.FC = () => (
  <AbsoluteFill style={{ background: C.bg }}>
    {v5.map((s, i) => { const from = Math.round(bnd5(i) * FPS), end = Math.round(((i + 1 < v5.length ? bnd5(i + 1) + W5 : TOTAL5)) * FPS); return <Sequence key={i} from={from} durationInFrames={end - from}><FShot5 i={i} /></Sequence>; })}
  </AbsoluteFill>
);

const ALL = [S01, S02, S03, S04, S05, S06, S07, S08, S09, S10, S11, S12, S13, S14];
registerRoot(() => (
  <>
    <Composition id="final2" component={FinalV2} width={1920} height={1080} fps={FPS} durationInFrames={Math.ceil(TOTAL5 * FPS)} />
    <Composition id="final" component={Final} width={1920} height={1080} fps={FPS} durationInFrames={Math.ceil(FINAL_TOTAL * FPS)} />
    <Composition id="rough" component={Rough} width={1920} height={1080} fps={FPS} durationInFrames={Math.ceil(ROUGH_TOTAL * FPS)} />
    <Composition id="thumb2" component={Thumb2} width={1920} height={1080} fps={30} durationInFrames={1} />
    <Composition id="thumb" component={Thumb} width={1920} height={1080} fps={30} durationInFrames={1} />
    {ALL.map((Cmp, i) => <Composition key={i} id={`s${String(i + 1).padStart(2, "0")}`} component={Cmp} width={1920} height={1080} fps={FPS} durationInFrames={Math.ceil(D(i + 1) * FPS)} />)}
  </>
));
