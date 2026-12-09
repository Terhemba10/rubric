#!/bin/bash
# bundle, render every scene, then mix (voice + music + captions) into out/rubric-demo.mp4
EXE="C:/Users/alumo/AppData/Local/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-win64/chrome-headless-shell.exe"
mkdir -p out; rm -f out/s??.mp4
npx remotion bundle src/index.tsx build --log=error || exit 1
N=$(node -e 'console.log(require("./src/words.json").length)')
for k in $(seq 1 $N); do i=$(printf %02d $k); npx remotion render build s$i out/s$i.mp4 --codec=h264 --crf=18 --pixel-format=yuv420p --muted --browser-executable="$EXE" --log=error --overwrite 2>&1 | tail -2; echo s$i $(ffprobe -v error -show_entries format=duration -of csv=p=0 out/s$i.mp4); done
npx remotion still build thumb out/thumb.png --browser-executable="$EXE" --log=error --overwrite
npx remotion still build thumb ../rubric-thumbnail.png --scale=0.6667 --browser-executable="$EXE" --log=error --overwrite
node mix.mjs && echo ALLDONE
