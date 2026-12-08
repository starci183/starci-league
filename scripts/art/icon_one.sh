#!/bin/bash
# One fresh icon per Codex run, exact prompt from .claude/concepts/art/icon.md (see .claude/tools/codex-imagegen.md).
# Usage: icon_one.sh <hero> <slot>; reads $JOBS (default art/style-test/redraw/jobs.tsv): hero slot doc art-dir effect extra-images name colour
R=D:/Repositories/starci-league
h=$1; k=$2
line=$(awk -F'\t' -v h=$h -v k=$k '$1==h && $2==k' ${JOBS:-$R/art/style-test/redraw/jobs.tsv})
src=$(echo "$line" | cut -f3); art=$(echo "$line" | cut -f4); note=$(echo "$line" | cut -f5); extra=$(echo "$line" | cut -f6); NAME=$(echo "$line" | cut -f7); HC=$(echo "$line" | cut -f8)
# GATE (.claude/concepts/art/playbook.md): a slot listed in gate.tsv needs a Blender guide attached.
G=${GATE:-$R/art/style-test/redraw/gate.tsv}
if [ -f "$G" ] && awk -F'	' -v h=$h -v k=$k '$1==h && (" "$2" ") ~ (" "k" ")' "$G" | grep -q . ; then
  case "$extra" in *guide*) ;; *) echo "REFUSED $h $k: gated slot without a Blender guide"; exit 2;; esac
fi
d=${OUT:-$R/art/style-test/redraw}/$h; mkdir -p $d; cd $d
cp -n $R/art/$art/final/card.jpg card.jpg 2>/dev/null
for f in $R/art/$art/final/*.png; do b=$(basename $f); case $b in p-*|passive-*) s=p;; q-*) s=q;; e-*) s=e;; r-*) s=r;; *) continue;; esac; [ -f ref-$s.png ] || cp $f ref-$s.png; done
imgs="--image=ref-$k.png --image=ref-p.png --image=ref-e.png --image=card.jpg"
for x in $extra; do imgs="$imgs --image=$R/$x"; done
C="${HC:-the hero colour from card.jpg}"
LOOK="LOOK (must be identical across the four icons, copy the ORIGINAL icons ref-*.png exactly): a soft STYLIZED PAINTERLY fantasy icon: SFUMATO blending (colours and light melt softly into each other, no hard lines), soft PLANAR RENDERING (forms built from a few large soft planes), CHIAROSCURO (the glowing subject against a dark background), LUMINOUS ATMOSPHERIC GLOW (a $C haze, the whole picture lit from within); NO impasto, NO grainy or gritty texture. SOFT, gentle oil painting: large soft colour planes that blend smoothly into each other (soft facets, never coarse), delicate soft brushwork, smooth light gradients, soft lost-and-found edges, a dreamy soft-focus glow; NOT grainy, NOT coarse impasto, NOT sharp chiselled patches, NOT gritty texture; ribbons of $C light swirling around the subject; a soft $C haze glowing on a DARK near-black background that fades at the corners; unified light, $C rim light on the subject; a few $C motes drifting. Subject large, filling most of the square. Hand-painted MOBA ability icon, readable at 64 px, no frame, no border, no text. ref-$k.png is the original icon of this skill (keep its idea); ref-p.png and ref-e.png show the exact soft paint-handling to copy."
[ -n "$note" ] && eff="$note" || eff="$k: read the slot $k section of $R/docs/heroes/$src.md (the CURRENT kit) and show what this skill visibly does, literally, in one moment; keep the idea of the original icon ref-$k.png where it still fits the kit. Add nothing the effect does not need: no extra figures, ghosts or enemies; nothing else in the picture."
case "$extra" in *guide*) eff="$eff Follow EXACTLY the attached Blender guide images (clay and colour-per-part) for pose, hands, shape, angle and framing; they give shape only, paint everything else.";; esac
codex exec -m gpt-6.1-sol -c model_reasoning_effort="medium" --skip-git-repo-check --sandbox workspace-write $imgs -C . "With the built-in \$imagegen paint ONE skill icon for $NAME (card.jpg), 1024x1024. SKILL EFFECT: $eff $LOOK Save as $k.png. Reply with the path only." < /dev/null > run-$k.log 2>&1
[ -f $k.png ] && echo "OK $h $k" || echo "FAIL $h $k"
