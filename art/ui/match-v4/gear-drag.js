import {RULES} from '../../../packages/shared/src/engine/index.ts'

export const canWear=u=>u.side==='A'&&!u.token&&u.hp>0&&(u.items?.length??0)<RULES.itemSlots
export function showGearFlight(s,flight,t){
 const elapsed=Math.max(0,t-flight.start)
 if(elapsed>=1950)return false
 s.attachment={...flight,elapsed}
 if(elapsed<(flight.kind==='equip'?1190:694))s.st={...s.st,units:flight.old.units}
 return true
}
export function gearDrag(canvas,{state,hits,commit,message,clear}){
 let grip=null,flight=null,suppress=false
 const point=e=>{
  const r=canvas.getBoundingClientRect(),k=Math.min(r.width/1920,r.height/1080)
  return {x:(e.clientX-r.left-r.width/2)/k+960,y:(e.clientY-r.top-r.height/2)/k+540}
 }
 const inside=(p,h)=>p.x>=h.x&&p.x<h.x+h.w&&p.y>=h.y&&p.y<h.y+h.h
 const find=(d,p)=>d.targets.find(t=>inside(p,t.rect))
 function cancel(){
  const d=grip;grip=null
  canvas.style.cursor=''
  if(d&&canvas.hasPointerCapture(d.pid))canvas.releasePointerCapture(d.pid)
 }
 function move(e){
  if(!grip||grip.pid!==e.pointerId)return
  e.stopImmediatePropagation()
  if(!grip.active&&Math.hypot(e.clientX-grip.startX,e.clientY-grip.startY)<5)return
  const p=point(e)
  Object.assign(grip,p,{active:true,over:find(grip,p)?.uid})
  canvas.style.cursor='grabbing'
 }
 canvas.addEventListener('pointerdown',e=>{
  suppress=false
  if(grip||flight||!e.isPrimary||e.button!==0){e.stopImmediatePropagation();return}
  const s=state()
  if(!s||s.chosen)return
  const p=point(e),h=hits().findLast(v=>inside(p,v))
  const card=h&&s.hand.find(v=>v.skin==='item'&&v.id===h.id)
  if(!card)return
  e.stopImmediatePropagation();e.preventDefault();clear();suppress=true
  const targets=s.st.units.filter(canWear).filter(u=>s.lab||s.choices.some(a=>a.type==='equip'&&a.cardId===card.id&&a.unitUid===u.uid))
   .map(u=>({uid:u.uid,rect:hits().find(v=>v.id===u.uid)})).filter(v=>v.rect)
  grip={pid:e.pointerId,card,targets,startX:e.clientX,startY:e.clientY,active:false,...p}
  canvas.setPointerCapture(e.pointerId)
 },true)
 canvas.addEventListener('pointermove',move,true)
 canvas.addEventListener('pointerup',e=>{
  if(!grip||grip.pid!==e.pointerId)return
  move(e)
  const d=grip,target=find(d,point(e))
  cancel()
  if(!d.targets.length)return message('Không còn ô trang bị trống.')
  if(!d.active)return message('Kéo '+d.card.name+' lên tướng đồng minh để mặc.')
  const s=state(),u=s?.st.units.find(v=>v.uid===target?.uid)
  if(!u)return message('Đã hủy. Lá đồ vẫn trên tay.')
  const old=structuredClone(s.st)
  if(!u||!canWear(u)||!commit(d.card.id,u))return message('Đã hủy. Lá đồ vẫn trên tay.')
  flight={kind:'equip',old,d:d.card,hero:u.heroId,slot:u.items.length-1,count:s.hand.length,index:s.hand.findIndex(c=>c.id===d.card.id),origin:{x:d.x,y:d.y-50},start:performance.now()}
  message(s.hero(u)+' đã đeo '+d.card.name+' · '+u.items.length+'/'+RULES.itemSlots)
 },true)
 canvas.addEventListener('click',e=>{if(suppress){e.stopImmediatePropagation();suppress=false}},true)
 for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(grip?.pid===e.pointerId)cancel()})
 window.addEventListener('blur',cancel)
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&grip){e.stopImmediatePropagation();cancel()}},true)
 return {cancel(){flight=null;cancel()},get busy(){return !!flight},
 remove(s,u,slot){
  const d=s.hand.at(-1)
  flight={kind:'remove',old:s.old,d,hero:u.heroId,slot,index:s.hand.length-1,count:s.hand.length,start:performance.now()}
 },
 apply(s,t){
  if(grip?.active)s.gearDrag=grip
  if(!flight)return
  if(!showGearFlight(s,flight,t))flight=null
 }}
}
