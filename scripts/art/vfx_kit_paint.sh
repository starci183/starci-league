#!/bin/bash
# Paint a skill's VFX KIT: all its elements WHOLE, on ONE canvas, at ONE scale, in rows with empty space between them
# (.claude/concepts/vfx/look.md "Separate pieces, painted together as a KIT"). Split after with vfx_kit_split.py.
# Usage: bash scripts/art/vfx_kit_paint.sh <imgfx dir> <kit name> <refs comma list> "<hero line>" "<rows text>"
cd "$1" || exit 1
n=$2; imgs=""; for r in ${3//,/ }; do imgs="$imgs --image=$r"; done
[ -f "assets/cut-$n.png" ] && { echo "skip $n"; exit 0; }
codex exec -m gpt-6.1-sol -c model_reasoning_effort="medium" --skip-git-repo-check --sandbox workspace-write $imgs -C . \
"With the built-in \$imagegen paint ONE image, canvas 1536x1024: a VFX SPRITE KIT of the skill effect shown in the first attached image (the approved board mockup), broken into its separate elements. $4 Every element painted WHOLE and COMPLETE, ALL AT THE SAME SCALE as each other and as in the mockup (so they fit back together exactly into the mockup's effect), laid out in clean horizontal rows, every element separated from the others by clear empty magenta space (nothing touches, nothing overlaps, nothing cut off at the canvas edge). $5 Paint in the locked skill-icon concept (.claude/concepts/art/icon.md): stylized painterly hand-painted fantasy (League of Legends / Hearthstone family), sfumato, soft planar rendering, luminous glow from within, soft lost-and-found edges, no outlines; no impasto, no grain. Objects look exactly like the skill icon (second attached image): same shape, same colours. Colours exactly as the mockup. FLAT PURE MAGENTA background (#FF00FF, nothing else, no magenta inside the art). No text, no labels, no board, no cards, no character, no frame. Save as assets/$n.png. Reply with the path only." < /dev/null > "assets/run-$n.log" 2>&1
[ -f "assets/$n.png" ] && python D:/Repositories/starci-league/scripts/art/vfx_cut.py "assets/$n.png" "assets/cut-$n.png" solid 2048 > /dev/null && echo "OK $n" || echo "FAIL $n"
