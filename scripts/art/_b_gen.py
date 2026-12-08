import json, math, sys, os
V='art/spells/v2'
def nz(v):
    l=math.sqrt(sum(a*a for a in v)) or 1; return [a/l for a in v]
def cross(a,b): return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
def dot(a,b): return sum(x*y for x,y in zip(a,b))
class Fig:
    def __init__(s,name,x,y,z,yaw,lean=0,head=(0,0),enemy=False):
        s.n=name; s.root=[x,y,z]; s.yaw=yaw; t=math.radians(yaw)
        s.f=[math.sin(t),0,math.cos(t)]; s.r=[-math.cos(t),0,math.sin(t)]
        s.lean=lean; s.head=head; s.arms={}; s.legs={}
    def W(s,r,u,f,rel=True):
        o=s.root if rel else [0,0,0]
        return [o[i]+r*s.r[i]+u*(i==1)+f*s.f[i] for i in range(3)]
    def D(s,r,u,f): return nz(s.W(r,u,f,False))
    def hand(s,fd,fist,palm_hint=(0,0,1)):
        fd=nz(fd); p=[palm_hint[i]-dot(palm_hint,fd)*fd[i] for i in range(3)]
        if dot(p,p)<1e-3: p=[0,1,0]; p=[p[i]-dot(p,fd)*fd[i] for i in range(3)]
        c=[80,95,60] if fist else [15,25,8]
        return {"aim":{"fingers":fd,"palm":nz(p)},"fingers":{k:{"curl":c} for k in("index","middle","ring","pinky")},
          "thumb":({"abd":30,"palmar":50,"roll":-60,"curl":[30,40]} if fist else {"abd":40,"palmar":25,"roll":-60,"curl":[10,15]})}
    def arm(s,side,w,pole,fd,fist,palm=(0,0,1)):
        s.arms[side]={"wrist":s.W(*w),"elbow_pole":s.W(*pole),"hand":s.hand(s.D(*fd),fist,palm)}
    def leg(s,side,ank,pole,faz=None):
        a=s.W(ank[0],0,ank[1]); a[1]=ank[2] if len(ank)>2 else 8
        az=faz if faz is not None else (0 if s.f[0]>=0 else 180)
        s.legs[side]={"ankle":a,"knee_pole":s.W(*pole),"foot":[az,70]}
    def out(s):
        up=90-s.lean
        return {"name":s.n,"body_type":"male","helmet":True,"root":s.root,
         "pelvis":{"up":[90,0],"yaw":s.yaw},"chest":{"up":[up,s.head[1]*0],"yaw":s.yaw},
         "head":{"up":[up+s.head[0],10],"yaw":s.yaw+s.head[1]},"arms":s.arms,"legs":s.legs}
# taunt, haste, stone-form, root, blind were re-posed from real references in _b_repose.py (owner 2026-12-06):
# this file no longer writes their guides.
REPOSED={'taunt','haste','stone-form','root','blind'}
def scene(id,figs,swords=(),shields=(),spears=(),cam=((40,175,560),(28,112,0))):
    if id in REPOSED: return
    d={"size":1024,"cm_px":3,"samples":32,"lighting_scale":4,
       "camera":{"type":"PERSP","fov":33,"position":list(cam[0]),"look_at":list(cam[1])},
       "bodies":[f.out() for f in figs]}
    if swords:d["swords"]=[{"name":"sw_"+b,"held_by":{"body":b,"side":sd},"dir":dr,"length":L} for b,sd,dr,L in swords]
    if shields:d["round_shields"]=[{"name":"sh_"+b,"held_by":{"body":b,"side":sd},"normal":nm,"radius":r} for b,sd,nm,r in shields]
    if spears:d["spears"]=[{"name":"sp_"+b,"held_by":{"body":b,"side":sd},"dir":dr,"length":L,"grip_at":.42} for b,sd,dr,L in spears]
    p=f"{V}/{id}/guide"; os.makedirs(p,exist_ok=True)
    json.dump(d,open(p+"/pose.json","w"),indent=1)
