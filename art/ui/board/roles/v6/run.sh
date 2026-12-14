#!/bin/bash
# Role icons v6 SIMPLE (owner 2026-12-10 "các biểu tượng đấu sĩ, đỡ đòn,... vẽ lại đơn giản"). One fresh Codex run per direction.
# Usage: run.sh <a|b|c>. Output: sheet-<x>.png (3x2 grid on magenta: tank, fighter, assassin / mage, marksman, support)
R=D:/Repositories/starci-league/art/ui/board/roles/v6; job=$1; d=$R/_work/$job; rm -rf $d; mkdir -p $d; cd $d
cp -f D:/Repositories/starci-league/art/ui/match-v3/hero-card/b-us.png ref-frame.png
GRID="ONE sprite sheet 1536x1024 landscape, a 3x2 grid of SIX role icons, each centred in its own 512x512 cell, about 300 px across, nothing touching: ROW 1: (1) TANK = one plain round-topped heater SHIELD; (2) FIGHTER = two crossed straight SWORDS; (3) ASSASSIN = one slim curved DAGGER pointing down-left. ROW 2: (4) MAGE = ONE glowing ORB with a small four-point star spark above it; (5) MARKSMAN = one BOW with a nocked ARROW; (6) SUPPORT = one simple GOBLET/CHALICE. SIMPLE: each icon is ONE bold silhouette with at most 2-3 inner lines, instantly readable at 28 px, like the clean role symbols of a polished mobile card game; no scenery, no hands, no swirls, no particles, no extra ornaments. All six share exactly the same style, weight and size. NO TEXT, NO LETTERS. BACKGROUND: perfectly flat pure magenta #FF00FF everywhere outside the icons (no shadows or glow spilling)."
case $job in
a) P="STYLE A 'gold emblem': each symbol a solid polished warm GOLD silhouette with soft painterly shading and a crisp darker gold edge, sitting centred on a plain round dark navy disc (#121a33) with a thin gold rim; the disc fills about 85 percent of the cell. Matches the gold frame in ref-frame.png.";;
b) P="STYLE B 'ivory glyph': each symbol a clean flat IVORY-CREAM silhouette (#fff1d0) with a thin dark outline and a very soft warm inner shading, no disc, no frame; bold and graphic.";;
c) P="STYLE C 'jewel colour': each symbol a simple silhouette in ONE rich gem colour with soft painterly shading (tank sapphire blue, fighter ruby red, assassin amethyst violet, mage cyan-teal, marksman emerald green, support warm topaz gold) and a thin gold outline; no disc, no frame.";;
esac
codex exec -m gpt-6.1-sol -c model_reasoning_effort="medium" --skip-git-repo-check --sandbox workspace-write --image=ref-frame.png -C . \
"With the built-in \$imagegen paint $GRID $P Save as out.png. Reply with the path only." < /dev/null > log.txt 2>&1
[ -f out.png ] && cp -f out.png $R/sheet-$job.png && echo OK $job || echo FAIL $job
