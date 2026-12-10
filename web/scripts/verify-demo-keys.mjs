// Checks that each practice bot's seed phrase file derives the published address. Prints only addresses and OK or
// MISMATCH, never a seed phrase. Run it yourself: node scripts/verify-demo-keys.mjs [secrets-dir]
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { GnoWallet } from "@gnolang/gno-js-client";

const dir = process.argv[2] ?? join(homedir(), ".rubric-secrets");
const bots = {
  demoposter: "g1g5n8e5x79wy4s5z50822anz7npwwp3cfe8l9rh",
  demoapprover: "g12j2exnc5d3c4n029qhlftl5dgc2ex6yw9j9s3z",
  demorater1: "g1yxg6z2cl3hz0k8wnv5sss4t0xa0u7scwmjhwk0",
  demorater2: "g1r7szun0u9a2fr4m5jt99m8qzmjqr55scgptqwd",
  demodrawer: "g1s0k468jux8gxdlaul5sdvkndrcwczk404wfprj",
};
let bad = 0;
for (const [name, expected] of Object.entries(bots)) {
  try {
    const seed = readFileSync(join(dir, `${name}.mnemonic.txt`), "utf8").trim();
    const derived = await (await GnoWallet.fromMnemonic(seed)).getAddress();
    if (derived === expected) console.log(`${name}: OK ${expected}`);
    else {
      bad++;
      console.log(`${name}: MISMATCH derived ${derived}, expected ${expected}`);
    }
  } catch {
    bad++;
    console.log(`${name}: could not check (file missing or not a valid seed phrase)`);
  }
}
process.exit(bad ? 1 : 0);
