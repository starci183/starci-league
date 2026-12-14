# Draw Phase VFX (pass 2, 2026-12-10, owner "hiệu ứng rút bài hơi phèn, nghiên cứu vfx đi làm cho chuẩn")

Research (card-reveal UX write-ups: N3TWORK "Choreographed Emotion" pack-opening steps, the "realistic card flip" lift-arc
note on dev.to, Balatro feel analyses "feedback layers stack"): a draw reads as premium when it is a CHOREOGRAPHY, not a slide.
1. Anticipation: the top card peels up and tilts before it leaves the pile.
2. Arc, not a straight line: quadratic path that lifts, with ease-in-out, rotation settling with overshoot.
3. Speed is shown: painted comet streak along the velocity + 3 fading afterimages.
4. Showcase: board dims, card grows to ~200 px at the centre with a breathing halo in the card's silhouette.
5. Suspense where there is chance: the skill card (50/50) pulses faster and trembles before it flips.
6. Real 3D flip (perspective rotateY) with a scale bump at 90 deg and a light sweep across the face.
7. Payoff burst at face-up: painted flare + shockwave ring + sparkles flying out; bigger for the skill card.
8. Stagger: deck card first, skill card later, so the eye follows one thing at a time.
9. Hand makes room before arrival; cards arc down into their slots and squash-settle; small ring on landing.
Total about 3.8 s; in the game the showcase hold can be skipped by tapping.

Pieces (painted by Codex, `paint.sh`, cut by `cut.py`, screen blend): halo-gold, halo-violet, flare, streak, ring, sparkle.
Code (`../match.js` state `demo`, `?t=` seconds) only moves, scales, rotates and fades them. Video: `../demo.sh`.
