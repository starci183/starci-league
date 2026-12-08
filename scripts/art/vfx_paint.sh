#!/bin/bash
# Paint a hero's VFX images from <imgfx>/sheet-spec.tsv (.claude/concepts/vfx/look.md "One spritesheet PER SKILL").
# Columns: name  skill  kind(piece|particle|strip)  frames  w(card widths)  refs(comma list, in imgfx)  description  [key]
# key: solid (default, painted on magenta: objects) or light (painted on black, used ADDITIVE: glows, slashes, smoke, blooms)
# Skips rows whose assets/cut-<name>.png exists. Two Codex jobs at a time. Cuts each to RGBA with vfx_cut.py.
# Usage: bash scripts/art/vfx_paint.sh <imgfx dir> "<hero line for the prompt>"
cd "$1" || exit 1
export HERO="$2"
mkdir -p assets
one() {
  IFS=$'\t' read -r n skill kind frames w refs desc key <<< "$1"
  if [ "$key" = light ]; then
    bgtxt="FLAT PURE BLACK background (#000000, nothing else); the art is pure glowing light used with additive blending: saturated, bright, its dark parts simply fade to black"; mode=light; gap=black
  else
    bgtxt="FLAT PURE MAGENTA background (#FF00FF, nothing else, no magenta inside the art)"; mode=solid; gap=magenta
  fi
  [ -f "assets/cut-$n.png" ] && { echo "skip $n"; return; }
  imgs=""; for r in ${refs//,/ }; do imgs="$imgs --image=$r"; done
  case $kind in
    strip) what="$frames STAGES of ONE morphing VFX effect, side by side in ONE horizontal row, left to right in time order, evenly spaced, every stage fully separated from the next by a clear gap of empty $gap (stages never touch or overlap), same effect, same colours, same painterly style, each stage drawn whole: $desc"; size=1536x1024;;
    particle) what="$frames SMALL separate VFX particles side by side in ONE horizontal row, evenly spaced, clear empty $gap gaps between them, each drawn whole: $desc"; size=1536x1024;;
    *) what="ONE VFX sprite piece, whole and complete, centred with a small margin, nothing cut off at the canvas edge: $desc"
       size=$(python -c "print('1536x1024' if float('$w')>=1.5 else '1024x1024')");;
  esac
  codex exec -m gpt-6.1-sol -c model_reasoning_effort="medium" --skip-git-repo-check --sandbox workspace-write $imgs -C . \
    "With the built-in \$imagegen paint, canvas $size: $what. $HERO The first attached image is the approved board mockup of this skill: copy the look of its effect exactly (same objects, colours, shapes, soft painterly glow); the other attached images are the skill icon and references. Paint in the locked skill-icon concept (.claude/concepts/art/icon.md): stylized painterly, hand-painted fantasy (League of Legends / Hearthstone family), sfumato (colours and light melt softly into each other), soft planar rendering from a few large soft planes, luminous glow from within, soft lost-and-found edges, no outlines; forbidden: impasto, grainy or gritty texture, sharp chiselled facets. The objects look exactly like the ones in the skill icon (same shape, same colours). Clean separate shapes with air between them. $bgtxt. No text, no board, no cards, no frame, no character unless the description asks for one. Save as assets/$n.png. Reply with the path only." \
    < /dev/null > "assets/run-$n.log" 2>&1
  [ -f "assets/$n.png" ] && python D:/Repositories/starci-league/scripts/art/vfx_cut.py "assets/$n.png" "assets/cut-$n.png" $mode 2048 > /dev/null && echo "OK $n" || echo "FAIL $n"
}
export -f one
grep -v '^#' sheet-spec.tsv | grep -v '^name' | grep . | xargs -d '\n' -P 2 -I{} bash -c 'one "$@"' _ {}
echo DONE
