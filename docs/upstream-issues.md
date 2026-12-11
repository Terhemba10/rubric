# Upstream issues found while building Rubric (to report later)

## 1. gnomcp: every write fails on Windows with "Access is denied"

- Repo: https://github.com/gnoverse/gno-mcp, tag v0.13.1, built from source with Go 1.27.4 on Windows 11 (amd64).
- Symptom: `gnomcp profile add ...` and the `gno_key_generate` tool both report
  `fsutil: sync dir C:\Users\...\gnomcp: sync ...: Access is denied.`
  The file itself is written, but the tool returns an error, so the agent treats the write as failed.
- Cause: `internal/fsutil/fsutil.go` `syncDir` assumes `os.Open(dir)` fails on Windows
  (its comment says so). With current Go, opening a directory succeeds and `(*os.File).Sync()`
  then fails with `ERROR_ACCESS_DENIED`, which is returned as an error.
- Local patch used for Rubric (one line):

```diff
--- a/internal/fsutil/fsutil.go
+++ b/internal/fsutil/fsutil.go
@@ -7,6 +7,7 @@ import (
 	"fmt"
 	"os"
 	"path/filepath"
+	"runtime"
 )
@@ -80,6 +81,9 @@ func writeTemp(path string, data []byte, perm os.FileMode) (string, error) {
 func syncDir(dir string) error {
+	if runtime.GOOS == "windows" {
+		return nil // local patch: Windows rejects directory fsync
+	}
 	d, err := os.Open(dir)
```

  An alternative upstream fix: ignore `Sync()` errors that are `ERROR_ACCESS_DENIED` or `ERROR_INVALID_HANDLE` on Windows.

## 2. gnomcp: install script and releases have no Windows build

`scripts/install.sh` exits with "unsupported platform" on Git Bash/MSYS (`MINGW64_NT`), and releases only ship linux and darwin archives.

## 3. gno CLI (v1.8.1): imports cannot be resolved on Windows

`gno test` / `gno lint` on Windows build package paths with backslashes
(`bad pkg path "gno.land\\p\\nt\\avl\\v0"`) and then crash with a nil-pointer error.
Workaround in this repo: `scripts/gno.sh` runs the official Linux binary in Docker.
gno releases also ship no Windows binaries.

## 4. Onyx public RPC (rpc.onyx.testnets.gno.land): outages and stale nodes, 10 Dec 2026

Only one public RPC endpoint is documented for `onyx-1`. It was unreliable on 10 Dec 2026:

- First failures around 18:40 UTC (21:40 Riyadh): HTTP 502 on `/status`, and `abci_query` failing with "unable to send request ... context deadline exceeded".
- Answers of `vm.InvalidPkgPathError` for a package that exists, from a node that was behind.
- The load balancer answered from different nodes: `/status` heights alternated between a synced node (about 1,764,943) and one re-syncing roughly 2,000 blocks behind (about 1,762,650 to 1,763,289).
- Earlier the same day it failed three other times (user reports).
- `rpc.latest.testnets.gno.land` did not answer when tried (so no second verified endpoint exists), and from this machine both hosts timed out when checked again later.

Impact: reads returned old state (for example seats shown as not revealed after a reveal had succeeded), and some posts failed.

What Rubric does about it (web only, no realm change): every read and every cloud job goes through a health-checked pool (`web/lib/chain/rpc.ts`). A node is not trusted if it answers 502 or times out, is on another chain, reports `catching_up`, has a latest block older than 2 minutes, or reports a height below the highest seen in the last 5 minutes (3 blocks of tolerance). Failed reads are retried and can move to the next endpoint in `NEXT_PUBLIC_RPC_URLS` or `RPC_URLS` (only add endpoints verified to serve `onyx-1` and stay in sync). Sending a transaction is checked first and never repeated. When nothing healthy answers, the site shows a banner and disables Seal, Reveal and Post, and the cloud job (tick, drawer, judge, shadow) skips the run instead of acting on stale state. The drawer re-checks right before every draw.

Suggested upstream fix: more than one public RPC for each testnet, health checks on the load balancer that drop nodes that are catching up, and a status page.

### Update, 11 Dec 2026

The public RPC `https://rpc.onyx.testnets.gno.land:443` timed out for at least 8 hours (independent checks at 23:17 UTC on 10 Dec and 07:13 UTC on 11 Dec both timed out), while the chain itself, gnoweb (`https://onyx.testnets.gno.land`) and Adena's endpoint stayed alive. So the single documented RPC endpoint was a single point of failure for every dapp.

What Rubric changed (web only, commit `403863c`): the default RPC pool now has two endpoints, tried in order: `https://onyx.rpc.onbloc.xyz` (Adena's own default Onyx RPC, from `chains.json` in onbloc/adena-wallet) and then `https://rpc.onyx.testnets.gno.land:443`. Both go through the same health checks as before, and can be overridden with `NEXT_PUBLIC_RPC_URLS` or `RPC_URLS`. Tests cover fail-over on a timeout and refusing a node on the wrong chain id.

Suggested upstream fix (unchanged): more than one documented public RPC per testnet, load balancer health checks that drop lagging nodes, and a status page.
