#!/usr/bin/env bash
# Run the official Linux gno CLI in Docker. The native Windows build cannot
# resolve imports (it builds package paths with backslashes).
#
# Usage (from anywhere inside the repo):
#   scripts/gno.sh test -v ./jury/p/jury
#   scripts/gno.sh mod download -remote-overrides gno.land=https://rpc.onyx.testnets.gno.land:443
#
# Environment:
#   GNO_SRC  gno source checkout at the chain's release tag (used as GNOROOT)
#   GNO_BIN  directory holding gno_linux_amd64 from the same release
set -euo pipefail
REPO_POSIX="$(cd "$(dirname "$0")/.." && pwd)"
REPO="$(cygpath -m "$REPO_POSIX" 2>/dev/null || echo "$REPO_POSIX")"
REL="${PWD#"$REPO_POSIX"}"          # current dir relative to repo root
GNO_SRC="${GNO_SRC:-C:/Users/alumo/src/gno}"
GNO_BIN="${GNO_BIN:-C:/Users/alumo/src/gno-linux}"
CA="$(cygpath -m /usr/ssl/certs/ca-bundle.crt 2>/dev/null || echo /etc/ssl/certs/ca-certificates.crt)"

MSYS_NO_PATHCONV=1 exec docker run --rm \
  -v "$REPO:/work" \
  -v "$GNO_SRC:/gnoroot:ro" \
  -v "$GNO_BIN:/gnobin:ro" \
  -v "$CA:/etc/ssl/certs/ca-certificates.crt:ro" \
  -v rubric-gnocache:/root/.config/gno \
  -e GNOROOT=/gnoroot \
  -w "/work$REL" \
  debian:bookworm-slim /gnobin/gno_linux_amd64 "$@"
