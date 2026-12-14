import {moonPaint} from './moon-paint.js'
// Draw only the travelling object. The board owns each resting card and socket.
const clamp=t=>Math.max(0,Math.min(1,t))
const ease=v=>{const t=clamp(v);return t*t*(3-2*t)}
const hand=(i,n)=>960+(i-(n-1)/2)*(n>5?862/(n-1):172)
const mix=(x,y,t)=>x+(y-x)*t
export function gearMotion(t,m,rows,pos,unit,old){
 const {c,im,glow,card,vfx,art,number,dark}=t
 const {d,kind,elapsed:ms}=m
 const basic=d.component||d.art==='long-sword'
 const span=(a,b)=>ease((ms-a)/(b-a))
 const cue=(id,x,y,w,a,r=0,aspect=1)=>{
  if(a<=0||w<1)return
  c.save();c.translate(x,y);c.rotate(r);c.globalAlpha=clamp(a)
  c.globalCompositeOperation='lighter'
  c.drawImage(im['gear-lights'],id*512,0,512,512,-w/2,-w*aspect/2,w,w*aspect)
  c.restore()
 }
 function burst(x,y,p,r=215){
   if(p<=0||p>=1)return
   const f=1-(1-p)**3
   for(let i=1;i<=21;i++){
    const a=i*2.4,dx=r*(.25+(i*17%23)/33)*Math.cos(a),dy=r*.7*Math.sin(a)
    glow(x+f*dx,y+f*dy+57*p*p,3+i%7,'#ffdb82',1-p)
   }
 }
 if(kind==='craft'){
  if(ms>=1600)return
  const rise=span(0,360),fuse=span(315,725),arrive=span(1090,1600)
  const x=960,y=473
  dark(.64*span(0,225)*(1-span(968,1430)))
  const light=span(190,595)*(1-span(880,1380))
  art('smith-shine',x,y+107,680,339,light)
  glow(x,y,370,'#ff9831',light*.49)
  if(ms<754)m.materials.forEach((id,i)=>{
   const k=2*i-1,sx=hand(m.indices[i],m.count)
   const X=mix(sx,x+k*266,rise)-k*fuse*266,Y=mix(925,y,rise)-Math.sin(fuse*Math.PI)*82
   cue(2,X+k*65,Y+21,315,light*.8,k>0?2.56:-.34)
   card({name:rows[id].name,art:id,skin:'item'},X,Y,mix(155,201,rise)-fuse*75,k*.175*rise*(1-fuse),1-span(654,744))
  })
  const flash=span(536,696)*(1-span(729,1090))
  cue(0,x,y,345+flash*443,flash*1.3,ms/461)
  vfx('summon',x,y,468,(ms-545)/636)
  burst(x,y,(ms-695)/635,346)
  if(ms>708){
   const end=hand(m.count-2,m.count-1),X=mix(x,end,arrive),Y=mix(y,925,arrive)-Math.sin(arrive*Math.PI)*40
   const w=246*span(702,856)+14*Math.sin(Math.PI*span(849,1020))-91*arrive
   if(w>2)card(d,X,Y,w,.085*Math.sin(arrive*Math.PI),1,true)
   cue(1,x,y+38,650,span(730,857)*(1-span(880,1110))*.74,0,.65)
  }
  return
 }
 if(ms>=1950)return
 const remove=kind==='remove',u=unit(m.hero),point=pos(u)
 const [cx,cy,,gap]=t.L?.hand||[960,925,155,172]
 const x=m.origin?.x??cx+(m.index-(m.count-1)/2)*(m.count>5?862/(m.count-1):gap)
 const y=m.origin?.y??cy,zTime=remove?1884-ms:ms
 const lift=span(0,372)*(1-span(1530,1950))
 const rise=ease((zTime-54)/493),turn=ease((zTime-532)/354),slide=ease((zTime-833)/377)
 const locked=remove?ms<694:ms>=1190
 const shock=remove?0:Math.sin(Math.PI*span(1175,1358))
 const hx=mix(point.x,1087-115*slide,lift),hy=mix(point.y,510,lift)+shock*9
 const depth=1+lift*1.12-.06*shock,tilt=-.048*lift*Math.sin(Math.PI*slide)
 const lab=!t.L||t.L.hero===158,f=lab?1:t.L.hero/189
 const offset=(lab?77:82)*f,row=i=>lab?-19+50*i:(-28+48*i)*f
 const anchor={x:hx-offset*depth,y:hy+row(m.slot)*depth}
 const X=mix(x,660,rise)+slide*322,Y=mix(y,524,rise)-47*Math.sin(Math.PI*rise)-14*slide
 const yaw=-.08*rise-.76*Math.sin(Math.PI*turn)+.08*slide
 const pitch=.29*Math.sin(Math.PI*rise)-.08*Math.sin(Math.PI*slide)
 // A raised, opaque hero is the depth mask. Change draw order only while the silhouettes are apart.
 dark((basic?.53:.73)*lift)
 glow(hx,hy,410*lift+1,'#8278ff',(basic?.09:.29)*lift)
 if(!basic)art('smith-shine',hx,hy+233,625,287,.73*lift)
 const drawHero=()=>{
  c.save();c.translate(hx,hy);c.rotate(tilt);c.scale(depth,depth);c.translate(-point.x,-point.y)
  c.shadowColor='#020310';c.shadowBlur=45;c.shadowOffsetY=15
  t.unit(u);c.shadowColor='transparent'
  const socket=(i,id,alpha=1)=>{
   const sy=point.y+row(i),sx=point.x-offset
   if(t.moon)t.moon.panel('socket',sx,sy,44,44)
   else art('smith-cell',sx,sy,46,46)
   art(id,sx,sy,40,40,alpha)
  }
  for(const [i,id] of (u.items||[]).entries())socket(i,id)
  if(!locked&&slide>.06){
   socket(m.slot,d.art,slide**3)
  }
  c.restore()
 }
 function drawGear(){
  if(locked||zTime<54&&!m.origin)return
  // Pinhole projection of a rigid card with x/y tilt. Paint the texture once, then map narrow strips.
  const z=rise*407-turn*447+slide*41,focal=970,perspective=focal/(focal-z)
  const w=(m.origin?mix(82,155,rise):155)*perspective,roll=-.15*rise*(1-slide)-.10*Math.sin(Math.PI*rise)
  const W=w*Math.cos(yaw),H=w*1.528*Math.cos(pitch)
  const tex=getFace(t,d)
  c.save();c.translate(X,Y);c.rotate(roll)
  const strips=32
  for(let i=0;i<strips;i++){
   const u0=i/strips-.5,u1=(i+1)/strips-.5
   const scale=v=>focal/(focal+w*v*Math.sin(yaw))
   const dx=W*u0*scale(u0),right=W*u1*scale(u1),h=H*scale((u0+u1)/2)
   c.drawImage(tex,i*tex.width/strips,0,tex.width/strips,tex.height,dx,-h/2+Math.sin(pitch)*u0*18,right-dx+.55,h)
  }
  c.restore()
 }
 if(zTime<696){drawHero();drawGear()}else{drawGear();drawHero()}
 const hit=remove?690:1190
 const power=span(hit-145,hit)*(1-span(hit+5,hit+326))
 const sx=anchor.x,sy=anchor.y
 glow(sx,sy,basic?78:130,remove?'#6be8ff':'#ffcd60',(basic?.25:.48)*power)
 if(!basic){
  if(remove)cue(2,sx-30,sy,279,power*.87,-.28)
  else cue(1,sx,sy-39,286,power*.76,0,.69)
  burst(sx,sy,(ms-hit)/428,131)
  if(remove)vfx('link',x,y,221,(ms-1604)/366)
 }
 const oldHero=old?.units.find(a=>a.uid===u.uid),hp=u.base.maxHp-(oldHero?.base.maxHp??u.base.maxHp)
 const age=ms-hit
 if(hp&&age>=0&&age<757){
  c.save();c.globalAlpha=1-ease((age-415)/341)
  t.font((hp>0?'+':'')+hp+' HP tối đa',hx,hy-148*depth-age*.032,34,'Body',hp>0?'#8fffd4':'#c4eaff',280,5)
  c.restore()
 }
}
const cache=new WeakMap()
function getFace(t,d){
 let set=cache.get(t.im)
 if(!set){set=new Map();cache.set(t.im,set)}
 if(!set.has(d.art)){
   const tex=t.make(320,489),ctx=tex.getContext('2d')
   const a=t.im[d.art]
   if(t.moon){
    ctx.translate(160,244.5);ctx.scale(320/180,489/264)
    moonPaint(ctx,t.im).face(d.art,180,264,48)
    ctx.fillStyle='#fcedd7';ctx.textAlign='center';ctx.font='600 21px Ink';ctx.fillText(d.name,0,112,156)
    set.set(d.art,tex);return tex
   }
   ctx.drawImage(a,-13,70,346,346);ctx.globalCompositeOperation='destination-in'
   ctx.drawImage(t.im['item-win'],0,0,320,489);ctx.globalCompositeOperation='source-over'
   ctx.drawImage(t.im.item,0,0,320,489)
   ctx.fillStyle='#fff6d2';ctx.textAlign='center';ctx.font='30px Title';ctx.fillText(d.name,160,454,230)
   set.set(d.art,tex)
 }
 return set.get(d.art)
}
