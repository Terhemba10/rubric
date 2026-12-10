#!/usr/bin/env bash
# Builds the DEMO realm copy for judges from the committed realm source (jury/r/rubric2).
# Only three things differ from the live realm: the package name, the realm's own path,
# and the five timer constants in Config(). The jury logic is identical and the demo
# imports the same package, gno.land/p/nym-rubric001/jury/v2.
# usage: scripts/make-demo-realm.sh <output-dir>
set -euo pipefail
OUT=${1:?output dir}
SRC="$(cd "$(dirname "$0")/.." && pwd)/jury/r/rubric2"
DEMO_PATH="gno.land/r/nym-rubric001/rubricdemo/v1"
rm -rf "$OUT"; mkdir -p "$OUT"
for f in "$SRC"/*.gno; do
  case "$f" in *_test.gno) continue;; esac
  sed -e 's/^package rubric$/package rubricdemo/' \
      -e 's#"/r/nym-rubric001/rubric/v2"#"/r/nym-rubric001/rubricdemo/v1"#' \
      -e "s#chain.PackageAddress(\"gno.land/r/nym-rubric001/rubric/v2\")#chain.PackageAddress(\"$DEMO_PATH\")#" \
      "$f" > "$OUT/$(basename "$f")"
done
printf 'module = "%s"\ngno = "0.9"\n' "$DEMO_PATH" > "$OUT/gnomod.toml"
PY=python; command -v python >/dev/null 2>&1 || PY=python3
"$PY" - "$OUT/rubric.gno" <<'PYEOF'
import sys
p = sys.argv[1]
s = open(p, encoding="utf8").read()
for a, b in [
    ("cfg.CommitBlocks = 1950 // ~2 h", "cfg.CommitBlocks = 120 // DEMO: ~8 min"),
    ("cfg.RevealBlocks = 1950 // ~2 h", "cfg.RevealBlocks = 90 // DEMO: ~6 min"),
    ("cfg.AppealBlocks = 325  // ~20 min", "cfg.AppealBlocks = 20 // DEMO: ~1 min"),
    ("cfg.DrawBlocks = 1950   // ~2 h for an appeal round to be drawn: the second hour is open to anyone", "cfg.DrawBlocks = 120 // DEMO: ~8 min"),
    ("cfg.ActivationBlocks = 165 // ~10 min", "cfg.ActivationBlocks = 20 // DEMO: ~1 min"),
]:
    assert a in s, a
    s = s.replace(a, b)
open(p, "w", encoding="utf8").write(s)
PYEOF
echo "demo realm written to $OUT ($DEMO_PATH)"
