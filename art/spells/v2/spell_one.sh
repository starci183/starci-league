#!/bin/bash
# One fresh spell scene per Codex run, prompt from .claude/concepts/art/spell.md (only <...> parts change).
# Usage: spell_one.sh <id>; jobs.tsv columns: id, "Tên (English)", spell colour, hero ids in the scene (space-separated), guide images, scene sentence.
R=D:/Repositories/starci-league; V=$R/art/spells/v2; id=$1
line=$(awk -F'\t' -v i=$id '$1==i' $V/jobs.tsv)
NAME=$(echo "$line" | cut -f2); C=$(echo "$line" | cut -f3); heroes=$(echo "$line" | cut -f4); guides=$(echo "$line" | cut -f5); SCENE=$(echo "$line" | cut -f6)
# GATE: a gated id (hand, body, pose, weapon, any hero figure) needs a Blender guide attached.
if [ -n "$heroes" ] || awk -F'\t' -v i=$id '$1==i' $V/gate.tsv | grep -q . ; then
  [ -n "$guides" ] || { echo "REFUSED $id: gated scene without a Blender guide"; exit 2; }
fi
d=$V/$id; mkdir -p $d; cd $d
cp -f $R/art/refs/icon-concept/malus-p.png ref-p.png; cp -f $R/art/refs/icon-concept/malus-e.png ref-e.png
imgs="--image=ref-p.png --image=ref-e.png"; HERO=""
for h in $heroes; do cp -f $R/art/$h/final/card.jpg $h-card.jpg; imgs="$imgs --image=$h-card.jpg"; HERO="$HERO The hero $h is drawn exactly as on $h-card.jpg (face, outfit, palette); if female she is genuinely beautiful, gentle, never suggestive."; done
for x in $guides; do imgs="$imgs --image=$R/$x"; done
[ -n "$guides" ] && HERO="$HERO Follow EXACTLY the attached Blender guide images for pose, hands, shape, angle and framing; they give shape only."
P="With the built-in \$imagegen paint ONE square card illustration for the spell card $NAME, 1024x1024, like the art of a Yu-Gi-Oh spell card: a small illustrated SCENE, not an icon. SCENE: $SCENE; nothing else in the picture. COMPOSITION: a clear environment with foreground, midground and background depth; the focal event large in the centre third, readable at card size; one key light source. LOOK (copy the paint handling of ref-p.png and ref-e.png exactly): a soft STYLIZED PAINTERLY fantasy illustration: SFUMATO blending (colours and light melt softly into each other, no hard lines), soft PLANAR RENDERING (forms built from a few large soft planes), CHIAROSCURO (the lit focal event against a darker surrounding), LUMINOUS ATMOSPHERIC GLOW (a $C haze, the scene lit from within by the spell); NO impasto, NO grainy or gritty texture. SOFT, gentle oil painting: large soft colour planes that blend smoothly into each other (soft facets, never coarse), delicate soft brushwork, smooth light gradients, soft lost-and-found edges, a dreamy soft-focus glow; NOT grainy, NOT coarse impasto, NOT sharp chiselled patches, NOT gritty texture, NOT anime cel shading; ribbons of $C light around the focal event; a few $C motes drifting; the edges of the scene fall into soft darker atmosphere.$HERO Not violent: no gore, no wound. No text, no letters, no frame, no border. Save as s.png. Reply with the path only."
codex exec -m gpt-6.1-sol -c model_reasoning_effort="medium" --skip-git-repo-check --sandbox workspace-write $imgs -C . "$P" < /dev/null > run-s.log 2>&1
if [ -f s.png ]; then cp -f s.png $V/$id.png; echo "OK $id"; else echo "FAIL $id"; fi
