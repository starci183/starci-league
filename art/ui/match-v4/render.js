import layout from './layouts.json'
import {moonPaint} from './moon-paint.js'
import flow from './assets/flow-1-spritesheet.json'
import impacts from './assets/hits-1-spritesheet.json'
import {fieldLayer} from './field.js'
import {gearMotion} from './gear-motion.js'
import {visibleState} from './chain-clock.js'
import {skills} from './skill-book.js'
import {bar,damageTrail,drawVitals} from './vitals.js'
const faceTitle=d=>{
 const [hero,slot]=d.art.split('.')
 return skills[hero]?.['pqer'.indexOf(slot)]?.[0]||d.name
}
export function renderer(c,im,make){
 const moon=im['moon/rim']&&moonPaint(c,im)
 const trail=damageTrail()
 const pi=Math.PI,tau=2*pi
 const key=(x,y,w,h)=>({x:x-w/2,y:y-h/2,w,h})
 let theme,L,s,time,hit,pointer,glass=[0.4,0.4],last=0
 const tap=(id,x,y,w,h)=>hit.push({id,...key(x,y,w,h)})
 const art=(id,x,y,w,h,alpha=1,angle=0)=>{
  if(moon?.draw(id,x,y,w,h,alpha,angle))return
  const a=im[id]||im[theme+'/'+id];if(!a)throw Error(id)
  c.save();c.translate(x,y);c.rotate(angle);c.globalAlpha*=alpha;c.drawImage(a,-w/2,-h/2,w,h)
  if(moon&&(id==='back'||id==='foeBack')&&w>22)moon.panel('card',0,0,w,h,.35)
  c.restore()
 }
 function font(v,x,y,size,type='Title',color='#fff4dc',max=500,outline=3,align='center'){
  if(moon){
   if(type==='Title'){type='Ink';size*=1.1}
   if(type==='Digits'){type='Ink';size*=1.09}
   outline*=.62
  }
  c.save();c.font=(moon&&type==='Ink'?'600 ':'')+size+'px '+type;c.textBaseline='middle';c.textAlign=align;c.lineJoin='round'
  c.strokeStyle='#060b19';c.lineWidth=outline;c.fillStyle=color
  if(outline)c.strokeText(String(v),x,y,max);c.fillText(String(v),x,y,max);c.restore()
 }
 const number=(v,x,y,size,max=125,color='#fff')=>font(v,x,y,size,'Digits',color,max,Math.max(3,size*.12))
 const clip=(r,x=0,y=0)=>{c.beginPath();c.arc(x,y,r,0,tau);c.clip()}
 const glow=(x,y,r,col,str=1)=>{
  c.save();c.globalAlpha*=str;const g=c.createRadialGradient(x,y,0,x,y,r)
  g.addColorStop(0,col);g.addColorStop(1,col+'00');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.restore()
 }
 function dark(a){c.fillStyle='rgba(2,5,16,'+a+')';c.fillRect(0,0,1920,1080)}
 function shadow(color,blur,dy=0){c.shadowColor=color;c.shadowBlur=blur;c.shadowOffsetY=dy}
 function medal(id,x,y,w){art('medal',x,y,w,w);c.save();clip(w*.418,x,y);art(id,x,y,w*.86,w*.86);c.restore()}
 function plate(i){
  const [x,y]=L.profiles[i], side=i?'A':'B',p=s.st.players[side]
  art('nameplate',x+17,y,316,88)
  medal(i&&im.avatar?'avatar':s.lab?p.roster[1]:i?(s.field?p.roster[0]:'sangrath'):'sylvaren',x-110,y,105)
  if(i&&moon)tap('avatar',x-110,y,105,105)
  font(i?'Bạn':'Bot',x-44,y-15,25,'Title','#fff0cb',140,3,'left')
  for(let j=0;j<7;j++)art('heart',x-34+j*25,y+15,23,23,j<7-p.livesLost?1:.25)
  const [mx,my,mw]=L.orbs[i];mana(mx,my,mw,p.mana,i)
 }
 function mana(x,y,w,v,i){
  const aim=Math.max(0,Math.min(1,v/200)),t=time/1000
  glass[i]+= (aim-glass[i])*Math.min(1,(time-last)*.003)
  if(Math.abs(glass[i]-aim)<.001)glass[i]=aim
  const level=glass[i],glassGeo={a:[156,175,143],b:[158,172,132],c:[165,169,141]}[theme]
  if(moon)glassGeo.splice(0,3,144,144,129)
  const orb=im[theme+'/mana'],scale=w/orb.width,r=glassGeo[2]*scale
  art('mana',x,y+(orb.height/2-glassGeo[1])*scale,w,orb.height*scale)
  c.save();c.translate(x,y);c.scale(r/64,r/64);clip(64.5)
  const bg=c.createRadialGradient(-22,-30,2,0,0,74)
  bg.addColorStop(0,'#254c79');bg.addColorStop(.68,'#091832');bg.addColorStop(1,'#030714')
  c.fillStyle=bg;c.fillRect(-65,-65,130,130)
  const lv=64-128*level, tilt=(Math.sin(t*2.3)*7+Math.sin(t*5.1)*1.5)*pi/180,bob=Math.sin(t*3.1)*2
  if(level>0){
   for(const [id,W,dx,dy,rot] of [['back',301,(t*30)%301,-bob-4,-tilt*.7],['front',282,-((t*46)%282),bob,tilt]]){
    c.save();c.translate(0,lv+dy-14*Math.max(0,(level-.9)*10));c.rotate(rot)
    for(let j=-2;j<=1;j++)art('liquid-'+id,dx+(j+.5)*W,81,W+1,190)
    c.restore()
   }
   if(level>.09)for(let j=0;j<6;j++){
    let k=((t+j*.83)%(2.2+j*.37))/(2.2+j*.37),sz=5+j*3%9
    art('liquid-bub-'+j%4,-42+j*37%84+Math.sin(t*4+j)*4,64-k*(128*level-8),sz,sz,Math.min(1,k*4)*(1-Math.max(0,k-.85)/.15))
   }
  }
  const shade=c.createRadialGradient(0,0,47,0,0,65);shade.addColorStop(0,'#01041700');shade.addColorStop(1,'#010417bb')
  c.fillStyle=shade;c.fillRect(-66,-66,132,132);glow(-29,-36,16,'#afdfff',.22)
  number(v,0,-6,44);number('/ 200',0,23,20,92,'#dcf3ff');c.restore()
 }
 function piles(i){
  let [x,y,w]=L.piles[i],p=s.st.players[i?'A':'B']
  const list=['Bộ bài','Mộ']
  list.forEach((label,j)=>{
    const X=x+(j-(list.length-1)/2)*(w+23),h=w*1.52,grave=label==='Mộ'
    if(!grave||p.grave.length){for(let k=3;k>=0;k--)art(!i&&im.foeBack?'foeBack':'back',X-k*1.4,y+k*2,w,h)}
    else if(moon){moon.panel('panel',X,y,w,h,.33)}
    else {art('hero-b-'+(i?'us':'en'),X,y,w,h,.35)}
    const badgeY=moon&&!grave?y+h*.40:y+5
    art('medal',X,badgeY,moon?45:52,moon?45:52);number(grave?p.grave.length:p.deck.length,X,badgeY,moon?22:25)
    font(label,X,y+h/2+23,20,'Title','#fceacb',105)
    tap('pile'+i+j,X,y,w,h+40)
  })
 }
 function hdr(){
  const [x,y,w]=L.turn
  if(theme==='b'){
    art('turn',x,y,w,w);font('Vòng '+s.st.round,x,y-20,25);font(s.st.turn==='A'?'Lượt bạn':'Lượt Bot',x,y+17,25,'Title','#ffdb85')
  }else{
    art('phase',x,y,w,76)
    font('Vòng '+s.st.round+(s.st.turn==='A'?'   ·   Lượt bạn':'   ·   Lượt Bot'),x,y+(moon?-5:1),moon?30:25,'Title',moon?'#f6e7cf':'#ffdfa1',w-62)
  }
  const [bx,by,bw]=L.backs,n=s.st.players.B.hand.length
  for(let j=0;j<n;j++){let h=j-(n-1)/2;art(im.foeBack?'foeBack':'back',bx+h*bw*.7,by-h*h*3,bw,bw*1.53,1,-h*.085)}
  const [mx,my]=L.mini
  for(let j=0;j<2;j++){
    let X=mx-67+j*68;art('medal',X,my,59,59)
    if(j)font('?',X,my+1,26);else{c.fillStyle='#ffedbe';for(const p of [-7,0,7])c.fillRect(X-10,my+p-1,20,2.5)}
    tap(j?'help':'history',X,my,60,60)
  }
 }
 const portraitCache=new Map()
 function portrait(id,skin){
  const cacheKey=id+skin
  if(!portraitCache.has(cacheKey)){
   const mask=im[skin+'-win'],a=make(mask.width*2,mask.height*2),p=a.getContext('2d')
   const sz=a.width*1.08
   p.drawImage(im[id],(a.width-sz)/2,a.height*(skin.startsWith('hero')?.465:.498)-sz/2,sz,sz)
   p.globalCompositeOperation='destination-in';p.drawImage(mask,0,0,a.width,a.height)
   portraitCache.set(cacheKey,a)
  }
  return portraitCache.get(cacheKey)
 }
 function pos(u){return [L.center+(u.lane-2)*L.step,L.rows[u.side==='A'?1:0]]}
 function unit(u,focus=false,floating=false){
   const [ox,oy]=pos(u),mine=u.side==='A',w=L.hero,side=mine?'us':'en',f=w/189
   const {x,y}=s.actor?.(u)??{x:ox,y:oy}
   const opening=s.phase==='draw'||s.arrival!=null,elapsed=s.arrival??s.intro
   const arrival=opening?Math.max(0,Math.min(1,(elapsed-(mine?200:0))/470)):1
   if(arrival===0)return
   c.save();c.translate(x,y);c.scale(f,f)
   if(arrival<1){const scale=.75+.25*(1-(1-arrival)**3);c.scale(scale,scale);c.globalAlpha=arrival}
   if(focus)glow(0,0,186,mine?'#3fffdc':'#ff995d',.9)
   if(moon){
     c.save();c.translate(0,8);if(u.hp<=0)c.globalAlpha*=.26
     moon.face(u.heroId,188,266,62)
     c.restore()
     art('medal',-68,-99,39,39);art(u.role,-68,-99,31,31)
   }else{
     shadow('#020514cc',16,10);c.save();if(u.hp<=0)c.globalAlpha*=.2;c.drawImage(portrait(u.heroId,'hero-b-'+side),-90,-145,180,290);c.restore();shadow('#0000',0)
     art('hero-b-'+side,0,0,180,290);art(u.role,-67,-81,37,37)
   }
   font(s.hero(u),0,moon?96:101,moon?22:19,'Title','#fff4d7',moon?156:123)
   const future=focus&&s.chosen?.forecast?.[u.uid]
   const vitals=bar(u)
   if(moon){c.save();c.translate(0,-18);c.scale(1.29,1.13)}
   drawVitals(c,vitals,mine,trail(u,time,vitals),future)
   if(moon)c.restore()
   number(Math.round(u.hp)+' / '+u.base.maxHp+(vitals.shield?' +'+Math.round(vitals.shield):''),0,moon?125:127,moon?18:16,moon?139:115)
   if(typeof future==='number'){
     const labelY=moon?46:64
     art('tag',0,labelY,149,45);font('Còn '+future,0,labelY,21,'Body','#ffe1b5',120)
   }
   if(u.hp<=0){art('tag',0,0,153,50);font('Hạ gục',0,0,22,'Title','#ffc3aa')}
   if(!s.lab&&!floating)u.items?.forEach((id,i)=>{
     if(!im[id])return
     if(!moon){medal(id,-82,-18+i*46,47);return}
     const y=-28+i*48
     moon.panel('socket',-82,y,44,44)
     art(id,-82,y,40,40)
   })
   if(u.statuses.length)u.statuses.slice(0,3).forEach((v,j)=>{let icon=v.id.includes('burn')?'ignite':v.id.includes('exhaust')?'exhaust':null;if(icon)medal(icon,73,15-j*40,40)})
   if(focus){
    c.lineCap='round';c.lineWidth=4;c.strokeStyle=mine?'#68fff0':'#ffb26f';shadow(c.strokeStyle,10)
    for(let j=0;j<4;j++){let a=j*pi*.5+Math.sin(time/420)*.13;c.beginPath();c.arc(0,-9,93+Math.sin(time/200)*2,a-.32,a+.32);c.stroke()}
    shadow('#0000',0)
   }
   c.restore()
   if(opening)vfx('summon',x,y+42,346,(elapsed-(mine?200:0))/740)
   if(focus||!s.chosen)tap(u.uid,x,y,w,290*f)
   if(moon&&!s.lab&&!s.chosen)u.items?.forEach((id,i)=>tap('gear/'+u.uid+'/'+i,x-82*f,y+(-28+i*48)*f,44*f,44*f))
   const h=s.hits.find(h=>h.uid===u.uid);if(h&&(h.hp||h.sh))number(h.hp||(h.sh>0?'+':'')+h.sh,x,y-54-(s.rise||0),55,142,h.hp<0?'#ffd6ab':'#92fff9')
 }
 function slots(){
  for(let i=0;i<5;i++)if(!s.st.openLanes.includes(i)){
   const X=L.center+(i-2)*L.step,W=L.hero*180/189,H=L.hero*290/189,n=s.rounds[s.lanes.indexOf(i)]
   for(const [j,Y] of L.rows.entries()){
    if(moon)art('seal',X,Y+8,W,H*266/290,.74)
    else art('seal',X,Y,W,H,theme==='a'?.57:theme==='b'?.47:.38)
    if(theme!=='c')font('Vòng '+n,X,Y+W*.205,19,'Body','#c4cbd7',120,2)
   }
   if(theme==='c'){art('tag',X,406,126,47,.9);font('Vòng '+n,X,407,18,'Body','#d5d7eb')}
  }
 }
 function card(d,x,y,w,rot=0,a=1,focus=false){
  c.save();c.translate(x,y);c.rotate(rot);c.globalAlpha*=a
  if(moon){
   const f=w/180
   c.scale(f,f);moon.face(d.art,180,264,48)
   if(focus&&((pointer&&pointer===d.id)||s.chosen?.id===d.id||s.phase==='respond'))moon.panel('selection',0,0,196,280)
   const symbol=d.hero?d.skin.at(-1).toUpperCase():d.skin==='attack'?'attack':d.skin==='item'?'item':'spell'
   art('medal',-64,-106,40,40)
   if(symbol.length===1)font(symbol,-64,-106,23,'Title','#ffe1a8',27,0)
   else if(symbol==='spell')art('moon/spark',-64,-106,24,24)
   else if(symbol==='attack')art('fighter',-64,-106,31,31)
   else{c.save();c.translate(-64,-106);c.rotate(pi/4);c.strokeStyle='#edd4a8';c.lineWidth=2;c.strokeRect(-7,-7,14,14);c.restore()}
   if(d.quick)art('moon/quick',64,-106,35,35)
   if(d.hero){
    if(d.cost!=null){art('medal',-64,65,36,36);number(d.cost,-64,65,22,30)}
    medal(d.hero,64,65,39)
   }
   if(d.temp){art('tag',0,58,74,34);font('Tạm',0,58,17)}
   const title=faceTitle(d)
   if(title.length>14&&title.includes(' ')){
    const words=title.split(' ')
    const split=words.map((_,i)=>i).slice(1).sort((a,b)=>Math.abs(words.slice(0,a).join(' ').length-title.length/2)-Math.abs(words.slice(0,b).join(' ').length-title.length/2))[0]
    font(words.slice(0,split).join(' '),0,95,16,'Title','#fcedd7',154,1.5)
    font(words.slice(split).join(' '),0,114,16,'Title','#fcedd7',154,1.5)
   }else font(title,0,106,21,'Title','#fcedd7',156,1.5)
   c.restore();return
  }
  if(focus){shadow('#46ffe3',20,0);art(d.skin,0,0,w,w*1.528);shadow('#57ffe6',9,0);art(d.skin,0,0,w,w*1.528)}
  c.scale(w/324,w/324);c.translate(-162,-247.5);shadow('#0000',0)
  c.drawImage(portrait(d.art,d.skin),0,0,324,495)
  art(d.skin,162,247.5,324,495)
  font(faceTitle(d),162,450,d.hero?27:31,'Title','#fff4de',d.hero?186:240,4)
  if(d.hero){number(d.cost,43,410,31,46);c.save();clip(29,281,410);art(d.hero,281,410,60,60);c.restore()}
  if(d.quick)art('quick-medal',224,60,57,57)
  if(d.temp){art('tag',242,126,119,52);font('Tạm',242,126,26)}
  c.restore()
 }
 function hand(front=false){
  let [x,y,w,step,angle]=L.hand
  if(s.field?.fan){
    const {before,after,t}=s.field.fan
    const spacing=n=>n>5?862/(n-1):L.hand[3]
    const left=n=>L.hand[0]-(n-1)*spacing(n)/2
    step=spacing(before)*(1-t)+spacing(after)*t
    x=left(before)*(1-t)+left(after)*t+(s.hand.length-1)*step/2
    w=(before>5?155:w)*(1-t)+(after>5?155:w)*t
  }else if(s.hand.length>5){step=862/(s.hand.length-1);w=155}
  s.hand.forEach((d,i)=>{
   if(s.lab?.hideCard===d.id||s.gearDrag?.card.id===d.id||s.attachment?.kind==='remove'&&s.attachment.elapsed<1830&&s.attachment.d.id===d.id)return
   const sel=s.chosen?.id===d.id,ok=s.choices.some(a=>a.cardId===d.id),hot=pointer===d.id&&ok&&!s.chosen
   const X=x+(i-(s.hand.length-1)/2)*step,k=i-(s.hand.length-1)/2,Y=y+Math.abs(k*k)*angle*54
   const fresh=s.deal?.fresh.indexOf(d.id)??-1
   if(s.phase==='draw'||fresh>=0&&s.deal.dt<1450){
    const p=fresh>=0?(s.deal.dt-220-fresh*218)/650:(s.intro-475-i*205)/660
    if(p<0)return
    const [ax,ay,dw]=L.piles[1],generated=!!d.hero||d.skin==='attack'
    const owner=d.hero&&s.st.units.find(u=>u.side==='A'&&u.heroId===d.hero)
    const [startX,startY]=owner?pos(owner):generated?[X,Y-50]:[ax-(dw+23)*.5,ay]
   const t=Math.min(1,p),ease=t*t*(3-2*t),mx=startX+(X-startX)*ease
    const cy=startY+(Y-startY)*ease-(generated?26:72)*Math.sin(pi*t)
    if(!generated&&t<.45)art('back',mx,cy,dw*Math.max(.1,1-t*2),dw*1.53)
    else card(d,mx,cy,w*(generated?.1+.9*ease:.53+.47*ease),k*angle*t,Math.min(1,t*4))
    vfx(generated?'summon':'draw',mx,cy,252,p)
    return
   }
   const lift=sel?42:hot?28:ok?9:0,high=sel||s.phase==='respond'&&ok
   if(front&&!high)return
   const W=hot?w*1.08:w
   if(ok)glow(X,Y,W*.96,sel?'#ffda60':d.skin==='item'?'#ffcc62':'#06ebd4',high?.56:d.component?.065:moon?.08:.22)
   card(d,X,Y-lift,W,sel?0:k*angle,ok||sel?1:s.field?.privateView?.62:s.field?.85:.49,ok&&(!d.component||hot||sel))
   if(!s.chosen&&(ok||moon&&d.skin==='item'&&s.phase==='play')||sel)tap(d.id,X,Y-lift,W,W*1.53)
  })
  if(!front&&s.phase!=='draw'&&!s.deal)font('Tay '+s.hand.length+'/6',L.count[0],L.count[1],19,'Body','#d6edee')
 }
 function links(){
   if(!s.steps.length)return
   let [x,y]=L.chain
   const h=74,n=s.steps.length
   if(theme==='b')y=540+Math.max(n,2)*h/2
   art('chain',x,y,344,Math.max(140,72+n*h))
   font('Chuỗi · '+n,x,y-n*h/2+1,22,'Title','#ffe3ab')
   s.steps.forEach((v,i)=>{
     const Y=y+(n-1-i-(n-1)/2)*h+20
     medal(v.art,x-114,Y,55);number(i+1,x+122,Y,31,42,v.side==='A'?'#8ffde5':'#ffad9f')
     font(faceTitle(v),x+6,Y-11,20,'Title','#fff5dc',173)
     const target=v.targets.map(uid=>s.st.units.find(u=>u.uid===uid)).filter(Boolean).map(s.hero)
     font((v.side==='A'?'Bạn':'Bot')+(target.length?' → '+target.join(', '):''),x+6,Y+14,15,'Body',v.side==='A'?'#a7f6ee':'#ffc2c6',168)
   })
 }
 function controls(){
  const [x,y,w]=L.button,reply=s.phase==='respond'
  if(s.phase==='resolve'||s.phase==='draw')return
  if(reply){
   const timerX=theme==='b'?x+145:x,timerY=theme==='b'?y-127:y-111
   art('medal',timerX,timerY,90,90);c.beginPath()
   c.arc(timerX,timerY,37,-pi/2,tau*s.fraction-pi/2);c.strokeStyle=s.seconds<=2?'#ff7964':'#5ffae4';c.lineWidth=5;c.stroke()
   number(s.seconds,timerX,timerY,43)
  }
  let action=s.chosen?'cancel':reply?'skip':s.phase==='play'?'end':s.phase==='done'?'reset':''
  if(!action)return
  const txt={cancel:'Hủy chọn',skip:'Bỏ qua',end:'Kết thúc lượt',reset:'Chơi lại'}[action]
  const quiet=action==='cancel'||reply&&s.choices.length>0
  art(quiet?'tag':'button',x,y,w,moon?83:quiet?89:98)
  font(txt,x,y+(moon&&!quiet?-6:1),31,'Title',quiet?'#ffedcb':'#43200c',w-90,quiet?3:0)
  tap(action,x,y,w,94)
 }
 function hint(v){const y=(L.rows[0]+L.rows[1])/2;art('phase',L.center,y,328,52);font(v,L.center,y,22,'Title','#fff0c8',277)}
 function markTargets(){
  if(s.chosen)return
  s.steps.forEach((link,i)=>{
   for(const uid of link.targets){
    const u=s.st.units.find(u=>u.uid===uid);if(!u)continue
    const [x,y]=pos(u),right=x+L.hero*.42,top=y-L.hero*.47+44*i
    art('medal',right,top,49,49);number(i+1,right,top,23,34,link.side==='A'?'#8ffde5':'#ffc2c6')
   }
  })
 }
 // All four animation strips and the effect artwork are atlas regions. The timeline only transforms painted sprites.
 const feathered=new Map()
 function lightCell(f){
  const key=f.y*2000+f.x
  if(feathered.has(key))return feathered.get(key)
  const tile=make(f.w,f.h),p=tile.getContext('2d')
  p.drawImage(im.flow,f.x,f.y,f.w,f.h,0,0,f.w,f.h)
  // Attenuate residual sheet haze at the atlas UV edges before additive blending.
  const buf=p.getImageData(0,0,f.w,f.h)
  for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++){
    const i=(y*f.w+x)*4+3,m=Math.min(1,Math.min(x,y,f.w-x-1,f.h-y-1)/45)
    buf.data[i]=255*Math.pow(buf.data[i]/255,1.5)*m*m*(3-2*m)
  }
  p.putImageData(buf,0,0);feathered.set(key,tile);return tile
 }
 function vfx(id,x,y,w,p,rot=0){
  if(p<0||p>=1)return
  const ui=flow.items[id],item=ui||impacts.items[id]
  if(!item)return
  const frames=item.frames,frame=p*(frames.length-1),i=Math.floor(frame),a=frame-i
  for(const [f,alpha] of [[frames[i],1-a],[frames[i+1],a]]){
   if(!f||alpha===0)continue
   const z=w*(.68+.32*Math.sin(p*pi)),h=z*f.h/f.w
   c.save();c.translate(x,y);c.rotate(rot);c.globalAlpha*=Math.min(1,p*8,(1-p)*5)*alpha
   if(item.blend==='add')c.globalCompositeOperation='lighter'
   if(ui){c.globalAlpha*=id==='summon'?.72:.92;c.drawImage(lightCell(f),-z/2,-h/2,z,h)}
   else c.drawImage(im.hits,f.x,f.y,f.w,f.h,-z/2,-h/2,z,h)
   c.restore()
  }
 }
 function flight(){
  const f=s.flight
  if(!f||s.phase==='resolve')return
  const p=(time-f.t)/1000
  if(p<0||p>=1)return
  const d=f.item,from=s.st.units.find(u=>u.uid===d.from)
  const [hx,hy,w,spacing]=L.hand,step=f.count>5?862/(f.count-1):spacing
  const [x,y]=d.side==='A'?[hx+(f.index-(f.count-1)/2)*step,hy-16]:L.backs
  const [mx,my]=from?pos(from):[L.center,d.side==='A'?650:170]
  const [ax,ay]=L.chain,tx=ax-114,ty=ay+20-(s.steps.length-1)*37
  const u=1-(1-Math.min(1,p*2))**2,q=Math.max(0,p*2-1)**2
  const px=(x+(mx-x)*u)*(1-q)+tx*q,py=(y+(my-y)*u)*(1-q)+ty*q
  vfx('play',px,py,305,p)
  card(d,px,py,w*(1-.68*q),0,Math.min(1,(1-p)*7))
  vfx('link',tx,ty,210,(p-.51)/.49)
  if(s.steps.length>1){
    const t=(p-.65)/.35
    vfx('link',tx,ty+74*(1-t),166,t,-1.34)
  }
 }
 function resolve(){
   if(!s.beat)return
   const {index:i,stage,p,tear}=s.beat,a=s.results,active=a[i]
   if(stage){
     const t=Math.min(1,p/.32),ease=1-(1-t)**3,alpha=Math.min(1,p*8,(1-p)*5)
     c.save();c.globalAlpha*=alpha
     dark(.69)
     for(let j=a.length-1;j>=i;j--){
       const d=a[j],x=L.center-Math.min(312,660/Math.max(1,a.length-i-1))*(j-i)
       const X=L.chain[0]+(x-L.chain[0])*ease
       const y=464+(1-ease)*(j*74-100)-42*Math.sin(t*pi)
       const w=56+((j===i?270:162)-56)*ease
       if(j===i)glow(X,y,320,d.side==='A'?'#70e8fe':'#ff9673',.44)
       card(d,X,y,w,(j-i)*-.065,j===i?1:.84)
       number(d.n,X,y-w*.84,42,64,d.side==='A'?'#a6f3ff':'#ffb9a7')
     }
     vfx('link',L.center,470,450,p)
     c.restore();return
   }
   if(tear){
     fieldLayer({c,im,card,art,font,number,dark,vfx,medal},{id:'break',p,lost:a[i+1],other:active,onBoard:true})
     return
   }
   if(active.fail){
     card(active,L.center,445,220,0,.62*Math.min(1,(1-p)*5))
     font(active.cause==='dodged'?'NÉ':'VÔ HIỆU',L.center,445,36,'Title','#ff998a')
     return
   }
   if(active.id==='counter')vfx('counter',L.center,470,390,p)
   else {
   const targets=s.st.units.filter(u=>active.art==='lirien.r'?u.side!==active.side:active.targets.includes(u.uid))
    const src=s.st.units.find(u=>u.uid===active.from)
    for(const u of targets){
     const [x,y]=pos(u),id=active.skin==='attack'?(src?.heroId==='lirien'?'bolt':src?.heroId==='pyrra'?'pyratk':'atk'):({'sangrath.q':'q','lirien.r':'rain','lirien.q':'ice','pyrra.q':'pyrq'}[active.art]||active.id)
     if(src&&['ice','bolt','rain','pyrq','pyratk'].includes(id)){
       const [sx,sy]=pos(src),a=Math.min(1,(p/.48)**2)
       vfx('link',sx+(x-sx)*a,sy+(y-sy)*a,151,p/.55,Math.atan2(y-sy,x-sx)+.53)
       vfx(id,x,y,362,(p-.32)/.68)
     }else vfx(id,x,y,328,p)
    }
   }
 }
 function paintGear(){
  const drag=s.gearDrag,m=s.attachment
  if(!moon)return
  if(m){
   const get=id=>s.st.units.find(u=>u.heroId===id&&u.side==='A')
   const location=u=>s.actor?.(u)??{x:pos(u)[0],y:pos(u)[1]}
   gearMotion({c,im,art,moon,L,font,number,glow,vfx,card,unit:u=>unit(u,false,true),dark,make},m,null,location,get,m.old)
   hit=[];return
  }
  if(!drag)return
  if(drag)dark(.42)
  for(const u of s.st.units){
   const eligible=drag?.targets.some(t=>t.uid===u.uid)
   if(!eligible)continue
   const [ox,oy]=pos(u),{x,y}=s.actor?.(u)??{x:ox,y:oy},f=L.hero/189
   if(eligible){
    const over=drag.over===u.uid
    glow(x,y,194*f,over?'#ffe39a':'#6ff8d4',over?.88:.45)
    c.save();c.translate(x,y+8*f);c.scale(f,f)
    moon.panel('selection',0,0,over?222:208,over?300:286,.84)
    c.restore()
   }
  }
  const over=!!drag.over
  const w=over?82:132
  card(drag.card,drag.x,drag.y-w*.61,w,0,over?.82:1)
  hint(!drag.targets.length?'Đã đủ trang bị':over?'Thả để mặc':'Kéo lên tướng sáng')
 }
 function render(k,state,t,hover,modal){
  theme=k;L=state.lab?.layout||layout[k];s=state;time=t;pointer=hover;hit=[]
  if(s.phase==='resolve'&&!s.native&&s.timeline)s=visibleState(s)
  if(moon&&k==='c'&&!state.lab)L={...L,center:960,turn:[960,55,414],hand:[974,918,169,185,0],count:[974,748],orbs:[[391,66,105],[376,980,114]],backs:[1500,64,68]}
  art('board',960,540,1920,1080)
  slots();plate(0);plate(1);piles(0);piles(1);hdr()
  const tools=s.lab&&{c,im,art,medal,font,number,glow,vfx,card,tap,unit,dark,pos,shadow,make}
  s.lab?.under(tools)
  for(const u of s.st.units)if(u.heroId!==s.lab?.floating&&!(u.side==='A'&&u.heroId===s.attachment?.hero))unit(u)
  hand()
  if(s.lab){s.lab.over(tools);paintGear();last=t;return hit}
  if(s.chosen){
    dark(.76);hit=[]
    for(const u of s.st.units)if(s.allowed.includes(u.uid))unit(u,true)
    hand(true);hint(s.chosen.caster?'Chọn tướng đánh':'Chọn mục tiêu')
  }else if(s.phase==='respond'){
    dark(.39);hit=[];hand(true)
    if(s.choices.length)hint('Chọn lá Nhanh')
  }
  markTargets();links();controls();flight()
  if(s.field)fieldLayer({c,im,card,art,font,number,dark,vfx,medal},s.field)
  if(s.deal){
    const {dt,turn,prev}=s.deal
    if(turn==='B'){
     const [ax,ay,dw]=L.piles[0], [bx,by,bw]=L.backs
     for(let i=0;i<s.st.players.B.hand.length-prev.B.hand.length;i++){
      const p=(dt-150-i*187)/595;if(p<0||p>=1)continue
      const firstX=ax-(dw+23)/2
      const x=i?bx+(i-1)*46:firstX+(bx-firstX)*p,y=i?by+45:ay+(by-ay)*p
      if(!i)art(im.foeBack?'foeBack':'back',x,y,dw,dw*1.53,1-p*.55,p*.3)
      vfx(i?'summon':'draw',x,y,170,p)
     }
    }
    const a=Math.min(1,dt/180,(1550-dt)/270)
    if(a>0){c.save();c.globalAlpha=a;hint(turn==='A'?'Lượt của bạn':'Lượt của Bot');c.restore()}
  }
  if(s.phase==='resolve'){hit=[];if(!s.native)resolve()}
  if(s.spot){
   const d=s.spot
   card(d,177,L.chain[1],200,0,1)
   if(d.fail){art('tag',177,L.chain[1],178,58);font('NGẮT',177,L.chain[1],24,'Title','#ff9a83')}
  }
  if(modal){dark(.78);hit=[];art('chain',960,532,946,458)
   font(modal[0],960,401,41,'Title','#ffdc9a')
   modal.slice(1).forEach((t,i)=>font(t,960,482+i*46,24,'Body','#eeeafa',795))
   art('tag',960,685,214,64);font('Đóng',960,685,23);tap('close',960,540,1920,1080)}
  paintGear()
  last=t;return hit
 }
 if(moon)render.printFace=(d,u)=>{
   theme='c';L={...layout.c,center:0,rows:[0,0],hero:189};hit=[];time=0
   s={hits:[],hero:()=>d.name,phase:'print'}
   if(u)unit(u)
   else card(d,0,0,180)
 }
 return render
}
