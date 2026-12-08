#!/bin/bash
# LAYER SEPARATION from an approved board mockup (.claude/concepts/vfx/look.md "Compositing craft").
# Codex edits the mockup: keeps ONE element at the same canvas/position, everything else flat magenta, hidden parts repainted.
# The layer then restacks 1:1 on the board. Usage: bash vfx_layer_sep.sh <mockup.png> <out dir> <name> "<keep text>"
# One Codex job per call (owner cap: 2 jobs at once across all workers).
mock=$(realpath "$1"); out=$(realpath -m "$2"); n=$3; keep=$4
mkdir -p "$out"; cd "$out"
cp "$mock" _src.png
codex exec -m gpt-6.1-sol -c model_reasoning_effort="high" --skip-git-repo-check --sandbox workspace-write --image=_src.png -C . \
"With the built-in \$imagegen EDIT the attached image (an approved game-board VFX mockup). This is LAYER SEPARATION for a VFX sprite: output the SAME canvas size, SAME framing, SAME scale and SAME position of everything, so the layer lies exactly on top of the original pixel for pixel. KEEP ONLY: $keep. Remove EVERYTHING else (the board, cards, frames, names, HP bars, river, UI, and all other parts of the effect) and replace it with flat pure magenta (#FF00FF). Where the kept element was hidden behind cards, UI or other effect parts, REPAINT the hidden part so it is WHOLE, in exactly the same painterly style, colours and light. Do not move, resize, redraw or restyle the kept element. No magenta inside the art. Save as $n.png. Reply with the path only." < /dev/null > run-$n.log 2>&1
[ -f $n.png ] && python "$(dirname "$0")/vfx_layer_place.py" "$n.png" "$mock" && echo "OK $n" || echo "FAIL $n"
