#!/bin/bash
# usage: clip.sh <query> <seconds> <out-name> ; 24 fps frames of match.html?<query>&t=…  -> out/<name>.mp4
cd "$(dirname "$0")"; Q=$1; DUR=$2; NAME=$3; D=out/f-$NAME; mkdir -p $D; rm -f $D/*.png; P=$(cygpath -m $PWD); N=$(python -c "print(int($DUR*24))")
for i in $(seq 0 $N); do t=$(python -c "print(round($i/24,4))")
 "/c/Program Files/Google/Chrome/Application/chrome.exe" --headless=new --hide-scrollbars --allow-file-access-from-files --virtual-time-budget=1500 --window-size=1920,1080 --screenshot="$P/$D/f$(printf %03d $i).png" "file:///$P/match.html?$Q&t=$t" >/dev/null 2>&1; done
ffmpeg -y -loglevel error -framerate 24 -i $D/f%03d.png -vf "scale=1280:-2:flags=lanczos" -c:v libx264 -crf 20 -pix_fmt yuv420p out/$NAME.mp4; echo "$NAME done"
