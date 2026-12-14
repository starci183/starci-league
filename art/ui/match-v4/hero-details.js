import {attackSpeedOf,critChanceOf,totalShield,getHero} from '../../../packages/shared/src/engine/index.ts'
import {bonusAd} from '../../../packages/shared/src/content/heroes/sangrath.ts'
import {BALANCE} from '../../../packages/shared/src/content/balance.ts'
import {skills} from './skill-book.js'
export const fmt=n=>Number(n.toFixed(2)).toLocaleString('vi-VN')
const roles={marksman:'Xạ thủ',fighter:'Đấu sĩ',tank:'Đỡ đòn',mage:'Pháp sư',support:'Hỗ trợ',assassin:'Sát thủ'}
export const statNames={maxHp:'Máu tối đa',shield:'Khiên hiện tại',ad:'Sức mạnh công kích',ap:'Sức mạnh phép thuật',armor:'Giáp',mr:'Kháng phép',attackSpeed:'Tốc độ đánh',crit:'Tỉ lệ chí mạng'}
export const value=(k,x)=>k==='crit'?fmt(x*100)+'%':k==='attackSpeed'?fmt(x)+'×':fmt(x)
export function stats(world,u){
 const b=u.base
 return {maxHp:b.maxHp,shield:totalShield(u),ad:b.ad+(u.heroId==='sangrath'?bonusAd(u):0),ap:b.ap,armor:b.armor,mr:b.mr,attackSpeed:attackSpeedOf(world,u),crit:critChanceOf(world,u)}
}
function summary(u,s,n){
 const b=BALANCE[u.heroId],ad=s.ad,ap=s.ap
 const ar=s.armor-(u.stacks['orrund.auraArmor']||0),core=b.p1+b.p3*ar
 const amount=x=>fmt(x)+' sát thương cơ bản'
 switch(u.heroId){
  case 'lirien':return ['+'+b.p1+' sát thương phép mỗi dấu',fmt(b.q2+b.q3*ap)+' × '+b.q1+' mảnh · '+fmt((b.q2+b.q3*ap)*b.q1)+' sát thương cơ bản',fmt((1-b.e1)*100)+'% sát thương bị chặn',amount(b.r1+b.r2*ap)+' + '+b.r3+' mỗi dấu'][n]
  case 'sylvaren':return ['Dấu Tên ×'+fmt(b.p1),fmt((b.q1+b.q2*ad)*b.p1)+' sát thương mỗi dấu, gồm nội tại',fmt(b.e1*100)+'% sát thương chuyển sang đồng minh',fmt((b.r1+b.r2*ad)*b.p1)+' sát thương mỗi dấu, gồm nội tại'][n]
  case 'orrund':return ['+'+fmt(core)+' Giáp · +'+fmt(core*b.p2)+' cho ô kề','+'+fmt(b.q2*ar)+' Giáp riêng',fmt(b.e1+b.e2*ar)+' sát thương được chặn','+'+fmt(core*b.r2)+' Giáp · +'+fmt(core*b.p2*b.r2)+' cho ô kề'][n]
  case 'brannoch':return ['Đà hiện tại · '+fmt(u.stacks['brannoch.momentum']||0),amount(b.q1+b.q2*ad),amount(b.e1+b.e2*ad),amount(b.r1+b.r2*ad)+' + '+b.r4+' mỗi Đà'][n]
  case 'sangrath':return ['Công hiện tại · '+fmt(ad),amount(b.q2+b.q3*ad)+' + Máu đã trả','Trả '+fmt(b.e1*100)+'% Máu hiện tại','Trả '+fmt(b.r1*100)+'% Máu hiện tại'][n]
  case 'pyrra':return ['Tốc đánh hiện tại · '+fmt(s.attackSpeed)+'×',amount(b.q1+b.q2*ad),'Phản '+fmt(b.e2*100)+'% sát thương gốc',amount(b.r1+b.r2*ad)+' + phần Máu địch đã mất'][n]
 }
}
export function details(world,u){
 const h=getHero(world.host,u.heroId),s=stats(world,u)
 const statuses=(u.statuses||[]).filter(v=>!world.host.statuses.get(v.id)?.hidden).map(v=>{
  const status=world.host.statuses.get(v.id)
  return (status?.name||v.id)+(status?.permanent?'':' · '+v.turns+' lượt')
 })
 if(u.stacks['lirien.prism'])statuses.push('Lăng Kính ×'+u.stacks['lirien.prism'])
 // The engine already includes aura and pull in armor. Read the snapshotted contributions.
 const armorParts=[]
 const bonus=u.stacks['orrund.auraArmor']||0
 if(bonus){
  const native=h.stats.armor
  armorParts.push({label:'gốc',amount:native})
  const other=s.armor-bonus-native
  if(Math.abs(other)>1e-6)armorParts.push({label:'khác',amount:other})
  for(const [key,slot,i] of [['coreShown','p',0],['landslideShown','r',3],['pullShown','q',1]]){
   const amount=u.stacks['orrund.'+key]
   if(amount)armorParts.push({label:skills.orrund[i][0],icon:'orrund.'+slot,amount})
  }
 }
 return {name:h.name,role:roles[h.role],type:h.damageType==='physical'?'Vật lý':'Phép',stats:s,statuses,armorParts,
  abilities:skills[u.heroId].map(([name,when,effect],i)=>{
   const slot='PQER'[i],key=slot.toLowerCase(),skill=h.skills[slot]
   const cost=!i?null:typeof skill.cost==='number'?skill.cost:BALANCE[h.id][key+'0']
   return {slot,id:h.id+'.'+key,name,when,effect,cost,
    speed:!i?'Nội tại':skill.speed==='quick'?'Nhanh':'Thường',summary:summary(u,s,i)}
  })}
}
