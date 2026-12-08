"""Install approved redraw icons (and card) into art/<art_dir>/final (skill-gen step 5).
Old files go to art/<art_dir>/_old-<date>/. Usage: python scripts/art/install_icons.py <hero> [art_dir] [--card]
Reads art/style-test/redraw/<hero>/{p,q,e,r}.png and card-new.png."""
import os, shutil, sys, datetime
from PIL import Image
h = sys.argv[1]; art = sys.argv[2] if len(sys.argv) > 2 and not sys.argv[2].startswith('--') else h
F = f"art/{art}/final"; O = f"art/{art}/_old-{datetime.date.today()}"; W = f"art/style-test/redraw/{h}"
os.makedirs(O, exist_ok=True)
names = [n for n in os.listdir(F) if n.endswith('.png') and not n.endswith('-256.png')]
for k in 'pqer':
    src = f"{W}/{k}.png"
    if not os.path.exists(src): continue
    cand = [n for n in names if n.startswith(k + '-') or (k == 'p' and n.startswith('passive-'))]
    if not cand: print('no target for', k); continue
    for n in cand[:1]:
        for x in (n, n[:-4] + '-256.png'):
            if os.path.exists(f"{F}/{x}") and not os.path.exists(f"{O}/{x}"): shutil.copy2(f"{F}/{x}", f"{O}/{x}")
        im = Image.open(src).convert('RGB'); im.save(f"{F}/{n}")
        im.resize((256, 256), Image.LANCZOS).save(f"{F}/{n[:-4]}-256.png"); print(k, '->', n)
if '--card' in sys.argv and os.path.exists(f"{W}/card-new.png"):
    if not os.path.exists(f"{O}/card.jpg"): shutil.copy2(f"{F}/card.jpg", f"{O}/card.jpg")
    Image.open(f"{W}/card-new.png").convert('RGB').save(f"{F}/card.jpg", quality=92); print('card installed')
