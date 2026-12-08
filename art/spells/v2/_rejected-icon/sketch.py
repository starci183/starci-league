# Flat idea sketches (shape only) for the spell samples: ref-s.png per id. Run: python sketch.py
import math, os
from PIL import Image, ImageDraw
S=1024
def base(): 
    im=Image.new("RGB",(S,S),(14,14,16)); return im, ImageDraw.Draw(im)
def heal():
    im,d=base()
    # droplet: circle + triangle top
    cx,cy,r=512,600,210
    d.ellipse([cx-r,cy-r,cx+r,cy+r],fill=(120,220,120))
    d.polygon([(cx-r*0.93,cy-r*0.35),(cx,cy-r*2.05),(cx+r*0.93,cy-r*0.35)],fill=(120,220,120))
    d.ellipse([cx-70,cy-40,cx+70,cy+100],fill=(235,255,225))
    for ang,(x,y) in [(-30,(250,820)),(30,(774,820))]:
        leaf=[(x+math.cos(math.radians(t))*150*math.cos(math.radians(ang))-math.sin(math.radians(t))*55*math.sin(math.radians(ang)),
               y+math.cos(math.radians(t))*150*math.sin(math.radians(ang))+math.sin(math.radians(t))*55*math.cos(math.radians(ang))) for t in range(0,360,10)]
        d.polygon(leaf,fill=(60,150,60))
    return im
def counterspell():
    im,d=base()
    w,h=420,588  # 5:7 card
    def card(dx,dy,poly_keep):
        pass
    # whole card outline, centred, then split along a diagonal into two halves pushed apart
    cx,cy=512,512
    pts=[(cx-w/2,cy-h/2),(cx+w/2,cy-h/2),(cx+w/2,cy+h/2),(cx-w/2,cy+h/2)]
    # split line from (cx-w/2, cy+80) to (cx+w/2, cy-80)
    a=(cx-w/2-1,cy+90); b=(cx+w/2+1,cy-90)
    top=[pts[0],pts[1],b,a]; bot=[a,b,pts[2],pts[3]]
    off=40
    t=[(x-off,y-off) for x,y in top]; bo=[(x+off,y+off) for x,y in bot]
    d.polygon(t,fill=(60,90,170),outline=(220,230,255),width=10)
    d.polygon(bo,fill=(60,90,170),outline=(220,230,255),width=10)
    d.line([(a[0]-60,a[1]+15),(b[0]+60,b[1]-15)],fill=(255,240,180),width=8)
    return im
def undying():
    im,d=base()
    cx,cy=512,540
    pts=[]
    for t in range(0,360,3):
        r=math.radians(t); x=16*math.sin(r)**3; y=13*math.cos(r)-5*math.cos(2*r)-2*math.cos(3*r)-math.cos(4*r)
        pts.append((cx+x*20,cy-y*20-40))
    d.polygon(pts,fill=(200,40,50))
    d.line([(cx-10,cy-250),(cx+30,cy-120),(cx-25,cy-20),(cx+20,cy+110)],fill=(255,210,120),width=14)
    for i in range(-3,4):
        x=cx+i*95; y=cy+20+abs(i)*-10
        d.ellipse([x-45,y-28,x+45,y+28],outline=(230,190,80),width=14)
    return im
for k,f in dict(heal=heal,counterspell=counterspell,undying=undying).items():
    os.makedirs(k,exist_ok=True); f().save(f"{k}/ref-s.png")
print("ok")
