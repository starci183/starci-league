import {game} from './duel.js'
import {playSkill,playSpell,pass,combineItems,equipItem,recipeResult,swapLanes,detonateSlotMarks,getHero,RULES} from '../../../packages/shared/src/engine/index.ts'
import {ITEM_RECIPES} from '../../../packages/shared/src/content/items.ts'
import {ITEM_BALANCE,BALANCE} from '../../../packages/shared/src/content/balance.ts'
import {emit} from '../../../packages/shared/src/engine/combat.ts'
export const pieces=[...new Set(Object.values(ITEM_RECIPES).flat())]
export const recipes=ITEM_RECIPES
export const ids=[...pieces,...Object.keys(recipes)]
export const data=ITEM_BALANCE,heroStats=BALANCE
export const squads={A:['sylvaren','orrund','lirien'],B:['brannoch','sangrath','pyrra']}
export function arena(){
 const g=game();g.restart(0,0)
 const w=g.replay.world,{state:s,host}=w,a=s.players.A
 const unit=id=>s.units.find(u=>u.heroId===id)
 s.openLanes=[1,2,3];s.round=12;s.units=[];s.slotMarks=[]
 let serial=1
 for(const [side,roster] of Object.entries(squads)){
  Object.assign(s.players[side],{roster,hand:[],mana:200})
  roster.forEach((heroId,i)=>{
   const {role,damageType,stats}=getHero(host,heroId)
   s.units.push({uid:side+'-'+heroId,heroId,side,lane:i+1,role,damageType,base:{...stats},hp:stats.maxHp,shield:0,statuses:[],items:[],stacks:{},respawnRound:null,cardlessUsed:false})
  })
 }
 const refresh=()=>emit(w,{type:'standby',side:'A'})
 refresh()
 const give=id=>{
   const cid='demo'+serial++,kind=ids.includes(id)?'item':id.includes('.')?'skill':'spell'
   const c=kind==='item'?{cid,kind,itemId:id}:kind==='spell'?{cid,kind,spellId:id}:{cid,kind,skillId:id,heroId:id.split('.')[0]}
   a.hand.push(c);return c
 }
 let damage=[]
 const cast=(id,target)=>{
  const uid=target?[unit(target).uid]:[],c=give(id)
  if(c.kind==='spell')playSpell(w,'A',c.cid,uid)
  else playSkill(w,'A',c.cid,unit(c.heroId).uid,uid)
  const hits=g.record(()=>{for(let j=0;j<2;j++)pass(w,s.priority)})
  damage=[]
  for(const e of hits.filter(v=>v.type==='damageDealt'&&v.target.heroId===target)){
   if(e.skillId===id)damage.push(e.amount)
   else if(e.skillId==='lirien.passive'&&damage.length)damage[damage.length-1]+=e.amount
  }
 }
 const item=id=>host.items.get(id)
 const match=(x,y)=>recipeResult(host,x,y).id
 const pair=(x,y)=>{
   const first=a.hand.find(c=>c.itemId===x),second=a.hand.find(c=>c.itemId===y&&c!==first)
   return [first,second]
 }
 const craft=(x,y)=>{const [u,v]=pair(x,y);if(!u||!v)throw Error('Thiếu mảnh');return combineItems(w,'A',u.cid,v.cid)}
 const equip=(cid,id)=>equipItem(w,'A',cid,unit(id).uid)
 const refreshArmor=()=>getHero(host,'orrund').passive.onEvent(w,unit('orrund'),{type:'standby',side:'A'})
 return {w,s,a,give,cast,unit,refresh,refreshArmor,item,match,pair,craft,equip,get damage(){return damage},
  swap:()=>swapLanes(w,unit('sangrath'),unit('pyrra')),explode:()=>detonateSlotMarks(w,'A'),
  name:id=>getHero(host,id).name,slots:RULES.itemSlots}
}
export function staging(key){
 const m=arena(),{s,a,unit,cast,give}=m
 const shots=[]
 const snap=(action,headline,detail,ms=1900)=>{
   shots.push({action,headline,detail,ms,state:structuredClone(s),damage:action==='shards'?m.damage:[]})
 }
 const target='sangrath'
 if(key==='tiers'){
  for(const [id,action,name,detail] of [
   ['giants-belt','baseWear','Giant’s Belt · Mảnh cơ bản','Thêm 80 Máu. Khi đeo, ô trang bị chỉ sáng nhẹ.'],
   ['tim_khong_than','fullWear','Titanheart · Món ghép','Thêm 200 Máu và 50% Chí mạng. Quầng sáng và cánh vàng chỉ xuất hiện ở món hoàn chỉnh.']
  ]){
   const a=arena(),d=a.give(id)
   shots.push({action:action+'Start',headline:name,detail,ms:860,state:structuredClone(a.s)})
   a.equip(d.cid,'lirien')
   shots.push({action,headline:name,detail,ms:2720,state:structuredClone(a.s),motion:{kind:'equip',hero:'lirien',slot:0,index:0,count:1}})
  }
  return {m,shots}
 }
 if(key==='gearfx'){
  const pieces=['glove','giants-belt']
  for(const id of ['long-sword',...pieces,'oversized-rod','chain-vest','tear'])give(id)
  snap('ready','Hai mảnh trên tay','Sparring Glove và Giant’s Belt ghép thành Titanheart.',1120)
  snap('recipes','Mở bảng ghép 8×8','Chọn Sparring Glove và Giant’s Belt, xem kết quả rồi xác nhận Ghép vào tay.',4250)
  const c=m.craft(...pieces)
  snap('craft','Ghép · Titanheart','Hai mảnh nhập thành một lá. Món mới về tay, chưa đeo.',2350)
  shots.at(-1).motion={kind:'craft',materials:pieces,indices:[1,2],count:6}
  snap('choose','Chọn tướng đeo','Chạm lá Titanheart trên tay, rồi chọn Lirien.',1320)
  m.equip(c.cid,'lirien')
  snap('equip','Đeo · Lirien','Titanheart trượt sau thẻ Lirien và khớp vào ô thứ nhất. Máu tối đa tăng từ 330 lên 530.',2550)
  shots.at(-1).motion={kind:'equip',hero:'lirien',slot:0,index:4,count:5}
  snap('wearing','Chọn trang bị','Chạm Titanheart bên cạnh Lirien để xem món đang đeo.',900)
  snap('returnMenu','Xem trước khi tháo','Kiểm tra Máu tối đa, Chí mạng và số lá trên tay rồi chọn Tháo về tay.',3210)
  const n=withoutGear(m,'lirien',0)
  snap('remove','Tháo · Trả về tay','Bản thử trả nguyên Titanheart về tay. Máu tối đa của Lirien trở lại 330.',2450)
  Object.assign(shots.at(-1),{state:structuredClone(n.s),motion:{kind:'remove',hero:'lirien',slot:0,count:5,index:4}})
  return {m,shots}
 }
 if(key==='proc'){
   for(const id of ['mat_na_liandry','bua_lam'])m.equip(give(id).cid,'lirien')
   snap('worn','Lirien đeo hai món','Hai ô cạnh trái là Duskveil và Wellspring. Chạm từng món để xem nội tại.',2200)
   cast('lirien.q',target)
   snap('shards','Duskveil đặt Tro Tàn','Shard Bolt để lại cả Lăng Kính và Tro Tàn. Huy hiệu đỏ mang hình món đồ gây hiệu ứng.',3100)
   s.turn='B';emit(m.w,{type:'standby',side:'B'})
   snap('ashes','Tro Tàn gây sát thương','Đến pha Chuẩn bị của đối phương, Tro Tàn gây sát thương phép dựa trên máu tối đa của Sangrath.',2300)
   const ash=unit(target).statuses.find(v=>v.id==='item.mat_na_liandry.ashes')
   if(ash)ash.turns--
   s.turn='A';m.refresh()
   snap('blue','Wellspring hồi mana','Hồi 15 mana ở pha Chuẩn bị. Trong lần thử này, Wellspring còn tạo một lá chiêu Tạm miễn phí.',3200)
   return {m,shots}
 }
 function shot(){cast('sylvaren.q',target);snap('arrow','Dấu tên nằm dưới ô','Thornshot ghim vào ô giữa. Sangrath chưa mất máu.')}
 function prism(){cast('lirien.q',target);snap('shards','Lăng Kính nằm trên tướng','Mỗi mảnh gây sát thương thêm một tầng lên Sangrath. Số trên huy hiệu là số tầng.',2450)}
 function move(){m.swap();snap('swap','Sangrath đổi chỗ với Pyrra',key==='slot'?'Dấu tên vẫn ở ô giữa. Pyrra vừa bước vào ô có bẫy.':key==='unit'?'Lăng Kính đi theo Sangrath sang phải. Pyrra không nhận tầng nào.':'Lăng Kính đi theo Sangrath. Dấu tên ở lại dưới chân Pyrra.',2400)}
 function detonate(){m.explode();snap('detonate','Đến pha Chuẩn bị','Pyrra đang đứng trong ô nên trúng đợt tên. Dấu trên ô biến mất.',2250)}
 function mountain(){cast('orrund.r');snap('mountain','Landslide thay Mountain Core','Một huy hiệu cho cả phe. Giáp từ Mountain Core tăng gấp ba trong hai lượt của mình. Hai tướng kề vẫn được gấp đôi.',2700)}
 function sanctuary(){cast('sanctuary');snap('sanctuary','Thánh Địa phủ đồng minh','Huy hiệu phép nằm cạnh hào quang của Orrund. Chạm từng biểu tượng để xem hiệu lực.',2150)}
 function cc(id,label,note){cast(id,target);snap(id,label,note,1650)}
 snap('start',key==='gear'?'Chạm tướng để xem chỉ số':'Mountain Core đang hoạt động',key==='gear'?'Chọn tướng để xem chiêu và đổi trang bị. Chạm mảnh để mở bảng ghép 8×8.':'Chạm huy hiệu bên trái để xem giáp Orrund cấp cho từng đồng minh.',1250)
 if(key==='all'||key==='slot')shot()
 if(key==='all'||key==='unit')prism()
 if(['all','slot','unit'].includes(key))move()
 if(key==='slot'||key==='all')detonate()
 if(key==='aura'||key==='all'){mountain();sanctuary()}
 if(key==='card'){
   cc('silence','Câm Lặng','Sangrath không thể tung chiêu. Biểu tượng viền đỏ nằm trên thẻ tướng.')
   cc('root','Xích Chân','Sangrath không thể đánh thường. Số nhỏ biểu thị lượt hiệu lực.')
   cc('frost','Băng Giá','Đòn đánh giảm 15% sát thương và chiêu giảm 8%.')
   cc('blind','Bốn hiệu ứng trên một tướng','Hai huy hiệu đầu và nút +2. Chạm +2 để đọc cả bốn hiệu ứng.',3300)
 }
 if(key==='gear')for(const id of ['long-sword','glove','oversized-rod','giants-belt','chain-vest','tear'])give(id)
 return {m,shots}
}
// UX experiment for the loadout-only sandbox. No match action, network call, or rules change.
// Recreate the full-health preview, so even conditional equipment bonuses can be compared.
export function withoutGear(m,hero,slot){
 const next=arena(),removed=m.unit(hero)?.items[slot]
 if(!removed)throw Error('Ô trống')
 for(const id of squads.A){
  m.unit(id).items.forEach((item,i)=>{
   if(id!==hero||i!==slot)next.equip(next.give(item).cid,id)
  })
 }
 for(const card of m.a.hand)next.give(card.itemId)
 next.give(removed)
 next.a.actsThisTurn=m.a.actsThisTurn
 next.a.mana=m.a.mana
 next.refreshArmor()
 next.s.log=[...m.s.log,m.name(hero)+' trả trang bị về tay']
 return next
}

// Work on independent worlds until the player confirms. Other replay state stays untouched.
export function previewGear(m,hero,{slot,hand}){
 if(slot!=null)return withoutGear(m,hero,slot)
 if(!m.a.hand[hand]||m.unit(hero).items.length>=m.slots)return null
 const next=copyGear(m.s)
 next.equip(next.a.hand[hand].cid,hero)
 next.refreshArmor()
 return next
}
export function copyGear(state){
 const next=arena()
 for(const id of squads.A){
   const current=state.units.find(u=>u.side==='A'&&u.heroId===id)
   for(const item of current?.items||[])next.equip(next.give(item).cid,id)
 }
 for(const c of state.players.A.hand)if(c.kind==='item')next.give(c.itemId)
 next.refreshArmor()
 next.a.actsThisTurn=state.players.A.actsThisTurn
 next.a.mana=state.players.A.mana
 next.s.log=[...state.log]
 return next
}
export function heroSample(){
 const m=arena()
 m.equip(m.give('tim_khong_than').cid,'lirien')
 for(const item of ['mat_na_liandry','bua_lam','long-sword','glove','giants-belt'])m.give(item)
 return m
}