S={}
# root
a=Fig("a",30,86,0,50,lean=14,head=(0,0))
a.leg("right",(14,-30),(14,50,-10)); a.leg("left",(-10,38),(-10,55,90))
a.arm("right",(30,20,-5),(45,45,-30),(0.3,-0.5,0.8),True)
a.arm("left",(-22,62,48),(-40,50,10),(0,0.2,1),False)
scene("root",[a],swords=[("a","right",a.D(0.2,-0.6,0.7),75)])
# taunt
h=Fig("h",-45,88,110,25,lean=-4)
h.leg("right",(26,-5),(26,55,60),180 if False else None); h.leg("left",(-26,8),(-26,55,70))
h.arm("left",(-18,68,38),(-45,60,0),(0.3,0.1,1),True)
h.arm("right",(22,56,38),(46,50,0),(-0.4,0.1,1),True)
es=[]
sp=[]
for i,(x,z,y) in enumerate([(75,-110,-50),(125,-140,-55),(172,-105,-60)]):
    e=Fig("e%d"%i,x,92,z,y,head=(0,0)); 
    e.leg("right",(14,-5),(14,55,40)); e.leg("left",(-14,15),(-14,55,45))
    e.arm("right",(26,70,35),(40,55,0),(0.2,0.9,0.4),True)
    e.arm("left",(-20,50,10),(-40,45,-10),(0,-0.3,1),True)
    es.append(e); sp.append(("e%d"%i,"right",[-0.55,0.2,0.7],170))
scene("taunt",[h]+es,swords=[("h","right",h.D(-1,0.35,0.35),78)],shields=[("h","left",[0.1,0.1,1],36)],spears=sp)
# blind
b1=Fig("a",-25,88,10,70,lean=-12,head=(-8,0)); b2=Fig("b",88,88,-15,-70,lean=-12*-1,head=(0,0))
b2.lean=12
for f,sg in((b1,1),(b2,1)):
    f.leg("right",(14,-30),(14,50,-30)); f.leg("left",(-14,28),(-14,55,70))
    f.arm("right",(24,90,24),(50,100,-10),(-0.2,0.7,0.5),True,(0,0,1))
    f.arm("left",(-35,75,-20),(-50,70,-35),(0,-0.7,-0.5),True)
scene("blind",[b1,b2],swords=[("a","left",b1.D(-0.5,0.2,-0.8),78),("b","left",b2.D(-0.5,0.2,-0.8),78)])
# stone-form
k=Fig("a",25,56,0,70,lean=8,head=(0,0))
k.leg("right",(14,-24),(14,35,20)); k.leg("left",(-10,48),(-10,60,70))
# knee on ground: custom ankle at y 8 behind
k.arm("left",(-14,72,40),(-40,60,10),(0.3,0.2,1),True)
k.arm("right",(30,45,-5),(45,45,-25),(0.2,-0.4,0.8),True)
scene("stone-form",[k],swords=[("a","right",k.D(0.2,-0.5,0.5),75)],shields=[("a","left",k.D(0.05,0.05,1),40)])
# frenzy
fz=Fig("a",30,82,0,15,lean=0,head=(0,0))
fz.leg("right",(38,-5),(40,50,45),0); fz.leg("left",(-38,5),(-40,50,45),180)
fz.arm("right",(20,94,10),(48,95,-40),(0.1,1,0.1),True)
fz.arm("left",(-32,28,12),(-48,40,-30),(0,-1,0.2),True)
scene("frenzy",[fz],swords=[("a","right",[0.15,1,0.1],78)])
# haste
hs=Fig("a",58,70,0,85,lean=22,head=(0,0))
hs.leg("right",(14,-62),(14,50,-30),0); hs.leg("left",(-12,52),(-12,55,95),0)
hs.arm("right",(26,62,52),(40,70,10),(0.1,-0.2,1),True)
hs.arm("left",(-24,64,-40),(-45,70,-10),(0,0.2,-1),False)
scene("haste",[hs],swords=[("a","right",hs.D(0.3,-0.2,1),78)])
# switcheroo
sa=Fig("a",-15,108,0,35,lean=-10); sb=Fig("b",95,112,-10,-40,lean=10)
for f in(sa,sb):
    f.leg("right",(12,-18,40),(12,85,25)); f.leg("left",(-12,12,30),(-12,70,50))
    f.arm("right",(30,88,12),(40,80,-20),(0.8,0.5,0.2),False)
    f.arm("left",(-30,86,15),(-45,70,-10),(-0.8,0.3,0.4),False)
scene("switcheroo",[sa,sb])
# net-trap
n=Fig("a",30,84,0,25,lean=12,head=(0,0))
n.leg("right",(14,-30),(14,50,-20),0); n.leg("left",(-10,30),(-10,55,80),0)
n.arm("right",(28,68,22),(42,60,-10),(0.2,0.9,0.4),True)
n.arm("left",(-34,88,32),(-45,70,0),(-0.3,0.8,0.5),False)
scene("net-trap",[n],swords=[("a","right",n.D(0.15,0.9,0.3),75)])
