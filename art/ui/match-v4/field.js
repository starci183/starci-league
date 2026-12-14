import atlas from './assets/field-1-spritesheet.json'
import tears from './assets/interrupt-1-spritesheet.json'
const sat=x=>Math.min(1,Math.max(0,x))
const ease=x=>x*x*(3-2*x)
const mix=(a,b,p)=>a+(b-a)*p
const arc=(a,b,t,h=0)=>[mix(a[0],b[0],t),mix(a[1],b[1],t)-h*Math.sin(t*Math.PI)]
const glowPhase=p=>Math.min(1,sat(p*7),sat((1-p)*5))
const fire={name:'Thiêu Đốt',skin:'spell',art:'ignite'},guard={name:'Lá Chắn',skin:'spell',art:'barrier',quick:true}
const atk={name:'Đánh thường',skin:'attack',art:'basic-attack'},ice={name:'Mũi Pha Lê',skin:'skill-q',hero:'lirien',art:'lirien.q',cost:25}
const cancel={name:'Phá Phép',skin:'spell',art:'counterspell',quick:true},slow={name:'Kiệt Sức',skin:'spell',art:'exhaust',quick:true}
const last={name:'Nhát Đốn Cuối',art:'brannoch.r',skin:'skill-r',hero:'brannoch',cost:60}
const makeHand=(n,base)=>Array.from({length:n},(_,j)=>({...base[j%base.length],id:'sample'+j}))
const traits={clasp:['tank',500],mordrek:['fighter',450],brannoch:['fighter',460],cinderclaw:['mage',330],lirien:['mage',330],sangrath:['fighter',420]}
export function fieldState(s,row,p,privateView=false){
 const id=row.id,team=s.st.players
 const role={steal:'clasp',forced:'clasp',snatch:'clasp',reclaim:'brannoch',shell:'cinderclaw',seed:'cinderclaw',mill:'mordrek',generate:'lirien',cast:'lirien'}[id]||'sangrath'
 const u=s.st.units[0]
 u.heroId=role;u.role=traits[role][0];u.hp=u.base.maxHp=traits[role][1];team.A.roster=[role]
 s.hero=v=>v.heroId[0].toUpperCase()+v.heroId.slice(1)
 s.phase='field';s.chosen=null;s.choices=[];s.steps=[];s.results=[];s.flight=null;s.hits=[]
 let cards=[atk,fire,guard,cancel],source=fire
 const regular=['generate','draw','basic','steal','reclaim','shell','snatch','peek','batch']
 if(id==='generate')source=ice
 if(id==='basic')source=atk
 if(id==='steal')source=guard
 if(id==='reclaim')source=last
 if(id==='shell')source={...ice,hero:'cinderclaw',cost:0}
 if(id==='snatch')source={...ice,hero:'clasp'}
 if(id==='peek')source=cancel
 if(id==='fade')source={...atk,temp:true}
 if(id==='cast')source=ice
 if(id==='discard')cards=[atk,guard,cancel,ice,fire,guard]
 if(id==='break'||id==='snatch')cards=cards.slice(0,3)
 const pile=(pl,n)=>pl.grave=Array.from({length:n},(_,i)=>({cid:i}))
 let mine=4,theirs=3
 if(regular.includes(id)){
  if(id==='batch'){if(p>=.80)cards.push(fire);if(p>=.80+95/900)cards.push(guard)}
  else if(p>.94)cards.push(source)
 }else if(['discard','fade','cast'].includes(id)&&p<.16)cards.push(source)
 if(['draw','peek','batch'].includes(id)&&p>(id==='peek'?.26:.16))team.A.deck.length-=id==='batch'&&p>.16+95/900?2:1
 if(id==='forced'){const n=+(p>.24)+ +(p>.40);team.B.hand.length-=n;theirs+=+(p>.72)+ +(p>.91)}
 if(id==='mill'){for(let j=0;j<3;j++){if(p>.15+j*.1)team.B.deck.length--;if(p>.51+j*.1)theirs++}}
 if(id==='steal'&&p>.28)team.B.hand.length--
 if(id==='reclaim'||id==='shell')mine-=+(p>.22)
 if(id==='discard'||id==='seed')mine+=+(p>.85)
 if(id==='cast')mine+=+(p>.18)
 if(id==='snatch')theirs-=+(p>.52)
 pile(team.A,mine);pile(team.B,theirs)
 s.hand=makeHand(cards.length,cards)
 s.field={id,p,source,privateView}
 if(regular.includes(id)||['discard','fade','cast'].includes(id)){
   const add=regular.includes(id),before=add?4:id==='discard'?7:5,after=add?id==='batch'?6:5:before-1
   const t=ease(sat(add?(p-.41)/.36:(p-.16)/.36))
   s.field.fan={before,after,t}
 }
 if(id==='pass'){
   s.steps=[{...fire,side:'B',targets:['A-sangrath']}]
   s.choices=p<1?s.hand.filter(d=>d.quick).map(d=>({cardId:d.id})):[]
 }
 return s
}
export function fieldLayer({c,im,card,art,font,number,dark,vfx,medal},field){
 const {id,p,source,privateView}=field
 const range=(a,b)=>sat((p-a)/(b-a)),step=(a,b)=>ease(range(a,b))
 const A=[960,572],B=[960,229],deck=[1662,602],grave=[1770,602],foeDeck=[1649,246],foeGrave=[1761,246],enemy=[1508,47],hero=[960,572],dest=[1358,902]
 function fx(name,pt,w,t,op=1,angle=0){
  if(t<0||t>=1)return
  const it=tears.items[name]||atlas.items[name],f=it.frames[Math.min(it.frames.length-1,Math.floor(it.frames.length*t))]
  const h=w*f.h/f.w
  c.save();c.translate(...pt);c.rotate(angle);c.globalAlpha*=op*glowPhase(t)
  if(it.blend==='add')c.globalCompositeOperation='lighter'
  c.drawImage(im[tears.items[name]?'tear':'field'],f.x,f.y,f.w,f.h,-w/2,-h/2,w,h);c.restore()
 }
 function moving(d,point,w,t,angle=0,back=false,alpha=1){
  c.save();c.translate(...point);c.rotate(angle);c.globalAlpha=alpha
  const hidden=back||privateView&&['draw','batch','generate','basic','steal','peek','shell'].includes(id)
  const flip=Math.abs(t-.5)<.10?Math.max(.035,Math.abs(t-.5)*10):1
  c.scale(flip,1);c.shadowColor='#03050bed';c.shadowBlur=22;c.shadowOffsetY=9
  if(hidden||t<.5)art('back',0,0,w,w*1.53)
  else card(d,0,0,w)
  c.restore()
 }
 if(['break','snatch'].includes(id)){
  const steal=id==='snatch',X=960,Y=463
  const darken=step(.16,.39),open=1-(1-range(.48,.92))**2
  const other=steal?{...ice,name:'Kẹp Quá Tải',skin:'skill-e',hero:'clasp',art:'clasp.e',quick:true,cost:25}:field.other||cancel
  const lost=field.lost||(steal?ice:slow)
  if(!field.onBoard)dark(.77*Math.min(step(0,.12),1-step(.82,1)))
  const op=1-step(.77,.99)
  c.save();c.globalAlpha=op
  if(!field.onBoard){
   if(!steal&&field.hasFirst!==false){card(field.first||ice,514,475,177,-.12,.78);number(1,514,302,32)}
   card(other,1410,453,204,.09,1,true);number(steal||field.hasFirst===false?2:3,1410,256,38)
   number(steal||field.hasFirst===false?1:2,X,163,42,90,'#ffd89c')
  }
  const tracer=arc([1360,423],[950,450],step(.08,.305),75)
  if(steal)fx('magnet',tracer,169,range(.04,.43))
  else vfx('link',...tracer,240,range(.07,.35),-2.7)
  const edge=[[-182,162],[-144,128],[-121,124],[-100,90],[-84,92],[-61,55],[-34,49],[-12,13],[9,11],[36,-34],[63,-35],[64,-53],[105,-79],[104,-97],[145,-121],[186,-164]]
  for(let dir of [-1,1]){
    c.save()
    c.translate(X+dir*open*144,Y+dir*open*122+open*open*29)
    c.rotate(dir*open*.32)
    c.beginPath();c.moveTo(-195,dir*279);for(let [x,y] of edge)c.lineTo(x,y)
    c.lineTo(195,dir*279);c.closePath();c.clip()
    c.filter='grayscale('+darken+') brightness('+(1-.89*darken)+')'
    card(lost,0,0,300,0,1-step(.71,.98))
    c.filter='none'
    if(!('filter' in Object.getPrototypeOf(c))&&im['moon/rim']){
      c.fillStyle='rgba(3,2,10,'+(.91*darken*(1-step(.71,.98)))+')'
      c.fillRect(-149,-219,298,438)
    }
    c.strokeStyle='#ffb572';c.shadowBlur=16;c.shadowColor='#ff3a0c';c.lineWidth=5
    c.globalAlpha*=range(.34,.44)*(1-step(.64,.92))
    c.beginPath();edge.forEach(([x,y],j)=>j?c.lineTo(x,y):c.moveTo(x,y));c.stroke()
    c.restore()
  }
  fx('fracture',[X,Y],400,range(.28,.60),1,.075)
  fx('flare',[X,Y],450,range(.39,.60),.96)
  fx('ash',[X-145*open,Y+10-92*open],386,range(.45,.94),.96,.12)
  fx('paper',[X+22,Y-47*open],125+open*455,range(.43,.9),1,.04)
  if(p>.57){c.save();c.translate(X,Y+8);c.rotate(-.08);c.globalAlpha*=step(.57,.64)
   c.shadowColor='#fa2c17';c.shadowBlur=17;font('NGẮT',0,0,74,'Title','#ffcec0',270,9);c.restore()}
  c.restore()
  if(steal&&p>.52&&p<.94){
   const t=step(.52,.94),pt=arc(foeGrave,[1266,908],t,52)
   moving(source,pt,mix(87,170,t),1,-.1*Math.sin(t*3))
   fx('card-halo',pt,247,t)
  }
  return
 }
 if(id==='pass'){
  const x=1680,y=818;art('medal',x,y,120,120)
  c.beginPath();c.arc(x,y,48,-Math.PI*.5,Math.PI*(1.5-2*p));c.lineWidth=6;c.strokeStyle=p>.6?'#ffac72':'#64ffde';c.stroke()
  number(Math.ceil((1-p)*5),x,y,49)
  if(p<1){art('button',1680,956,324,86);font('Bỏ qua',1680,957,30,'Title','#351806',260,0)}
  else {art('tag',1680,956,324,86);font('Đã bỏ qua',1680,957,28,'Title','#fff4ce',260,0)}
  return
 }
 if(id==='draw'||id==='batch'||id==='peek'){
  const many=id==='batch',peek=id==='peek'
  if(peek){
    const spread=step(0,.27)*(1-step(.54,.75))
    fx('swirl',deck,260,range(0,.72))
    for(let j=-1;j<2;j++)art('back',deck[0]+j*101*spread,deck[1]-125*spread,102,155,spread,j*.17)
  }
  for(let i=0;i<(many?2:1);i++){
    let t=range((peek?.21:.055)+i*95/900,(many?.8:.94)+i*95/900)
    if(!t||t>=1)continue
    const pt=arc(peek?[1662,477]:deck,many?[1248.6+172.4*i,908]:dest,ease(t),106)
    vfx('draw',pt[0]+37,pt[1]-15,265,t)
    moving(i?guard:source,pt,94+(many?61:85)*ease(t),t,-.16*Math.sin(t*Math.PI))
  }
 }else if(id==='generate'||id==='basic'){
   const t=step(.12,.94),pt=arc(id==='generate'&&!privateView?hero:[dest[0],dest[1]-40],dest,t,28)
   if(p<.94)moving(source,pt,Math.max(4,179*Math.pow(t,.5)),1,0,false,sat(p*6))
   vfx('summon',...pt,350,range(0,.94))
 }else if(id==='discard'||id==='cast'||id==='fade'){
   const start=id==='discard'?[1421,910]:dest
   const t=step(.16,.85),pt=arc(start,id==='cast'?[176,428]:grave,t,id==='cast'?290:124)
   if(id==='fade'){
     if(p>.16){moving(source,[start[0],start[1]-48*t],176-63*t,1,0,false,(1-t)**2);vfx('draw',start[0],start[1]-91*t,255,range(.13,.94))}
   }else{
     if(p>=.16&&p<.85)moving(source,pt,mix(168,88,t),1,Math.sin(t*3.14)*.28)
     if(id==='cast'){vfx('play',...pt,280,range(.16,.85));if(p>=.85){medal(ice.art,176,428,111);number(1,226,385,34)}}
     else fx('p-ash',grave,175,range(.65,1),.78)
   }
 }else if(id==='steal'){
   const grip=arc(A,enemy,step(0,.28),96)
   const t=step(.28,.66),s=step(.66,.94),pt=p<.66?arc(enemy,A,t,47):arc(A,dest,s,64)
   if(p>.27&&p<.94)moving(source,pt,92+t*36+s*51,p<.66?0:s,.16*Math.sin(Math.PI*t))
   const head=p<.28?grip:arc(enemy,A,t,47)
   fx('magnet-aura',head,227,range(0,.77));fx('magnet',[head[0]-36,head[1]+48],143,range(.01,.79),1,.18)
   fx('grab-burst',enemy,238,range(.19,.48));fx('card-halo',pt,255,range(.62,.98))
 }else if(id==='forced'||id==='mill'){
   const mill=id==='mill'
   if(!mill){fx('r-rings',A,307,range(0,.44));fx('r-static',enemy,311,range(.07,.54))}
   for(let j=0;j<(mill?3:2);j++){
    const start=mill?.15+j*.10:.24+j*.16,end=mill?.51+j*.1:.72+j*.19
    const t=range(start,end),pt=arc(mill?foeDeck:[enemy[0]+j*44,enemy[1]],foeGrave,ease(t),mill?115:30)
    if(t>0&&t<1){moving(j?guard:fire,pt,88+32*Math.sin(t*Math.PI),t,.19*Math.sin(t*3));fx(mill?'p-burn':'r-burst',pt,146,t)}
    if(mill){const q=range(end,.97+j*.012);const a=arc(foeGrave,A,ease(q),131);fx('p-soul',a,131,q)}
   }
 }else if(id==='reclaim'||id==='shell'){
    const shell=id==='shell',t=step(.2,.63),q=step(.63,.94)
    const pt=p<.63?arc(grave,A,t,180):arc(A,dest,q,22)
    fx(shell?'p-swirl':'flare',grave,284,range(0,.53))
    if(p>.2&&p<.94)moving(shell&&p<.61?ice:source,pt,85+t*71+q*23,1,-.2*Math.sin(t*3))
    if(shell){fx('p-glow',A,275,range(.47,.83));fx('p-swirl',A,265,range(.48,.8))}
    else vfx('play',...pt,245,range(.34,.94))
 }else if(id==='seed'){
    fx('p-swirl',A,263,range(0,.38))
    const q=step(.13,.65);vfx('play',...arc(A,grave,q,118),209,range(.12,.65))
    fx('p-card-gold',[grave[0],grave[1]-55+47*step(.64,.85)],122,range(.42,.92))
 }
}

