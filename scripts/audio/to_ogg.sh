#!/usr/bin/env bash
# Usage: to_ogg.sh <hero>   -> .ogg (libvorbis q5) next to every mp3 under art/<hero>/audio/{voice,sfx}.
# Voice files are trimmed of leading/trailing silence; sfx get only leading-silence trim (tails keep their decay).
set -e
H=${1:?hero}; R=art/$H/audio
TRIM='silenceremove=start_periods=1:start_threshold=-50dB:detection=peak'
for f in $R/voice/*.mp3; do
  ffmpeg -v error -y -i "$f" -af "$TRIM,areverse,$TRIM,areverse" -c:a libvorbis -q:a 5 "${f%.mp3}.ogg"
done
for f in $R/sfx/*.mp3; do
  ffmpeg -v error -y -i "$f" -af "$TRIM" -c:a libvorbis -q:a 5 "${f%.mp3}.ogg"
done
echo done
