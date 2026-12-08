#!/usr/bin/env bash
# Usage: voices_reel.sh <hero>  -> art/<hero>/audio/review/voices.mp3 (all take-a lines, 0.4 s gaps)
set -e
H=$1; R=art/$H/audio; mkdir -p $R/review
ffmpeg -v error -y -f lavfi -i anullsrc=r=44100:cl=mono -t 0.4 $R/review/_gap.wav
L=$R/review/_list.txt; : > $L
for e in $(python -c "import json;print(' '.join(json.load(open('$R/lines.json'))))"); do
  echo "file '../voice/$e-a.ogg'" >> $L; echo "file '_gap.wav'" >> $L
done
ffmpeg -v error -y -f concat -safe 0 -i $L -ar 44100 -ac 1 -c:a libmp3lame -q:a 2 $R/review/voices.mp3
rm $L $R/review/_gap.wav; echo $R/review/voices.mp3
