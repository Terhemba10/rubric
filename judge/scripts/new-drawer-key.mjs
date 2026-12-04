// Creates the cloud drawer's key without writing it anywhere.
//
// The seed phrase goes to the clipboard only. It is never printed, never
// written to a file and never passed as a command argument. Only two public
// values are shown: the drawer's address and the fingerprint (anchor) of its
// draw hash chain.
//
// Run it yourself, when your Vercel project is open and ready:
//   npm run new-drawer-key              (inside judge/)
//   npm run new-drawer-key -- --dry-run (makes a throwaway key, touches nothing)
import { spawnSync } from "node:child_process";
import { createInterface } from "node:readline/promises";
import { Bip39, Random } from "@cosmjs/crypto";
import { GnoWallet } from "@gnolang/gno-js-client";
import { CHAIN_LENGTH, drawChain, nextSecret, sha256hex } from "./draw-chain.mjs";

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
const chain = drawChain(mnemonic);
const anchor = chain[0];

// Check the chain links the way the realm will.
const first = nextSecret(chain, anchor);
if (first === null || sha256hex(first) !== anchor) throw new Error("hash chain is broken");

if (dryRun) {
  console.log("Dry run: generated a throwaway key and discarded it.");
  console.log("Address:    ", address, "| words:", mnemonic.split(" ").length);
  console.log("Fingerprint:", anchor, "| draws:", CHAIN_LENGTH);
  process.exit(0);
}

clipboard(mnemonic);
console.log("\nDrawer address    (public, safe to share):", address);
console.log("Chain fingerprint (public, safe to share):", anchor);
console.log(`The chain covers ${CHAIN_LENGTH} draws.`);
console.log("\nThe 24-word seed phrase is on your clipboard. Now, in Vercel:");
console.log("  Project -> Settings -> Environment Variables -> Add");
console.log("  Key: DRAWER_MNEMONIC   Value: paste   Environment: Production");
console.log("  Turn on 'Sensitive', then Save.");
console.log("\nDo not paste it anywhere else.");
const rl = createInterface({ input: process.stdin, output: process.stdout });
await rl.question("\nPress Enter after Vercel has saved it, to clear the clipboard... ");
rl.close();
clipboard(" ");
console.log("Clipboard cleared. If Windows clipboard history is on, press Win+V and choose Clear all.");
console.log("\nSend back only the address and the fingerprint.");
