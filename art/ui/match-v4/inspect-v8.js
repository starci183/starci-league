import {details,statNames,value,fmt} from './hero-details.js'
import {bar} from './vitals.js'
import {RULES} from '../../../packages/shared/src/engine/index.ts'

export const designs={a:'Ba cột',b:'Tướng ở giữa',c:'Theo lượt',d:'Ánh trăng'}
export function forUnit(groups,u){
 const owners={hero:u.uid,field:u.side,slot:u.side+'-'+u.lane}
 return groups.filter(g=>g.owner===owners[g.scope]).flatMap(g=>g.items.map(r=>({...r,scope:g.scope})))
}
export function sections(items,mode,lane){
 const slot='Ô '+(lane+1)
 if(mode!=='c')return [['hero','Tướng'],['slot',slot],['field','Sân']].map(([k,label])=>[label,items.filter(r=>r.scope===k)])
 // Place each record exactly once. Control takes priority over expiry.
 const bucket=r=>r.scope==='hero'&&['status-silence','status-root','status-blind'].includes(r.icon)?0:r.turns===1?1:2
 return ['Đang cản trở','Còn 1 lượt','Còn lại'].map((label,i)=>[label,items.filter(r=>bucket(r)===i)])
}
const make=(p,tag,cls,txt)=>{
 const e=document.createElement(tag);e.className=cls
 if(txt!=null)e.textContent=txt
 p.append(e);return e
}
function button(p,cls,label,fn,txt){
 const b=make(p,'button',cls,txt)
 b.type='button';b.setAttribute('aria-label',label);b.onclick=fn;return b
}
export function castBarrier(world,u,records){
 const active=u.statuses.find(s=>world.host.statuses.get(s.id)?.blocksSkills)
 return active&&records.find(r=>r.scope==='hero'&&r.statusId===active.id&&r.owner===u.uid)
}
const brief={
 'lirien.p':'Sau mỗi lần chiêu gây sát thương, địch còn sống chịu thêm 2 sát thương phép mỗi dấu, rồi nhận 1 dấu nếu còn sống. Dấu không giới hạn, mất khi bị hạ.',
 'lirien.q':'Bắn 3 mảnh vào 1 tướng địch. Mỗi mảnh gây 36 + 15% Phép, rồi tính Lăng Kính. Dừng khi địch bị hạ.',
 'lirien.e':'Khi chiêu địch chỉ nhắm 1 đồng minh, chặn 33% sát thương. Sau khi chiêu kết thúc, trả phần đã chặn thành 3 lần sát thương phép lên người tung chiêu.',
 'lirien.r':'Mỗi tướng địch chịu 95 + 60% Phép sát thương phép, cộng 15 mỗi dấu Lăng Kính trên chính mục tiêu đó.',
 mat_na_liandry:'Chiêu gây sát thương lên địch đặt Tro Tàn 2 lượt, tính riêng từng người đeo. Mỗi pha Chuẩn bị của địch, mỗi dấu gây sát thương phép bằng 3% máu tối đa, kể cả khi người đeo đã chết.',
 bua_lam:'Pha Chuẩn bị, đội hồi 15 mana. Có 25% nhận 1 lá Q hoặc E và 10% nhận 1 lá R của người đeo. Các lá này miễn phí.',
 tim_khong_than:'Lần chí mạng đầu tiên mỗi lượt tăng vĩnh viễn 20 máu tối đa và hồi 20 máu.'
}
export function createReview({art,rows},info=false){
 const box=make(document.body,'dialog','hero-review')
 box.setAttribute('aria-labelledby','review-title')
 const img=(p,id,cls='')=>{const e=make(p,'img',cls);e.alt='';e.draggable=false;e.src=art[id];return e}
 let last=null,mode='a'
 const close=()=>{if(box.open)box.close()}
 box.onclick=e=>{
   if(e.target!==box)return
   const r=box.getBoundingClientRect()
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
 }
 function open({world,u,groups,origin,highlight,variant='a',onChange,initialSlot,model,submit}){
   last={world,u,groups,origin,highlight,variant,onChange,initialSlot}
   mode=variant
   const data=details(world,u),health=bar(u),records=forUnit(groups,u)
   const barrier=info&&castBarrier(world,u,records)
   const controls=[]
   box.replaceChildren();box.dataset.mode=variant
   const layout=make(box,'div','xr-layout')
   const portrait=make(layout,'div','xr-picture')
   portrait.dataset.hero=u.heroId
   const wide=mode==='d'&&art['observatory-'+u.heroId]
   img(portrait,(wide?'observatory-':'splash-')+u.heroId,wide?'banner':'')
   const bio=make(layout,'div','xr-bio')
   const title=make(bio,'h2','',data.name)
   title.id='review-title';title.tabIndex=-1
   make(bio,'small','',mode==='d'?data.role+' · Ô '+(u.lane+1):data.role+' · '+(u.side==='A'?'Phe bạn':'Đối phương'))
   const hp=make(bio,'div','xr-track')
   function seg(n,color){
     const v=make(hp,'span','')
     v.style.width=100*n/health.cap+'%';v.style.backgroundColor=color
   }
   seg(health.hp,u.side==='A'?'#3b9d58':'#c53444')
   for(const p of health.parts)seg(p.amount,p.color)
   for(const x of health.ticks)make(hp,'i','').style.left=x*100+'%'
   make(hp,'b','',fmt(health.hp)+' / '+fmt(health.max)+(health.shield?'  +'+fmt(health.shield):''))
   const tags=make(bio,'div','xr-tags')
   for(const p of health.parts)make(tags,'span','',p.name.replace('Khiên ','')+' '+fmt(p.amount)).style.color=p.color
   hp.setAttribute('aria-label','Máu '+hp.textContent+' '+health.parts.map(v=>v.name+' '+v.amount).join(', '))
   const gear=make(layout,'div','xr-gear')
   make(gear,'h3','xr-heading','Trang bị')
   const equipment=make(gear,'div','xr-items')
   const stats=make(layout,'div','xr-stats')
   make(stats,'h3','xr-heading','Chỉ số chiến đấu')
   const lines=make(stats,'div','xr-lines')
   for(const [i,k] of ['ad','ap','armor','mr','attackSpeed','crit',null,'maxHp'].entries()){
    if(!k)continue
    const line=make(lines,'div','xr-line')
    const icon=make(line,'i','');icon.style.backgroundImage='url('+art['smith-stats']+')'
    icon.style.backgroundPosition=i%4*100/3+'% '+(i>=4?100:0)+'%'
    const compact={ad:'Công kích',ap:'Phép thuật'}
    make(line,'span','',info&&compact[k]||statNames[k]);make(line,'strong','',value(k,data.stats[k]))
    if(info&&k==='armor'&&data.armorParts.length===2&&data.armorParts[1].icon){
      const [base,source]=data.armorParts
      const label='+'+fmt(source.amount)+' giáp từ Orrund'
      const b=button(line,'xr-bonus',label,()=>select(b,source.label,'Orrund',
        'Giáp '+fmt(data.stats.armor)+' = '+fmt(base.amount)+' gốc + '+fmt(source.amount)+' từ Orrund.',
        source.icon==='orrund.p'?'Đồng minh kề Orrund nhận gấp đôi Giáp từ nội tại.':''),'+'+fmt(source.amount))
      controls.push(b)
      line.classList.add('with-source')
    }
   }
   if(info&&document.body.classList.contains('moon-kit')&&(!data.armorParts.length||lines.querySelector('.with-source'))){
    const line=make(lines,'div','xr-line')
    make(line,'i','xr-kind')
    make(line,'span','','Đòn đánh')
    make(line,'strong','xr-kind-value',data.type)
   }
   if(data.armorParts.length&&!(info&&lines.querySelector('.with-source'))){
    const parts=data.armorParts
    const line=make(mode==='d'?lines:stats,'div','xr-armor')
    const source=parts.find(p=>p.icon)
    if(source)img(line,source.icon)
    const full='Giáp '+fmt(data.stats.armor)+' = '+parts.map(p=>fmt(p.amount)+' '+(p.icon?'từ Orrund ('+p.label+')':p.label)).join(' + ')
    if(mode==='d'&&source&&parts.length===2){
     const show=()=>select(b,source.label,'Orrund',full,source.icon==='orrund.p'?'Đồng minh ở ô kề nhận gấp đôi Giáp.':'')
     const b=button(line,'xr-bonus',full,show,'+'+fmt(source.amount)+' giáp từ Orrund')
    }else make(line,'span','',full)
   }
   const skill=make(layout,'div','xr-skill')
   make(skill,'h3','xr-heading','Kỹ năng')
   const abilities=make(skill,'div','xr-abilities')
   const reading=make(layout,'div','xr-reading')
   reading.setAttribute('aria-live','polite')
   const effects=make(layout,'div','xr-effects')
   const scopeNames={field:'Sân',hero:'Tướng',slot:'Ô '+(u.lane+1)}
   function select(btn,caption,meta,body,extra){
    for(const el of controls)el.setAttribute('aria-pressed',String(el===btn))
    reading.replaceChildren()
    reading.scrollTop=0
    const head=make(reading,'div','xr-caption')
    make(head,'h4','',caption);make(head,'span','',meta)
    make(reading,'p','',body)
    if(extra)make(reading,'small','',extra)
    reading.classList.remove('changed');void reading.offsetWidth;reading.classList.add('changed')
    fit()
   }
   function tile(parent,icon,label,show){
    const b=button(parent,'xr-tile',label,()=>show(b))
    controls.push(b);img(b,icon)
    return b
   }
   const remove=(b,id,index)=>{
     const next=model.preview(u.heroId,{slot:index})
     if(!next)return
     const after=details(next.w,next.unit(u.heroId)).stats
     const diff=Object.keys(data.stats).filter(k=>data.stats[k]!==after[k]).map(k=>statNames[k]+' '+value(k,data.stats[k])+' → '+value(k,after[k])).join(' · ')
     select(b,rows[id].name,'Đang đeo',diff||'Món này sẽ trở về tay. Tướng mất nội tại của món.')
     const actions=make(reading,'div','xr-actions')
     button(actions,'','Hủy',()=>b.click(),'Hủy')
     button(actions,'xr-confirm','Gỡ về tay',()=>{close();submit({next,slot:index})},'Gỡ về tay')
   }
   const items=(u.items||[]).map((id,i)=>{
    const item=rows[id]
    return tile(equipment,id,item.name,b=>{
      select(b,item.name,info?'Đang đeo':'Trang bị',info&&brief[id]||item.txt,info&&item.stats==='—'?'':item.stats)
      if(model&&u.side==='A'&&u.hp>0)button(reading.querySelector('.xr-caption'),'xr-remove','Gỡ đồ',()=>remove(b,id,i),'Gỡ đồ')
    })
   })
   equipment.setAttribute('role','group')
   equipment.setAttribute('aria-label','Trang bị '+items.length+'/'+RULES.itemSlots)
   for(let i=items.length;i<RULES.itemSlots;i++){
     const empty=make(equipment,'span','xr-vacant')
     empty.setAttribute('role','img')
     empty.setAttribute('aria-label','Ô trang bị '+(i+1)+' trống')
   }
   const casts=data.abilities.map(a=>{
    const simple=mode==='d'&&a.id==='lirien.q'
    const locked=barrier&&a.slot!=='P'
    const cost=a.cost==null?'Nội tại':a.cost+' mana'
    const note=locked?barrier.name+' · '+barrier.turns+' lượt':''
    const body=info&&brief[a.id]||(simple?'Bắn 3 mảnh vào một tướng địch. Mỗi lần gây sát thương kích hoạt Lăng Kính. Dừng khi mục tiêu bị hạ.':a.when+'. '+a.effect)
    const b=tile(abilities,a.id,a.slot+' · '+a.name+(locked?' · '+note:''),b=>select(b,a.name,locked?note:cost,body,locked?[cost,a.summary].filter(Boolean).join(' · '):a.summary))
    if(locked){
      b.classList.add('locked')
      make(b,'span','xr-lock').setAttribute('aria-hidden','true')
    }
    make(b,'b','xr-key',a.slot)
    return b
   })
   let first,blocking
   if(info&&!records.length)layout.classList.add('without-effects')
   for(const [caption,list] of sections(records,mode,u.lane)){
     const slot=make(effects,'section','xr-bank')
     make(slot,'h3','xr-heading',caption)
     const grid=make(slot,'div','xr-grid')
     if(!list.length)make(grid,'span','xr-none','—')
     for(const r of list){
       const time=r.turns==null?'Duy trì':r.turns+' lượt'
       const source=scopeNames[r.scope]+' · '+r.source+(r.stacks?' ×'+r.stacks:'')
       const b=tile(grid,r.icon,r.name+' · '+source+' · '+time,b=>select(b,r.name,time,
         r===barrier?'Không thể dùng Q, E hoặc R. Nội tại vẫn hoạt động.':r.rule,source))
       if(r===barrier){
         blocking=b
         make(b,'span','xr-lock').setAttribute('aria-hidden','true')
       }
       if(r.stacks)make(b,'b','xr-stack','×'+r.stacks)
       if(mode==='d'&&r.scope==='hero'&&['status-silence','status-root','status-blind'].includes(r.icon))b.classList.add('urgent')
       if(mode==='c')make(b,'span','xr-scope',scopeNames[r.scope])
       if(r.id===highlight)first=b
       if(!blocking&&caption==='Đang cản trở')blocking=b
     }
   }
   button(box,'xr-close','Đóng hồ sơ',close,document.body.classList.contains('moon-kit')?'':'×')
   const fx=make(box,'div','xr-flash')
   fx.setAttribute('aria-hidden','true')
   for(const n of [0,1,2,3])make(fx,'i','').style.setProperty('--i',n)
   const x=(origin?.x??innerWidth/2)-innerWidth/2,y=(origin?.y??innerHeight/2)-innerHeight/2
   const gain=info?Math.min(.38,24/Math.max(1,Math.hypot(x,y))):.38
   box.style.setProperty('--x',x*gain+'px');box.style.setProperty('--y',y*gain+'px')
   if(!box.open)box.showModal()
   ;(items[initialSlot]||first||blocking||casts[1]).click()
   title.focus({preventScroll:true})
   function fit(){
    if(info)return
    reading.style.removeProperty('font-size')
    for(const scale of [.94,.88,.82,.77]){
     if(reading.scrollHeight<=reading.clientHeight+1)break
     reading.style.fontSize=scale+'em'
    }
   }
   box.fitText=fit
 }
 new ResizeObserver(()=>{if(box.open)box.fitText?.()}).observe(box)
 box.onkeydown=e=>{
  const k=e.key.toLowerCase()
  if(info){
   if(e.altKey||e.ctrlKey||e.metaKey)return
   const keys='pqer'
   if(k.length===1&&keys.includes(k)){
    const b=box.querySelectorAll('.xr-abilities button')[keys.indexOf(k)]
    e.preventDefault();b?.focus();b?.click()
   }
   return
  }
  if(!e.ctrlKey&&!e.altKey&&!e.metaKey&&designs[k]&&k!==mode){
    e.preventDefault();last.onChange?.(k);open({...last,variant:k})
  }
 }
 return {open,close,get visible(){return box.open}}
}
