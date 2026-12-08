#!/bin/bash
# Paint the owner-picked sketch sheet into the four icons in ONE Codex run (docs/SKILL-ICONS.md 21).
# Usage: scripts/art/paint4.sh <id> <workdir> <sketch.png>     Output: <workdir>/paint/{p,q,e,r}.png (1024) + -256.
set -u
ROOT=$(cd "$(dirname "$0")/../.." && pwd); HERO=$1; WD=$(cd "$2" && pwd); SKETCH=$3
mkdir -p "$WD/paint"; cp -f "$WD/$SKETCH" "$WD"/*-frame.png "$WD/paint/" 2>/dev/null
cd "$WD/paint"
BASE=$(cd "$ROOT" && python scripts/art/style_brief.py "$HERO")
REFS=$(echo "$BASE" | head -1 | sed "s#--image=#--image=$ROOT/#g")
TEXT=$(echo "$BASE" | tail -n +3)
[ -n "$TEXT" ] || { echo "style_brief.py gave no brief for $HERO: stop (no Codex run)"; exit 1; }
BG=$(cd "$ROOT" && python -c "import json;print(json.load(open('art/$HERO/style.json',encoding='utf-8'))['palette']['background'])")
[ -n "$BG" ] || { echo "no background colour for $HERO: stop (no Codex run)"; exit 1; }
NOTES=$(cat "$WD/paint-notes.txt" 2>/dev/null)  # owner fixes over the sketch, one per line
FRAMES=""; for f in *-frame.png; do [ -e "$f" ] && FRAMES="$FRAMES --image=$f"; done
codex exec -m gpt-6.1-sol -c model_reasoning_effort="medium" --skip-git-repo-check --sandbox workspace-write \
  $REFS --image=$SKETCH $FRAMES -C . "PAINT ALL FOUR skill icons in this ONE run as one consistent set with the built-in \$imagegen, one take each.
$SKETCH is the owner-approved sketch: keep each square's composition, camera, sizes and positions exactly; turn the pencil into finished GOUACHE colour. The attached sealed Lirien and Aurelle sheets are the bar: light on a very dark flat background, one luminous focus, near-white cores, clean but alive brushwork, readable at 64 px.
$TEXT
$NOTES
Square 1024x1024 each, ONE flat background exactly $BG, nothing else in the background. Save p.png q.png e.png r.png here. Reply with the paths only." < /dev/null > run.log 2>&1
python -c "
from PIL import Image
for s in 'pqer':
  try: Image.open(s+'.png').convert('RGB').resize((256,256),Image.LANCZOS).save(s+'-256.png')
  except Exception as e: print('missing',s,e)"
ls -la p.png q.png e.png r.png
