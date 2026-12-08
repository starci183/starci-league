# aurelle_book
Locked 3D model of Aurelle's P open book (icon `art/aurelle/final/p-lumen-study.png`). Shape only; Codex paints over it.
Build: `blender --background --python build_book.py -- <dir> <elev>` (elev 22 = the angle of `cut-p-book.png`). Files: `aurelle_book.blend`, `turnaround.png` (front, 45 deg, side, top), `match.png` (transparent render at the VFX piece angle: ortho, front view, 22 deg above).
Units: 1 = half the cover width.
- Cover slab 2.0 x 0.88 x 0.10, plus a stepped spine tab on the front edge (0.6 wide, 0.12 proud); gold trim lip 0.085-0.115 high around the edge; inner cover plate 0.125.
- Two page blocks, 0.90 wide each from the gutter, 0.66 deep; top surface dips to a V at the gutter, peaks about half way out (0.15 over the cover), settles toward the outer edge.
- Measured against `cut-p-book.png`: silhouette IoU 0.903, aspect render 3.19 vs paint 3.07. Proof: `art/aurelle/vfx/clips/p-geometry.jpg`.
Known gap: the model's page peak is a little higher than the painted one (the painted pages sit flatter at the back); the painted piece is kept.
