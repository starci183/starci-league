import {bar,types} from './vitals.js'
import {dealDamage,swapLanes} from '../../../packages/shared/src/engine/combat.ts'
const node=(parent,tag,cls,text)=>{
 const e=document.createElement(tag)
 e.className=cls
 if(text!=null)e.textContent=text
 parent.append(e);return e
}
const btn=(p,c,t,action)=>{
 const b=node(p,'button',c,t);b.type='button';b.onclick=action;return b
}
export function createHealthLab(stage,m){
 const hero=m.unit('lirien'),original=structuredClone(m.s)
 const row=node(stage.parentNode,'section','fx-life')
 const display=node(row,'div','fx-life-display')
 node(display,'h3','','Lirien')
 const total=node(display,'div','fx-read')
 const strip=node(display,'div','fx-track')
 const legend=node(display,'div','fx-legend')
 const controls=node(row,'div','fx-controls')
 const report=node(row,'div','fx-report')
 report.setAttribute('aria-live','polite')
 const add=node(controls,'div','fx-options'),hit=node(controls,'div','fx-options')
 let last=0
 function paint(message,loss=false){
   const b=bar(hero),current=b.hp+b.shield,cap=Math.max(b.cap,loss?last:0)
   total.textContent=b.hp+' / '+b.max+(b.shield?'  + '+b.shield+' khiên':'')
   strip.replaceChildren();legend.replaceChildren()
   const segment=(n,color,cls='')=>{
    const v=node(strip,'span',cls);v.style.width=100*n/cap+'%';v.style.backgroundColor=color
    return v
   }
   segment(b.hp,'#43bf8c')
   for(const p of b.parts){
     segment(p.amount,p.color)
     node(legend,'span','',p.name+' '+p.amount).style.color=p.color
   }
   if(loss&&current<last)segment(last-current,'#ed765c','fx-loss')
   for(let i=100;i<cap;i+=100)node(strip,'i','').style.left=100*i/cap+'%'
   if(loss&&cap>b.cap){
    const tail=strip.querySelector('.fx-loss')
    if(tail)tail.onanimationend=()=>{if(tail.isConnected)paint(message)}
   }
   last=current
   report.textContent=message
   for(const b of controls.querySelectorAll('button'))b.disabled=!hero.hp
 }
 function reset(){
   if(!hero.hp){
    const prior=structuredClone(original)
    for(const u of m.s.units)Object.assign(u,prior.units.find(p=>p.uid===u.uid),{lane:u.lane})
    Object.assign(m.a,prior.players.A)
   }
   Object.assign(hero,{hp:440,shield:60,shieldMagic:100,shieldPhysical:80})
   paint('Mỗi vạch là 100 điểm. Đòn thử gây 150 sát thương sau giảm trừ.')
 }
 for(const [key,name] of types)btn(add,'','+60 '+name.toLowerCase(),()=>{
    hero[key]=(hero[key]||0)+60;paint(name+' +60')
 })
 for(const [kind,label,key] of [['physical','Vật lý','shieldPhysical'],['magic','Phép','shieldMagic'],['true','Chuẩn',null]]){
  btn(hit,'','Nhận đòn '+label.toLowerCase(),()=>{
    const before={...hero}
    const raw=150*(1+(kind==='physical'?hero.base.armor:kind==='magic'?hero.base.mr:0)/100)
    dealDamage(m.w,null,hero,raw,kind,null)
    const summary=[key,'shield','hp'].filter(k=>k&&before[k]>hero[k]).map(k=>(types.find(t=>t[0]===k)?.[1]||'Máu')+' −'+(before[k]-hero[k]))
    paint(label+' · '+summary.join(' → '),true)
  })
 }
 btn(row,'fx-restart','Hồi lại',reset)
 reset()
 return {remove:()=>row.remove(),swap:()=>swapLanes(m.w,hero,m.unit('sylvaren'))}
}
