// Creates the AI judge's key without writing it anywhere.
//
// The seed phrase goes to the clipboard only (through the clipboard tool's
// standard input). It is never printed, never written to a file and never
// passed as a command argument. Only the public address is shown.
//
// Run it yourself, when your Vercel project is open and ready:
//   npm run new-key              (inside judge/)
//   npm run new-key -- --dry-run (makes a throwaway key, touches nothing)
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { Bip39, Random } from "@cosmjs/crypto";
import { GnoWallet } from "@gnolang/gno-js-client";

const dryRun = process.argv.includes("--dry-run");

function clipboard(text) {
  const [cmd, args] =
    process.platform === "win32" ? ["clip.exe", []]
    : process.platform === "darwin" ? ["pbcopy", []]
    : ["xclip", ["-selection", "clipboard"]];
  const r = spawnSync(cmd, args, { input: text });
  if (r.status !== 0) throw new Error(`could not use ${cmd}`);
}

const mnemonic = Bip39.encode(Random.getBytes(32)).toString(); // 24 words
const address = await (await GnoWallet.fromMnemonic(mnemonic)).getAddress();

if (dryRun) {
  console.log("Dry run: generated a throwaway key and discarded it.");
  console.log("Address:", address, "| words:", mnemonic.split(" ").length);
  process.exit(0);
}

clipboard(mnemonic);
console.log("\nJudge address (public, safe to share):", address);
console.log("\nThe 24-word seed phrase is on your clipboard. Now, in Vercel:");
console.log("  Project -> Settings -> Environment Variables -> Add");
console.log("  Key: JUDGE_MNEMONIC   Value: paste   Environment: Production");
console.log("  Turn on 'Sensitive', then Save.");
console.log("\nDo not paste it anywhere else.");
const rl = createInterface({ input: process.stdin, output: process.stdout });
await rl.question("\nPress Enter after Vercel has saved it, to clear the clipboard... ");
rl.close();
clipboard(" ");
console.log("Clipboard cleared. If Windows clipboard history is on, press Win+V and choose Clear all.");
