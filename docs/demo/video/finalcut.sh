#!/bin/bash
# final cut: bundle + render the 'final' composition (muted) and the thumbnail
EXE="C:/Users/alumo/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe"
mkdir -p out
npx remotion bundle src/index.tsx build --log=error || exit 1
npx remotion render build final out/final.mp4 --codec=h264 --crf=20 --pixel-format=yuv420p --muted --concurrency=4 --browser-executable="$EXE" --log=error --overwrite
echo FINALDONE
