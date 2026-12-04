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
