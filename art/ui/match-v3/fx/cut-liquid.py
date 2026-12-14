# cut fx/liquid-sheet.png (magenta key) -> liquid-front.png, liquid-back.png (seamless horizontally), liquid-bub-0..3.png
import numpy as np; from PIL import Image; from scipy import ndimage
a=np.asarray(Image.open('liquid-sheet.png').convert('RGB')).astype(float); r,g,b=a[...,0],a[...,1],a[...,2]
# magenta-ness: high R and B, low G; soft alpha
m=np.clip(((np.minimum(r,b)-g)-150)/60,0,1)*np.clip((np.minimum(r,b)-215)/30,0,1)
al=1-m
# despill: pull magenta out of edge pixels
rgb=a.copy(); sp=np.clip(np.minimum(r,b)-g-100,0,None)*m[...,None].squeeze()
rows=np.where(al.mean(1)>.5)[0]
bands=[]; s=rows[0]
for i in range(1,len(rows)):
  if rows[i]!=rows[i-1]+1: bands.append((s,rows[i-1])); s=rows[i]
bands.append((s,rows[-1])); bands=[x for x in bands if x[1]-x[0]>40]; print(bands)
def band(y0,y1,name):
  y0=max(0,y0-40)
  # surface: first row per column where alpha>.5 ; keep partial alpha above
  im=np.dstack([rgb[y0:y1+1],al[y0:y1+1]*255]).astype(np.uint8)
  W=im.shape[1]; X=160; o=im[:,X:W-X].astype(float).copy(); L=im[:,:X].astype(float); Rr=im[:,W-X:].astype(float)
  w=np.linspace(0,1,X)[None,:,None]
  o[:,:X]=o[:,:X]*w+Rr*(1-w)   # right tail blended into left head -> seamless
  Image.fromarray(o.astype(np.uint8)).save(name)
band(*bands[0],'liquid-front.png'); band(*bands[1],'liquid-back.png')
y0,y1=bands[2] if len(bands)>2 else (820,1000)
lab,n=ndimage.label(al[y0-20:y1+20]>.3); objs=ndimage.find_objects(lab)
sz=sorted([(o[1].stop-o[1].start,o) for o in objs],key=lambda t:-t[0])[:4]
for i,(_,o) in enumerate(sz):
  ys,xs=o; crop=np.dstack([rgb[y0-20:y1+20][ys,xs],al[y0-20:y1+20][ys,xs]*255]).astype(np.uint8); Image.fromarray(crop).save(f'liquid-bub-{i}.png')
print('ok')
