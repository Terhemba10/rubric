// captures real pages of the live site (read only, no wallet) at 1440x900, light mode -> public/shots/*.png
import { chromium } from "playwright-core"; import fs from "node:fs";
const EXE = "C:/Users/alumo/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe";
const BASE = "https://rubric-jury.vercel.app";
const PAGES = JSON.parse(process.argv[2] || "[]");
fs.mkdirSync("public/shots", { recursive: true });
const b = await chromium.launch({ executablePath: fs.existsSync(EXE) ? EXE : undefined, headless: true });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", deviceScaleFactor: 1 });
for (const [name, path, wait, click] of PAGES) {
  const p = await ctx.newPage();
  await p.goto(BASE + path, { waitUntil: "networkidle", timeout: 60000 }).catch(() => {});
  await p.waitForFunction(() => !document.body.innerText.includes("Reading from Onyx"), null, { timeout: 40000 }).catch(() => {});
  if (click) { await p.getByRole('button', { name: click, exact: true }).first().click().catch(() => {}); await p.waitForTimeout(3500); }
  await p.waitForTimeout(wait || 2500);
  await p.screenshot({ path: `public/shots/${name}.png`, fullPage: name.endsWith("-tall") });
  console.log(name, (await p.title()), (await p.evaluate(() => document.body.innerText.length)));
  await p.close();
}
await b.close();
