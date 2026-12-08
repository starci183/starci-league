"""python make_all_renders.py -> all-renders.jpg (every render of the kit + the velvette_coin renders, labelled).
Goblet renders: blender --background --python scripts/art/prop_render.py -- scenes/<name>.json <name>.png"""
from PIL import Image, ImageDraw
import numpy as np
fs = ["goblet-upright","goblet-toast","goblet-tip-right","goblet-tip-left","goblet-clink","card-front","card-tilt"]
P="../../../../props/velvette_coin/"
items = [(f+".png", f+".png") for f in fs] + [(n,P+n.split()[1]+".png") for n in ["coin front-0","coin tilt-35","coin tilt-70","coin edge-90"]]
S=300; cols=4; rows=(len(items)+cols-1)//cols
sh = Image.new("RGB",(cols*(S+10)+10, rows*(S+34)+10),(60,60,64)); d = ImageDraw.Draw(sh)
for i,(n,p) in enumerate(items):
    im = Image.open(p).convert("RGBA"); a=np.asarray(im)[...,3]>10; ys,xs=np.where(a)
    im = im.crop((xs.min()-6,ys.min()-6,xs.max()+7,ys.max()+7)); sc=min(S/im.width,S/im.height); im=im.resize((max(1,int(im.width*sc)),max(1,int(im.height*sc))))
    x=10+(i%cols)*(S+10); y=10+(i//cols)*(S+34); d.text((x,y),n,fill=(255,255,255)); sh.paste(im,(x+(S-im.width)//2,y+22+(S-im.height)//2),im)
sh.save("all-renders.jpg",quality=90)
