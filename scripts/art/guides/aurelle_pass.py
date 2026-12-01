"""Writes the prompt for one refinement pass of an Aurelle icon (owner workflow, docs/ART.md 0a) and queues it in jobs.txt:
pass n = the previous pass (or the sketch with Claude's exact pattern) + the pattern, refining ONE step:
1 forms, 2 materials, 3 light, 4 finish (3 takes + pick). Claude checks each pass (aurelle_check.py against
<slot>-pattern-lines.png and by eye) before queueing the next. Usage: python scripts/art/guides/aurelle_pass.py <slot> <n> ["note"]"""
import os
import sys

os.chdir("D:/Repositories/starci-league")
slot, n = sys.argv[1], int(sys.argv[2])
note = sys.argv[3] if len(sys.argv) > 3 else ""
H = "art/style-test/heroes/aurelle"
I = f"{H}/icons-v2"
OLD = {"p": "p-lumen-study", "q": "q-light-bind", "e": "e-lucent-orb", "r": "r-sunbeam"}[slot]
WHAT = {
    "p": "Lumen Study: the open spellbook with a bright four-point star of light rising from its pages (the original icon)",
    "q": "Light Bind: one golden ribbon of light sweeping up in an S and coiling tightly around a reaching hand (the original icon)",
    "e": "Lucent Orb: one dazzling orb of light bursting, a crown of straight light rays around it (the original icon)",
    "r": "Sunbeam: one huge column of sunlight blasting diagonally from the upper-left across the square (the original icon)",
}[slot]
PATTERN = {
    "p": "the star's four arms on exact spokes and the motes on one straight line",
    "q": "the coil turns of the ribbon: a helix of equal pitch and constant radius around one straight red axis",
    "e": "the exact circle of the orb, its core circle and the rays on exact equal spokes",
    "r": "the beam's straight red axis and its two straight edges",
}[slot]
STEP = {
    1: ("FORMS", "refine the FORMS only: clean, confident volumes of every part (still pencil/graphite on light paper, no colour), the bold composition unchanged; give the pattern parts their volume exactly on the orange contours"),
    2: ("MATERIALS", "add MATERIALS only: block in local colour and material by physics (gold metal sharp highlights, dark iron, paper, cloth; light = warm white-gold) as flat-ish gouache colour masses; no glow or bloom yet; the background becomes ONE FLAT SOLID #2A1E14"),
    3: ("LIGHT", "add the LIGHT only: emissive light (near-white hot core, warm gold toward the edges, soft bloom) and the light it casts on what it touches; key light from the upper-left; the background stays ONE FLAT SOLID #2A1E14 (only the subject's own glow over it)"),
    4: ("FINISH", "FINISH: hand-painted digital gouache finish (confident soft brush strokes, clean colour masses, crisp edges where needed), remove every construction line, keep the flat #2A1E14 background, striking at 64 px"),
}[n]
prev = f"{I}/{slot}-pattern.png" if n == 1 else f"{I}/{slot}-pass{n - 1}.png"
outs = f"{I}/{slot}-pass{n}.png" if n < 4 else f"{I}/{slot}-1.png, {slot}-2.png, {slot}-3.png (then copy the best to {I}/{slot}.png and write {I}/{slot}-pick.txt: winner + one line per take)"
p = f"""You refine ONE pass of a skill icon (read docs/ART.md 0a, 3 and 6). Hero: Aurelle, the Light Scholar (white and gold sunlight). Icon: {WHAT}.
Attached in order: {os.path.basename(prev)} (the previous pass: keep its composition, every position, size and angle), {slot}-pattern-lines.png (Claude's EXACT pattern: {PATTERN}; orange = contours, red = straight axes; these shapes must stay exactly where they are, same size and angle), art/aurelle/final/{OLD}.png (her ORIGINAL icon: KEEP ITS COMPOSITION AND SUBJECT SIZE EXACTLY; its effects are too busy: see GENTLE), art/style-test/icon-style-ref.png (paint look only).
PASS {n} = {STEP[0]}: {STEP[1]}. Change nothing else.
GENTLE EFFECTS (owner, docs/ART.md 0): keep the subject big, but effects stay gentle: at most 2-3 thin soft wisps or trails, a few glints, no confetti sparkles, no frame-filling swirls, little bloom, the flat background visible around the subject. Remove extra swirl lines and diamond glints beyond that. Nothing cut off by the square (margin). No text, no border.
{note}
With your built-in image generation tool (no API key, no scripts) make {'3 takes' if n == 4 else 'this pass'}, 1024x1024: {outs}. Before replying, compare with the pattern: every pattern contour within a few px; redraw if not. Reply with the path only."""
open(f"{H}/prompts/{slot}-pass{n}.txt", "w", encoding="utf-8").write(p)
imgs = f"{prev} {I}/{slot}-pattern-lines.png art/aurelle/final/{OLD}.png art/style-test/icon-style-ref.png"
with open(f"{H}/jobs.txt", "a", encoding="utf-8") as f:
    f.write(f"{I}/{slot}-pass{n}.log|{H}/prompts/{slot}-pass{n}.txt|{imgs}\n")
print("queued", slot, "pass", n)
