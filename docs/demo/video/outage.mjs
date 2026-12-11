// records the site's real outage banner: both RPC hosts blocked in the recording browser only, then unblocked
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: "C:/Users/alumo/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe" });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", deviceScaleFactor: 2 });
const p = await ctx.newPage();
let block = true;
await ctx.route(/onyx\.rpc\.onbloc\.xyz|rpc\.onyx\.testnets\.gno\.land/, (r) => (block ? r.abort() : r.continue()));
await p.goto("https://rubric-jury.vercel.app/leaderboard", { waitUntil: "domcontentloaded" });
for (const [i, t] of [[0, 9000], [1, 9000]]) { await p.waitForTimeout(t); await p.screenshot({ path: `public/shots/outage-${i}.png` }); console.log(i, (await p.innerText("main")).slice(0, 300).replace(/\n/g, " | ")); }
block = false;
await p.goto("https://rubric-jury.vercel.app/leaderboard", { waitUntil: "networkidle" });
await p.waitForFunction(() => !document.body.innerText.includes("Reading from Onyx"), null, { timeout: 40000 }).catch(() => {});
await p.waitForTimeout(2500); await p.screenshot({ path: "public/shots/outage-2.png" });
await b.close();
