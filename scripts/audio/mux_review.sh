#!/usr/bin/env bash
# Mux the chosen SFX (+ optional cast line) onto a VFX clip for review.
# Usage: mux_review.sh <hero> <skill> <clip.mp4> <t_ant> <t_climax> <t_impact> [voice_event t_voice]
# Times are seconds on the clip timeline = when each ogg starts playing. Put t_impact
# so the impact transient lands on the hit frame (impact ogg is leading-silence trimmed).
# Variant "a" by default; set VAR=b to use variant b. Voice sits ~3 dB under the SFX peak.
set -e
H=$1; S=$2; CLIP=$3; TA=$4; TC=$5; TI=$6; VE=$7; TV=$8
R=art/$H/audio; V=${VAR:-a}; OUT=$R/review/$S-sound.mp4; mkdir -p $R/review
ms(){ python -c "print(int(round($1*1000)))"; }
IN=(-i "$CLIP" -i "$R/sfx/$S-anticipation-$V.ogg" -i "$R/sfx/$S-climax-$V.ogg" -i "$R/sfx/$S-impact-$V.ogg")
F="[1:a]volume=-3dB,adelay=$(ms $TA)|$(ms $TA)[a1];[2:a]volume=-3dB,adelay=$(ms $TC)|$(ms $TC)[a2];[3:a]volume=-3dB,adelay=$(ms $TI)|$(ms $TI)[a3]"
M="[a1][a2][a3]"; N=3
if [ -n "$VE" ]; then
  IN+=(-i "$R/voice/$VE-${VOICE_TAKE:-a}.ogg")
  F="$F;[4:a]volume=-5dB,adelay=$(ms $TV)|$(ms $TV)[a4]"; M="$M[a4]"; N=4
fi
ffmpeg -v error -y "${IN[@]}" -filter_complex "$F;${M}amix=inputs=$N:normalize=0:duration=longest,alimiter=limit=0.89:level=disabled[a]" \
  -map 0:v -map "[a]" -c:v copy -c:a aac -b:a 192k "$OUT"
echo "$OUT"
