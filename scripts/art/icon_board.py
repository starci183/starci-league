import sys,os
from PIL import Image
import sys
R=sys.argv[1] if len(sys.argv)>1 else "D:/Repositories/starci-league/art/style-test/redraw"
sent=set(open(f'{R}/sent.txt').read().split()) if os.path.exists(f'{R}/sent.txt') else set()
for h in sorted(os.listdir(R)):
    d=f'{R}/{h}'
    if not os.path.isdir(d) or h in sent: continue
    if not all(os.path.exists(f'{d}/{k}.png') for k in 'pqer'): continue
    B=Image.new('RGB',(1024,512),'black')
    for i,k in enumerate('pqer'):
        for j,f in enumerate([f'{d}/ref-{k}.png',f'{d}/{k}.png']):
            if os.path.exists(f): B.paste(Image.open(f).convert('RGB').resize((256,256),Image.LANCZOS),(i*256,j*256))
    B.save(f'{d}/board.jpg',quality=90); print(h)
