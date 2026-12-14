import {renderer} from './render.js'
import {staging,pieces,squads,copyGear,heroSample} from './effects-model.js'
import {createSheet} from './hero-sheet.js'
import {scene} from './effects-view.js'
import {loadout} from './loadout.js'
import {trial} from './triple.js'
import {removalPreview} from './duel.js'
import {chooseBack} from './moon-backs.js'
import {gearDrag,canWear} from './gear-drag.js'
import {sampleEffects,grouped,tickEffects} from './effect-index.js'
import {createHealthLab} from './effect-panel.js'
import {createReview,designs} from './inspect-v8.js'
import {applyStatus,removeStatus} from '../../../packages/shared/src/engine/combat.ts'
const $=id=>document.getElementById(id),{art,rows,timeline}=window.DATA,im={},cv=document.querySelector('canvas')
const el=(tag,text,root)=>{const e=document.createElement(tag);if(text)e.textContent=text;root.append(e);return e}
const button=(root,label,cb)=>{const b=el('button',label,$(root));b.onclick=cb;return b}
const image=(root,id)=>{const e=el('img','',root);e.src=art[id];e.alt=rows[id].name;return e}
const tabs={all:'Tổng hợp',slot:'Ô · Sylvaren',unit:'Tướng · Lirien',aura:'Sân · Orrund',card:'Lá phép',proc:'Nội tại đồ',gearfx:'VFX đồ',tiers:'So sánh',gear:'Trang bị'}
const titles={start:'Mountain Core',arrow:'Ghim tên',shards:'Lăng Kính',swap:'Đổi chỗ',detonate:'Nổ dấu',mountain:'Landslide',sanctuary:'Thánh Địa',silence:'Câm Lặng',root:'Xích Chân',frost:'Băng Giá',blind:'+2'}
const inventory=['long-sword','glove','oversized-rod','giants-belt','chain-vest','tear']
Object.assign(titles,{baseWearStart:'Mảnh cơ bản',baseWear:'Đeo đai',fullWearStart:'Món ghép',fullWear:'Đeo Titanheart'})
Object.assign(titles,{worn:'Hai món',ashes:'Tro Tàn',blue:'Wellspring',ready:'Tay',recipes:'Bảng 8×8',craft:'Ghép',choose:'Chọn tướng',equip:'Đeo',wearing:'Chọn món',returnMenu:'Xem trước',remove:'Tháo'})
let key,m,shots,gear,index,ms,last=0,paused=false,selected=null,hit=[],hover='',pinned='',view,draw,flight=null,pick=[3,6],releaseAt=0
const dialog=$('menu'),tip=$('tip'),file=location.protocol==='file:'
const sheet=createSheet(window.DATA)
const info=document.body.classList.contains('info-review')
const moon=document.body.classList.contains('moon-kit')
const inspector=createReview(window.DATA,info)
const params=new URLSearchParams(location.search)
const reviewOnly=/\/(inspect|StarCi-ABC|StarCi-Lirien-ABCD)\.html$/i.test(location.pathname)
if(reviewOnly||info){
 document.body.classList.add('review-only')
 document.title='StarCi League · Xem tướng'
}
let variant=info?'d':Object.hasOwn(designs,params.get('ux'))?params.get('ux'):'a'
let samples,groups,lab
tabs.density='30 hiệu ứng'
function setDesign(k){
 variant=k
 for(const b of document.querySelectorAll('[data-ux]'))b.setAttribute('aria-pressed',String(b.dataset.ux===k))
 if(!file){const url=new URL(location.href);url.searchParams.set('ux',k);history.replaceState(null,'',url)}
}
function examine(u=m.unit('lirien'),origin,highlight,initialSlot,st=m.s,source=groups){
 if(drag?.busy)return
 hide()
 if(!origin){
   const r=cv.getBoundingClientRect()
   origin={x:r.left+r.width*(960+(u.lane-2)*263)/1920,y:r.top+r.height*(u.side==='A'?612:235)/1080}
 }
 const model=moon&&u.side==='A'&&u.hp>0?{preview:(id,{slot})=>removalPreview(m.w,id,slot)}:null
 inspector.open({world:{...m.w,state:st},u,groups:source,origin,highlight,initialSlot,variant,onChange:setDesign,model,
  submit:({next,slot})=>{
    const old=structuredClone(m.s)
    const v=next.unit(u.heroId)
    Object.assign(u,{items:v.items,base:v.base,hp:v.hp})
    m.a.hand=next.a.hand
    m.refreshArmor()
    const hand=m.a.hand.map(c=>({id:c.cid,art:c.itemId,skin:'item',name:rows[c.itemId].name,component:pieces.includes(c.itemId)}))
    drag.remove({old,hand},u,slot)
    msg('Đã gỡ '+rows[m.a.hand.at(-1).itemId].name,'Kéo lá đồ từ tay lên tướng đồng minh để mặc.')
  }})
}
function density(){
 const backButton=document.querySelector('.profile-tools')
 m=trial(3)
 samples=sampleEffects(m.unit('lirien'))
 groups=grouped(samples)
 lab=createHealthLab($('stage'),m)
 document.body.classList.add('density')
 $('beats').replaceChildren()
 if(info){
   const hero=m.unit('lirien')
   const sync=()=>{
     const silence=samples.find(r=>r.icon==='status-silence'&&r.owner===hero.uid)
     if(silence?.turns)applyStatus(m.w,hero,'silence',silence.turns)
     else removeStatus(m.w,hero,'silence')
     groups=grouped(samples)
   }
   sync()
   const opener=button('beats','Xem Lirien',()=>examine())
   if(backButton)$('beats').append(backButton)
   opener.classList.add('gold')
   button('beats','Qua 1 lượt',()=>{samples=tickEffects(samples);sync();examine()})
   button('beats','Đổi chỗ',()=>{lab.swap();examine()})
   button('beats','Từ đầu',()=>{init('density');examine()})
   msg('Thử hồ sơ tướng','Chạm món đang đeo để gỡ. Kéo lá đồ từ tay lên tướng đồng minh để mặc.')
   return
 }
 for(const [k,name] of Object.entries(designs))button('beats',k.toUpperCase()+' · '+name,()=>{setDesign(k);examine()}).dataset.ux=k
 for(const b of document.querySelectorAll('[data-ux]'))b.setAttribute('aria-pressed',String(b.dataset.ux===variant))
 button('beats','Đổi chỗ',()=>{
   lab.swap();hide()
   msg('Lirien và Sylvaren đổi chỗ','Hiệu ứng trên tướng đi theo Lirien. Dấu dưới ô 4 ở lại với tướng vừa vào ô.')
 })
 button('beats','Giảm 1 lượt',()=>{
   samples=tickEffects(samples);groups=grouped(samples)
   msg('Còn '+groups.reduce((n,g)=>n+g.items.length,0)+' hiệu ứng mẫu','Chỉ thử thời hạn hiển thị. Các hiệu ứng mẫu không thay đổi luật trận đấu.')
 })
 $('open').onclick=()=>examine()
 $('open').textContent='Xem Lirien'
 msg('30 hiệu ứng mẫu','Chạm Lirien hoặc một dấu để xem. Nhấn A, B, C, D trong hồ sơ để so sánh.')
}
for(const [id,v] of Object.entries(window.DATA.slices)){
 const style=document.documentElement.style
 style.setProperty('--'+id,'url('+art['smith-'+id]+')')
 if(v.insets){const {top,right,bottom,left}=v.insets;style.setProperty('--'+id+'-cut',[top,right,bottom,left].join(' '))}
}
for(const id of ['forge','btn-gold','btn-sec','btn-off','btn-teal','ui-chip','ui-chip-on','ui-tag','ui-arrow','ui-tile','ui-tile-on'])document.documentElement.style.setProperty('--'+id,'url('+art[id]+')')
const book=el('a','25 tướng',document.querySelector('main>header'))
book.href=file?'StarCi-Skills.html':'skills.html'
if(file)$('other').href='StarCi-VFX-san.html'
const hide=()=>{hover='';pinned='';tip.hidden=true}
function msg(a,b){$('headline').textContent=a;$('detail').textContent=b}
function pause(stop){paused=stop;$('pause').textContent=paused?'Phát':'Dừng'}
function step(n,stop=false){
 inspector.close()
 hide();index=n;ms=stop?shots[n].ms-3:0;pause(stop)
 const q=shots[n];msg(q.headline,q.detail)
 for(const [i,b] of [...$('beats').children].entries())b.setAttribute('aria-pressed',String(i===n))
}
function link(hash){if(!file)history.replaceState(null,'','#'+hash)}
function init(k){
 if(drag)drag.cancel()
 const pickerButton=document.querySelector('.profile-tools')
 if(pickerButton)document.body.append(pickerButton)
 lab?.remove();lab=groups=samples=null
 document.body.classList.remove('density')
 $('open').onclick=openGrid;$('open').textContent='Ghép đồ 8×8'
 key=k;gear=k==='gear'||k==='density';({m,shots}=staging(key));selected=flight=null;releaseAt=0;hide();link(k)
 for(const b of $('tabs').children)b.setAttribute('aria-pressed',String(b.dataset.id===k))
 $('beats').replaceChildren()
 for(const id of ['speed','pause','replay'])$(id).hidden=gear
 if(!gear)shots.forEach((q,i)=>button('beats',titles[q.action],()=>step(i,k!=='gearfx'&&k!=='tiers')))
 else{
  button('beats','Xem Lirien',()=>inspectHero(m.unit('lirien'),m.s))
  button('beats','Tay mẫu',resetHand)
  button('beats','Tính lại giáp',()=>{const u=m.unit('orrund');m.w.host.heroes.get('orrund').passive.onEvent(m.w,u,{type:'standby',side:'A'});msg('Mountain Core đã cập nhật','Chạm huy hiệu bên trái để xem giáp sau khi tính trang bị.')})
 }
 step(0,gear)
 if(k==='density')density()
}
function resetHand(){
 m.a.hand=[];for(const id of inventory)m.give(id)
 selected=flight=null;hide();pick=[3,6];msg('Tay mẫu đã sẵn sàng','Chạm mảnh để ghép hoặc chọn Đeo riêng.')
 if(dialog.open)buildGrid()
}
function locate(e){
 const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)*1920/r.width,y=(e.clientY-r.top)*1080/r.height
 return hit.findLast(h=>x>=h.x&&x<h.x+h.w&&y>=h.y&&y<h.y+h.h)?.id||''
}
function tooltip(id,e){
 const data=view.info[id]
 if(!data||selected){tip.hidden=true;return}
 for(let j=0;j<3;j++)tip.children[j].textContent=data[j]
 tip.hidden=false
 tip.style.left=Math.max(6,e.clientX+tip.offsetWidth+24>innerWidth?e.clientX-tip.offsetWidth-15:e.clientX+15)+'px'
 tip.style.top=Math.max(6,Math.min(e.clientY-15,innerHeight-tip.offsetHeight-8))+'px'
}
function selectItem(cid){
 const c=m.a.hand.find(c=>c.cid===cid)
 if(!c)return
 hide()
 if(!m.s.units.some(u=>u.side==='A'&&u.items.length<m.slots&&u.hp>0)){msg('Đã đầy trang bị','Đặt lại để thử từ đầu.');return}
 selected=cid;msg(rows[c.itemId].name,'Chọn tướng sáng để đeo. Chạm vùng tối để hủy.')
}
function attach(id){
 const u=m.s.units.find(u=>u.uid===id)
 if(!u||u.side!=='A'||u.hp<=0||u.items.length>=m.slots){selected=null;hide();msg('Đã hủy chọn','Lá vẫn còn trên tay.');return}
 const i=view.cards.findIndex(c=>c.id===selected),d=view.cards[i]
 const n=view.cards.length
 const old=structuredClone(m.s)
 m.equip(selected,u.heroId);m.refreshArmor();selected=null;hide()
 flight={kind:'equip',d,old,hero:u.heroId,slot:u.items.length-1,count:n,index:i,start:performance.now()};releaseAt=flight.start+1950
 msg(m.name(u.heroId)+' đã đeo '+d.name,'Đã dùng '+u.items.length+'/3 ô. Chạm tướng để xem chỉ số hoặc tháo đồ.')
}
function commitGear({next,hero,wear,hand,slot,id},model){
 const old=structuredClone(model.s)
 if(!gear)init('gear')
 owner=hero;m=next
 if(dialog.open)dialog.close()
 hide();selected=null
 const index=wear?hand:m.a.hand.length-1,count=wear?old.players.A.hand.length:m.a.hand.length
 flight={kind:wear?'equip':'remove',old,index,count,hero,slot,start:performance.now()}
 releaseAt=flight.start+1950
 msg(wear?m.name(hero)+' đã đeo '+rows[id].name+'.':rows[id].name+' đã trở về tay.','Chạm tướng để xem chỉ số và thay đổi trang bị.')
}
function inspectHero(u,st,initialSlot=null,origin=null){
 if(!u||sheet.visible||dialog.open||performance.now()<releaseAt)return
 if(lab)return examine(u,origin,null,initialSlot)
 const overflow=Object.values(view?.overflow||{}).find(v=>v.u.uid===u.uid&&v.u===u)
 if(overflow)return examine(u,origin,null,initialSlot,st,[{scope:'hero',owner:u.uid,items:overflow.items}])
 hide()
 const ally=u.side==='A'
 const model=ally?(gear?m:copyGear(st)):null
 if(model&&!gear&&!model.a.hand.length)for(const id of ['mat_na_liandry','bua_lam','giants-belt'])model.give(id)
 if(ally)owner=u.heroId
 sheet.open({world:{...m.w,state:st},unit:u,model,initialSlot,sandbox:!gear,origin,
   submit:action=>commitGear(action,model)})
}
const drag=moon&&gearDrag(cv,{
 state:()=>!inspector.visible&&lab&&view?view.state:null,hits:()=>hit,clear:hide,
 commit:(id,u)=>{
   if(!canWear(u)||!m.a.hand.some(c=>c.kind==='item'&&c.cid===id))return false
   m.equip(id,u.heroId);m.refreshArmor();return true
 },
 message:text=>msg(text,'Kéo lá đồ lên tướng đồng minh. Chạm trang bị để gỡ.')
})
cv.onpointermove=e=>{
 if(e.pointerType==='touch'||pinned)return
 hover=locate(e);cv.style.cursor=hover?'pointer':'default';tooltip(hover,e)
}
cv.onpointerleave=()=>{if(!pinned)hide()}
cv.onclick=e=>{
 const id=locate(e)
 if(performance.now()<releaseAt||!view)return
 if(id==='avatar'){document.querySelector('.avatar-open')?.click();return}
 if(selected){attach(id);return}
 if(groups&&id.startsWith('effects/')){
   const [,scope,ownerId,i]=id.split('/')
   const group=groups.find(g=>g.scope===scope&&g.owner===ownerId)
   const u=scope==='slot'?m.s.units.find(u=>u.side+'-'+u.lane===ownerId):scope==='hero'?m.s.units.find(u=>u.uid===ownerId):m.unit('lirien')
   if(u&&group)examine(u,{x:e.clientX,y:e.clientY},group.items[+i]?.id)
   return
 }
 if(view.overflow[id]){
   const {u,items,index}=view.overflow[id]
   examine(u,{x:e.clientX,y:e.clientY},items[index]?.id,null,view.state.st,[{scope:'hero',owner:u.uid,items}])
   return
 }
 const who=view.state.st.units.find(u=>u.uid===id)
 if(who){inspectHero(who,view.state.st,null,{x:e.clientX,y:e.clientY});return}
 if(id==='craft'){if(groups)examine();else openGrid();return}
 if(key==='gearfx'&&id!=='demoPanel'&&view.cards.some(c=>c.id===id)){
   const snapshot=view.state.st.players.A.hand
   const k=snapshot.findIndex(c=>c.cid===id)
   init('gear')
   m.a.hand=[];for(const card of snapshot)m.give(card.itemId)
   const piece=m.a.hand[k]?.itemId
   if(pieces.includes(piece)){
    const alt=piece==='glove'?'giants-belt':piece==='giants-belt'?'glove':pieces.find(v=>m.pair(piece,v).every(Boolean))||piece
    pick=[pieces.indexOf(piece),pieces.indexOf(alt)]
    openGrid()
   }else if(k>=0)selectItem(m.a.hand[k].cid)
   return
 }
 if(id.startsWith('worn-')){
   const target=view.state.st.units.find(u=>id.startsWith('worn-'+u.uid))
   if(target){inspectHero(target,view.state.st,+id.at(-1));return}
 }
 if(id==='demoPanel'){
   const action=shots[index].action
   init('gear')
   if(action==='returnMenu'){
    const c=m.craft('glove','giants-belt');m.equip(c.cid,'lirien')
    showGear('lirien',0,null)
   }else{pick=[3,6];openGrid()}
   return
 }
 if(gear&&m.a.hand.some(c=>c.cid===id)){
  const piece=m.a.hand.find(c=>c.cid===id).itemId
  if(pieces.includes(piece)){
    const preferred=piece==='glove'?'giants-belt':piece==='giants-belt'?'glove':pieces[pick[1]]
    const other=[preferred,...pieces].find(k=>m.pair(piece,k).every(Boolean))||piece
    pick=[pieces.indexOf(piece),pieces.indexOf(other)]
    openGrid()
  }else selectItem(id)
  return
 }
 if(id==='help'){hide();msg('Cách xem','Chạm biểu tượng để ghim mô tả. Chọn một nhịp bên dưới để dừng tại cảnh đó.');return}
 if(id==='history'){hide();msg('Nhật ký',view.state.st.log.slice(-2).join(' · ')||'Chưa có hành động.');return}
 if(id.startsWith('pile')){
   const p=view.state.st.players[id[4]==='1'?'A':'B']
   view.info[id]=['Bài của '+(id[4]==='1'?'bạn':'Bot'),p.deck.length+' lá trong bộ',p.grave.length+' lá trong Mộ']
 }
 if(!id||pinned===id||!view.info[id]){hide();return}
 pinned=hover=id;tooltip(id,e)
}
function buildGrid(){
 $('table').replaceChildren()
 for(let i=-1;i<8;i++)for(let j=-1;j<8;j++){
  if(i===-1&&j===-1){el('span','✦',$('table')).className='corner';continue}
  const axis=i<0||j<0,x=pieces[i],y=pieces[j],id=axis?x||y:m.match(x,y)
  const b=button('table','',()=>{
   const row=i<0?pick[0]:i
   const col=j<0?(m.pair(pieces[row],pieces[pick[1]]).every(Boolean)?pick[1]:pieces.findIndex(v=>m.pair(pieces[row],v).every(Boolean))):j
   pick=[row,col<0?row:col];inspect()
   if(innerWidth<741&&!axis)$('result').scrollIntoView({block:'nearest',behavior:'smooth'})
  })
  b.dataset.i=i;b.dataset.j=j;b.title=b.ariaLabel=axis?rows[id].name:rows[x].name+' + '+rows[y].name+' → '+rows[id].name
  image(b,id)
  if(axis){b.className='axis';const count=m.a.hand.filter(c=>c.itemId===id).length;if(count)el('b',count,b)}
  else if(m.pair(x,y).every(Boolean))b.classList.add('ready')
 }
 inspect()
}
function inspect(){
 const [i,j]=pick,x=pieces[i],y=pieces[j],id=m.match(x,y),item=rows[id],pair=m.pair(x,y),ok=pair.every(Boolean)
 for(const b of $('table').querySelectorAll('button')){
   const r=+b.dataset.i,k=+b.dataset.j
   b.classList.toggle('on',r===i&&k===j)
   b.classList.toggle('path',r===i||k===j)
   b.classList.toggle('cross',r<0&&k===j||k<0&&r===i)
   b.setAttribute('aria-selected',String(r===i&&k===j))
 }
 $('mainPic').src=art[id];$('mainPic').alt=item.name
 $('product').textContent=item.name;$('stats').textContent=item.stats==='—'?'Nội tại trang bị':item.stats;$('desc').textContent=item.txt.charAt(0).toUpperCase()+item.txt.slice(1)
 $('recipe').replaceChildren()
 for(const [n,k] of [x,y].entries()){
  if(n)el('strong','+',$('recipe'))
  const node=el('span','',$('recipe'));image(node,k);node.append(rows[k].name)
  if(!pair[n])node.className='missing'
 }
 $('hand').replaceChildren()
 for(const c of m.a.hand){
  const img=image($('hand'),c.itemId);img.title=rows[c.itemId].name
  if(pair.includes(c))img.className='used'
 }
 $('amount').textContent='Trên tay · '+m.a.hand.length+' lá'
 $('notice').textContent=ok?'Đủ hai mảnh. Ghép miễn phí và không tốn lượt đánh.':'Còn thiếu '+[x,y].filter((_,n)=>!pair[n]).map(k=>rows[k].name).join(' + ')+'.'
 const direct=m.a.hand.findIndex(c=>c.itemId===x)
 $('wearPiece').hidden=direct<0
 $('wearPiece').textContent='Đeo riêng '+rows[x].name
 $('wearPiece').onclick=()=>showGear(owner,null,direct)
 $('confirm').disabled=!ok
 $('supply').hidden=$('labNote').hidden=ok
}
let owner='lirien'
function panel(worn){
 hide();selected=null;flight=null
 $('forge').hidden=worn;$('wardrobe').hidden=!worn
 $('mix').setAttribute('aria-pressed',String(!worn));$('worn').setAttribute('aria-pressed',String(worn))
 if(!dialog.open)dialog.showModal()
 $('inner').scrollTop=0
}
function showGear(hero=owner,slot=null,hand=null){
 owner=hero;link('unequip');panel(true)
 loadout({m,hero,slot,hand,rows,change:showGear,submit:({next,wear,hero,hand,id})=>{
   const old=structuredClone(m.s),index=wear?hand:m.a.hand.length,count=wear?m.a.hand.length:m.a.hand.length+1
   if(wear){m.equip(m.a.hand[hand].cid,hero);m.refreshArmor()}
   else m=next
   dialog.close();hide()
   flight={kind:wear?'equip':'remove',old,d:{name:rows[id].name,art:id,skin:'item',id:wear?old.players.A.hand[hand].cid:m.a.hand.at(-1).cid},index,count,hero,slot:wear?m.unit(hero).items.length-1:slot,start:performance.now()}
   releaseAt=flight.start+1950
   msg(wear?m.name(hero)+' đã đeo '+rows[id].name+'.':rows[id].name+' đã trở về tay.','Chọn lá để đeo hoặc chạm trang bị đang đeo để tháo.')
 }})
}
function openGrid(){
 if(!gear)init('gear')
 link('craft');panel(false);buildGrid()
}
$('mix').onclick=openGrid
$('worn').onclick=()=>{const h=m.unit(owner).items.length?owner:squads.A.find(i=>m.unit(i).items.length)||owner;showGear(h,m.unit(h).items.length?0:null,null)}
$('close').onclick=()=>dialog.close()
dialog.onclose=()=>{link('gear');hide()}
$('supply').onclick=()=>{m.a.hand=[];for(const i of pick)m.give(pieces[i]);buildGrid()}
$('confirm').onclick=()=>{
 const old=structuredClone(m.s),materials=pick.map(i=>pieces[i]),indices=m.pair(...materials).map(a=>m.a.hand.indexOf(a))
 const c=m.craft(...materials)
 dialog.close();releaseAt=performance.now()+1600
 msg('Đã ghép '+rows[c.itemId].name,'Món đồ đã về tay. Chọn lá để đeo cho một tướng.')
 flight={kind:'craft',old,start:performance.now(),d:{art:c.itemId,name:rows[c.itemId].name,skin:'item',id:c.cid},materials,indices,count:old.players.A.hand.length}
}
$('resetHand').onclick=resetHand
$('open').onclick=openGrid;$('reset').onclick=()=>init(key)
$('pause').onclick=()=>{hide();if(paused&&ms>=shots[index].ms-4)step((index+1)%shots.length);else pause(!paused)}
$('replay').onclick=()=>step(0)
document.addEventListener('keydown',e=>{
 if(dialog.open||sheet.visible||inspector.visible||document.querySelector('dialog[open]'))return
 if(e.key==='Escape'){if(inspector.visible)inspector.close();else if(selected)attach('');else hide()}
 if(gear||e.target.tagName==='SELECT')return
 if(e.key==='ArrowLeft')step((index+shots.length-1)%shots.length,true)
 if(e.key==='ArrowRight')step((index+1)%shots.length,true)
})
function loop(now){
 requestAnimationFrame(loop)
 if(now-last<30)return
 const dt=Math.min(90,now-last);last=now
 if(sheet.visible||inspector.visible)return
 if(!gear&&!paused&&!pinned&&!dialog.open&&!document.hidden){
  ms+=dt*Number($('speed').value)
  if(ms>=shots[index].ms)step((index+1)%shots.length)
 }
 if(dialog.open&&view&&view.state.st===m.s)return
 if(flight&&now-flight.start>1970)flight=null
 view=scene({m,shots,index,key,ms,gear,rows,timeline,hover,selected,flight,now,groups})
 if(drag)drag.apply(view.state,now)
 hit=draw('c',view.state,now,hover)
 if(releaseAt>now)hit=[]
}
async function boot(){
 const create=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h})
 draw=renderer(cv.getContext('2d'),im,create)
 await Promise.all([...Object.entries(art).map(async([id,url])=>{const a=im[id]=new Image();a.src=url;await a.decode()}),...['Body','Title','Digits'].map(id=>document.fonts.load('20px '+id))])
 for(const [id,name] of Object.entries(tabs))button('tabs',name,()=>init(id)).dataset.id=id
 const hash=reviewOnly||info?'density':location.hash.slice(1)||(params.has('ux')?'density':'')
 if(hash==='triple'){
   init('gear');m=trial();link('triple')
   msg('Ba món cho Lirien','Chọn lá Đồ rồi chạm Lirien, hoặc mở hồ sơ tướng và chạm dấu +.')
 }else if(hash==='hero'){
   init('gear');m=heroSample();link('hero')
   msg('Chạm tướng để xem chỉ số','Chọn P, Q, E, R hoặc chạm trang bị để đeo và tháo.')
   view=scene({m,shots,index,key,ms,gear,rows,timeline,hover,selected,flight,now:performance.now()})
   hit=draw('c',view.state,performance.now())
   inspectHero(m.unit('lirien'),m.s)
 }
 else if(hash==='craft'){pick=[3,6];openGrid()}
 else if(hash==='unequip'){
   init('gear');pick=[3,6]
   const c=m.craft('glove','giants-belt');m.equip(c.cid,'lirien');m.give('recurve-bow')
   showGear('lirien',0,null)
 }
 else init(Object.hasOwn(tabs,hash)?hash:'all')
 requestAnimationFrame(loop)
 if(info||reviewOnly&&params.get('open')==='1')requestAnimationFrame(()=>examine())
 if(moon)await chooseBack(im,params)
}
boot().catch(e=>{msg('Lỗi tải cảnh',e.message);console.error(e)})

