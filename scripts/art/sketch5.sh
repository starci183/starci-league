#!/bin/bash
# Five sketch sheets for one hero (docs/SKILL-ICONS.md 27), one Codex run per direction.
# Usage: scripts/art/sketch5.sh <id> <workdir> <n>...     (run at most 4 at a time: each run costs the owner's credit)
# <workdir>/directions.txt holds one line per direction: "<n>: <text>". Every <slot>-frame.png in <workdir> is attached
# and named in the brief. Output: <workdir>/sketch-<n>.png; logs in <workdir>/s<n>/run.log.
set -u
ROOT=$(cd "$(dirname "$0")/../.." && pwd); HERO=$1; WD=$(cd "$2" && pwd); shift 2
cd "$WD"
BASE=$(cd "$ROOT" && python scripts/art/style_brief.py "$HERO")
REFS=$(echo "$BASE" | head -1 | sed "s#--image=#--image=$ROOT/#g")
TEXT=$(echo "$BASE" | tail -n +3)
[ -n "$TEXT" ] || { echo "style_brief.py gave no brief for $HERO: stop (no Codex run)"; exit 1; }
FRAMES=""; FRAMENOTE=""
for f in *-frame.png; do [ -e "$f" ] || continue; FRAMES="$FRAMES --image=$WD/$f"; FRAMENOTE="$FRAMENOTE ${f%%-frame.png}: follow the attached $f exactly (true shapes, positions; scale or move it for the camera but keep it true; grey guide lines and letters are construction only, never drawn as objects)."; done
for n in "$@"; do
  DIR=$(grep "^$n:" directions.txt | cut -d: -f2-)
  mkdir -p s$n
  BRIEF="SKETCH SHEET ONLY (the owner picks one of five sheets before painting). Use the built-in \$imagegen.
$TEXT
$DIR
Frames:$FRAMENOTE
Sketch in pencil on light paper but MARK the light: shade the background dark grey and leave the glowing parts white. ONE sheet 2048x512, four equal SQUARES labelled P, Q, E, R left to right, small gutters. Save as sketch-$n.png in this folder. Reply with the path only."
  ( codex exec -m gpt-6.1-sol -c model_reasoning_effort="medium" --skip-git-repo-check --sandbox workspace-write \
      $REFS $FRAMES -C s$n "$BRIEF" < /dev/null > s$n/run.log 2>&1
    cp -f s$n/sketch-$n.png . 2>/dev/null; echo "done $n: $(ls sketch-$n.png 2>/dev/null)" ) &
done
wait
