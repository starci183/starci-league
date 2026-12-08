#!/usr/bin/env bash
# Cinderclaw review mixes (hit frames read by eye from clips-v3, 10 fps frame extraction).
set -e
C=art/style-test/heroes/cinderclaw/vfx/clips-v3/cinderclaw
S=scripts/audio/mux_review.sh
bash $S cinderclaw basic $C-basic.mp4 4.20 4.60 5.12
bash $S cinderclaw p     $C-p.mp4     1.50 1.80 2.30
bash $S cinderclaw q     $C-q.mp4     6.00 6.45 7.55 cast-q 5.70
bash $S cinderclaw e     $C-e.mp4     7.50 8.90 9.65 cast-e 7.75
bash $S cinderclaw r     $C-r.mp4     5.70 6.30 7.85 cast-r 5.60
bash scripts/audio/voices_reel.sh cinderclaw
