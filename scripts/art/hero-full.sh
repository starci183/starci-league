#!/bin/bash
# Full art pass for one hero, per docs/ART.md: pose sketch -> board piece + splash; each skill icon sketch -> paint.
# Everything stage-parallel; run several heroes side by side. Usage: scripts/art/hero-full.sh <hero-id>
# Output: art/style-test/heroes/<hero>/ (local). Needs Codex CLI signed in with ChatGPT and the refs in art/style-test/.
hero=$1
A="$(cd "$(dirname "$0")/../.." && pwd)/art"
S=$A/style-test
D=$S/heroes/$hero; mkdir -p $D/geo $D/icons; cd $D
cp $A/$hero/final/card.jpg ./card.jpg
cx() { codex exec "$@" -m gpt-6.1-sol --skip-git-repo-check --sandbox workspace-write < /dev/null; }
RULES="Read $A/../docs/ART.md first and follow it (one action, sketch is scaffolding and the final is smooth and organic, materials rendered by their physics, gentle effects, light from the upper-left)."
LOOK="hand-painted digital gouache like icon-style-ref.png (confident soft brush strokes, clean colour masses, painted rim light)"

# --- hero: pose sketch, then board piece and splash in parallel
pose() {
  [ -f geo/pose.png ] || cx -c model_reasoning_effort="high" --image=card.jpg --image=$S/popout-sketch.png --image=$S/square-popout-note.png -C "$D" "$RULES Attached: card.jpg = this hero's current art (identity, outfit, colours, signature prop/weapon); popout-sketch.png and square-popout-note.png = the owner's format: the card is a frontal flat SQUARE, the hero's body sits in it, the head and the top of the prop rise above its top edge, the body is cut straight at the square's bottom edge. With your built-in image generation tool (no API key, no script) draw ONE square 1024x1024 CONSTRUCTION SKETCH of this hero in that pop-out pose: light paper, thin lines, gesture line, mannequin blocks, the prop's straight centre line dashed through the hand, horizon and vanishing points, the frontal square drawn flat facing the viewer, light arrow from the upper-left. No colour except one accent for axes. Check the prop axis is straight through the hand; regenerate up to 3 times. Save as ./geo/pose.png and reply with the path only." > geo/pose.log 2>&1
  board & splash & wait
}
board() {
  [ -f board.png ] || cx -c model_reasoning_effort="max" --image=geo/pose.png --image=card.jpg --image=$S/square-popout-note.png --image=$S/icon-style-ref.png -C "$D" "$RULES Attached: geo/pose.png = the construction sketch (keep pose, framing, straight prop axis); card.jpg = identity; square-popout-note.png = format note; icon-style-ref.png = paint look. With your built-in image generation tool (no API key, no script) and a TRANSPARENT background, paint the BOARD PIECE: a frontal flat square card with a thin dark-gold frame and a soft dark fill; the hero's body inside it, head and prop top rising above its top edge, the prop may cross a side edge, body cut straight at the square's bottom edge; outside the square and the figure fully transparent. Square canvas 1024x1024, card square in the lower ~75% centred. Look: $LOOK. The figure is smooth and organic (round head, rounded shoulders, flowing cloth and hair), never blocky. Face keeps the identity, leaning slightly East Asian (soft features, slightly narrower almond eyes). Check pose, prop axis, smoothness and format; regenerate up to 3 times. Save as ./board.png and reply with the path only." > board.log 2>&1
}
splash() {
  [ -f geo/splash.png ] || cx -c model_reasoning_effort="high" --image=card.jpg -C "$D" "$RULES Attached: card.jpg = this hero's current art (identity). With your built-in image generation tool (no API key, no script) draw ONE square 1024x1024 CONSTRUCTION SKETCH for the SPLASH close-up: light paper, thin lines, the head as a sphere with centre and eye lines turned three-quarter, neck and shoulder blocks, the signature prop partly at an edge with its straight centre line dashed, horizon and vanishing points, light arrow from the upper-left; face about half the frame, eyes on the upper third, centred. No colour except one accent for axes. Save as ./geo/splash.png and reply with the path only." > geo/splash.log 2>&1
  [ -f splash.png ] || cx -c model_reasoning_effort="max" --image=geo/splash.png --image=card.jpg --image=$S/icon-style-ref.png -C "$D" "$RULES Attached: geo/splash.png = the splash construction sketch (keep its framing, head angle and prop axis), card.jpg (identity), icon-style-ref.png (paint look). With your built-in image generation tool (no API key, no script) paint the SPLASH ART for the ban/pick screen: SQUARE 1:1 1024x1024, a close-up of the face and shoulders (face about half the frame, eyes on the upper third, centred), the signature prop partly visible at an edge, a soft light painted background in the hero's colours, nothing busy. Look: $LOOK. Smooth organic forms. Face keeps the identity, leaning slightly East Asian. No text. Regenerate up to 3 times if off. Save as ./splash.png and reply with the path only." > splash.log 2>&1
}

# --- icons: sketch then paint, each skill in parallel
icon() {
  src=$1; k=${src%.png}
  cp $A/$hero/final/$src icons/src-$src
  [ -f icons/geo-$k.png ] || cx -c model_reasoning_effort="high" --image=icons/src-$src -C "$D/icons" "$RULES The attached image is the CURRENT in-game skill icon. Redraw EXACTLY the same composition (same subjects, positions, sizes, angles, crop) as a GEOMETRIC CONSTRUCTION SKETCH with your built-in image generation tool (no API key, no script): light paper, thin dark lines, objects as simple solids, horizon and vanishing points, centre lines and flight paths dashed with arrowheads, lit planes white and shadow planes grey, light arrow from the upper-left, figures (if any) as mannequins. Drop glow, smoke and sparkles. Square 1024x1024. Check axes and paths are straight; regenerate up to 3 times. Save as ./geo-$k.png and reply with the path only." > icons/geo-$k.log 2>&1
  [ -f icons/$k.png ] || cx -c model_reasoning_effort="max" --image=icons/geo-$k.png --image=icons/src-$src --image=$S/icon-style-ref.png -C "$D/icons" "$RULES Attached: geo-$k.png = the construction sketch (keep every position, size, angle, axis, path, vanishing point and crop exactly); src-$src = the current icon (subject and colours); icon-style-ref.png = the target look. With your built-in image generation tool (no API key, no script) paint ONE square 1024x1024 skill icon over the sketch's exact layout as $LOOK. Render every material by its physics: light beams/bolts/glows are EMISSIVE light (near-white hot core, coloured edges, soft falloff and bloom, lighting and tinting what they touch); crystal/ice/glass transparent and refractive; metal reflective; figures smooth and organic, never blocky. Effects gentle; background a soft dark wash; nothing added beyond the sketch. No text, no frame. Compare with the sketch and regenerate up to 3 times if it drifts. Save as ./$k.png and reply with the path only." > icons/$k.log 2>&1
}

pose &
for src in $(ls $A/$hero/final | grep -v 256 | grep -E '^(p|q|e|r|passive)-.*\.png$'); do icon $src & done
wait
ls -la $D/*.png $D/icons/*.png 2>&1 | grep -v src-
