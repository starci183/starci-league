#!/bin/bash
# Render the Draw Phase demo (match.html?s=demo&t=seconds) to out/demo.mp4 at 30 fps, 3.8 s + 0.6 s hold.
cd "$(dirname "$0")"; rm -rf out/demo; mkdir -p out/demo; FPS=30; N=114
for i in $(seq 0 $N); do t=$(python -c "print(round($i/$FPS,4))")
 "/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=2500 --window-size=1920,1080 --screenshot="$(cygpath -m $PWD)/out/demo/f$(printf %03d $i).png" "file:///$(cygpath -m $PWD)/match.html?s=demo&t=$t" 2>/dev/null
done
for i in $(seq $((N+1)) $((N+18))); do cp out/demo/f$(printf %03d $N).png out/demo/f$(printf %03d $i).png; done
ffmpeg -y -loglevel error -framerate $FPS -i out/demo/f%03d.png -vf "scale=1280:-2" -c:v libx264 -pix_fmt yuv420p -crf 20 out/demo.mp4 && echo OK
ffmpeg -y -loglevel error -framerate $FPS -i out/demo/f%03d.png -vf "setpts=2.5*PTS,scale=1280:-2" -c:v libx264 -pix_fmt yuv420p -crf 20 out/demo-slow.mp4 && echo OK-slow
