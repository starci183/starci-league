import {details,stats,statNames,value,fmt} from './hero-details.js'
import {previewGear} from './effects-model.js'
import {bar} from './vitals.js'
const make=(root,tag,cls,txt)=>{
 const e=document.createElement(tag)
 if(cls)e.className=cls
 if(txt!=null)e.textContent=txt
 root.append(e)
 return e
}
export function createSheet({art,rows,slices}){
 const box=make(document.body,'dialog','hero-sheet')
 box.setAttribute('aria-labelledby','unit-title')
 for(const [id,v] of Object.entries(slices)){
  box.style.setProperty('--hs-'+id,'url('+art['smith-'+id]+')')
  if(v.insets){const {top,right,bottom,left}=v.insets;box.style.setProperty('--hs-'+id+'-cut',[top,right,bottom,left].join(' '))}
 }
 const button=(root,title,cls,act)=>{
  const b=make(root,'button',cls,title);b.type='button';b.onclick=act
  return b
 }
 const img=(root,k,cls)=>{const a=make(root,'img',cls);a.src=art[k];a.alt='';a.draggable=false;return a}
 const close=()=>box.close()
 box.addEventListener('click',e=>{
  if(e.target!==box)return
  const r=box.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()
 })
 box.style.setProperty('--hs-stats','url('+art['smith-stats']+')')
 // The initial screen, skill details and equipment preview share a single fixed space.
 let back=null
 box.addEventListener('cancel',e=>{if(back){e.preventDefault();back()}})
 function fit(){
   if(!box.open)return
   const body=box.querySelector('.hs-interior')
   const panel=body.querySelector('.hs-editor:not([hidden]),.hs-skills:not([hidden])')
   body.classList.remove('hs-compact','hs-roomy','hs-tight')
   for(const cls of ['hs-compact','hs-roomy','hs-tight']){
    if(panel.scrollHeight<=panel.clientHeight+1)break
    body.classList.add(cls)
   }
 }
 new ResizeObserver(fit).observe(box)
 function open({world,unit:u,model,submit,initialSlot=null,initialSkill=1,sandbox=false,origin}){
  const id=u.heroId,read=details(world,u),mine=u.side==='A'
  const editable=mine&&u.hp>0&&!u.token&&model&&submit,worn=u.items||[]
  const base=read.stats
  back=null
  box.replaceChildren()
  const body=make(box,'div','hs-interior')
  const dismiss=button(box,'×','hs-dismiss',close)
  dismiss.setAttribute('aria-label','Đóng thông tin tướng')
  const portrait=make(body,'div','hs-portrait')
  img(portrait,'splash-'+id,'hs-cover')
  const identity=make(body,'div','hs-identity')
  const title=make(identity,'h2','',read.name)
  title.id='unit-title';title.tabIndex=-1
  make(identity,'small','hs-team',mine?'Phe bạn':'Đối phương')
  make(identity,'span','hs-role',read.role+' · '+read.type)
  const hp=bar(u),track=make(identity,'div','hs-track')
  const meter=make(track,'div','hs-hp')
  const fill=make(meter,'span')
  fill.style.width=(hp.hp/hp.cap*100)+'%'
  if(!mine)fill.style.background='#d75554'
  if(hp.parts.length){
   const key=make(track,'div','hs-legend')
   for(const p of hp.parts){
    const shield=make(meter,'span')
    shield.style.width=p.amount/hp.cap*100+'%'
    shield.style.background=p.color
    make(key,'small','',p.name+' '+fmt(p.amount)).style.color=p.color
   }
  }
  for(const x of hp.ticks)make(meter,'i').style.left=x*100+'%'
  make(meter,'b','',fmt(u.hp)+' / '+fmt(u.base.maxHp)+(hp.shield?' +'+fmt(hp.shield):''))
  const facts=make(body,'div','hs-facts')
  const statValues={}
  const order=['ad','ap','armor','mr','attackSpeed','crit','shield','maxHp']
  order.forEach((k,i)=>{
   if(k==='shield')return
   const line=make(facts,'div','hs-stat')
   const icon=make(line,'i')
   icon.setAttribute('aria-hidden','true')
   icon.style.backgroundPosition=(i%4*100/3)+'% '+(i<4?0:100)+'%'
   make(line,'span','',statNames[k])
   statValues[k]=make(line,'strong','',value(k,base[k]))
  })
  if(read.armorParts.length){
   const breakdown=make(facts,'div','hs-breakdown')
   const parts=read.armorParts
   for(const part of parts)if(part.icon&&art[part.icon])img(breakdown,part.icon,'hs-source')
   const sum=parts.map((p,i)=>(i?(p.amount<0?' − ':' + '):'')+fmt(Math.abs(p.amount))+' '+(p.icon?'từ Orrund ('+p.label+')':p.label)).join('')
   make(breakdown,'span','','Giáp '+fmt(base.armor)+' = '+sum)
  }
  const equipment=make(body,'section','hs-equipment')
  if(read.statuses.length)make(equipment,'small','hs-states',read.statuses.join(' · '))
  make(equipment,'h3','hs-label','Đang đeo')
  const slots=make(equipment,'div','hs-slots')
  const skills=make(body,'section','hs-skills')
  const choices=make(skills,'div','hs-choices')
  const text=make(skills,'div','hs-description')
  text.setAttribute('aria-live','polite')
  const editor=make(body,'section','hs-editor')
  const toolbar=make(editor,'div','hs-toolbar')
  const hand=make(editor,'div','hs-items')
  const feedback=make(editor,'div','hs-feedback')
  feedback.setAttribute('aria-live','polite')
  const actions=make(editor,'div','hs-actions')
  const buttons=[]
  let skill=initialSkill
  function showSkill(i){
   skill=i
   const a=read.abilities[i]
   buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)))
   text.replaceChildren()
   const head=make(text,'div','hs-name')
   make(head,'h4','',a.name)
   make(head,'span','',a.speed+(a.cost==null?'':' · '+a.cost+' mana'))
   make(text,'p','hs-when',a.when+'.')
   make(text,'p','',a.effect)
   if(a.summary)make(text,'p','hs-total',a.summary)
   fit()
  }
  read.abilities.forEach((a,i)=>{
   const b=button(choices,'','hs-ability',()=>showSkill(i))
   b.setAttribute('aria-label',a.slot+' · '+a.name);b.title=a.name
   const icon=make(b,'span','hs-art');img(icon,a.id)
   make(b,'b','hs-key',a.slot)
   buttons.push(b)
  })
  showSkill(initialSkill)
  function clear(){
   back=null
   skills.hidden=false;editor.hidden=true
   for(const b of slots.querySelectorAll('button'))b.setAttribute('aria-pressed','false')
   for(const v of Object.values(statValues))v.className=''
   for(const el of [toolbar,hand,feedback,actions])el.replaceChildren()
  }
  function startEdit(active,title){
   clear()
   back=()=>{clear();fit();active.focus({preventScroll:true})}
   active.setAttribute('aria-pressed','true')
   skills.hidden=true;editor.hidden=false
   make(toolbar,'h3','',title)
   button(toolbar,editable?'Hủy':'Quay lại','hs-back',back)
  }
  function showItem(item,index,from,active){
   actions.replaceChildren();feedback.replaceChildren()
   for(const b of hand.children)b.setAttribute('aria-pressed',String(b===active))
   for(const v of Object.values(statValues))v.className=''
   const row=rows[item]
   const head=make(feedback,'div','hs-name')
   make(head,'h4','',row.name)
   make(head,'span','',row.stats==='—'?'Nội tại':row.stats.replace(/\bAP\b/g,'Sức mạnh phép thuật').replace(/\bAD\b/g,'Sức mạnh công kích'))
   if(row.txt&&!row.txt.startsWith('Không có nội tại'))make(feedback,'p','hs-rule',row.txt)
   if(!editable){fit();return}
   const wear=from==='hand'
   const next=model.preview?model.preview(id,{[from]:index}):previewGear(model,id,{[from]:index})
   if(!next){make(feedback,'p','hs-down','Không thể đổi trang bị lúc này.');return}
   const newUnit=next.unit(id)
   const preview=details(next.w,newUnit)
   const before=sandbox?stats(model.w,model.unit(id)):base,after=preview.stats
   const changes=make(feedback,'div','hs-changes')
   for(const [k,label] of Object.entries(statNames)){
    if(Math.abs(before[k]-after[k])<.00001)continue
    const color=after[k]>before[k]?'hs-up':'hs-down'
    if(statValues[k])statValues[k].className=color
    make(changes,'span',color,label+' '+value(k,before[k])+' → '+value(k,after[k]))
   }
   const a=read.abilities[skill],summary=preview.abilities[skill].summary
   if(summary&&a.summary!==summary)make(feedback,'p','hs-total',a.name+' · '+summary)
   if(!wear&&next.a.hand.length>6)make(feedback,'p','hs-down','Vượt giới hạn tay. Cần bỏ bớt bài cuối lượt.')
   if(!wear&&worn.filter(k=>k===item).length>1)make(feedback,'p','','Bản còn lại vẫn giữ nội tại.')
   const commit=button(actions,wear?'Đeo cho '+read.name:'Tháo về tay','hs-primary',()=>{
     commit.disabled=true
     close()
     submit({next,hero:id,wear,hand:wear?index:null,slot:wear?newUnit.items.length-1:index,id:item})
   })
   fit()
  }
  worn.forEach((item,i)=>{
   const b=button(slots,'','hs-worn',()=>{
    if(b.getAttribute('aria-pressed')==='true')return back()
    startEdit(b,'Đang đeo')
    showItem(item,i,'slot',b)
   })
   const name=rows[item].name
   b.title=name;b.setAttribute('aria-label','Đang đeo '+name)
   img(b,item)
   if(worn.length===1)make(b,'span','',name)
  })
  if(!worn.length)make(slots,'span','hs-empty','Chưa có trang bị')
  if(editable&&worn.length<model.slots){
   const add=button(slots,'+','hs-add',()=>{
    if(add.getAttribute('aria-pressed')==='true')return back()
    startEdit(add,sandbox?'Đeo thử':'Chọn trang bị')
    model.a.hand.forEach((c,i)=>{
     if(c.kind!=='item')return
     const b=button(hand,'','hs-object',()=>showItem(c.itemId,i,'hand',b))
     b.title=rows[c.itemId].name;b.setAttribute('aria-label',b.title)
     img(b,c.itemId)
    })
    if(!hand.children.length)make(feedback,'p','','Chưa có trang bị trên tay.')
    else hand.firstElementChild.click()
   })
   add.title='Đeo trang bị';add.setAttribute('aria-label',add.title)
  }
  clear()
  box.style.setProperty('--from-x',origin?(origin.x-innerWidth/2)*.27+'px':'0px')
  box.style.setProperty('--from-y',origin?(origin.y-innerHeight/2)*.27+'px':'12px')
  if(!box.open)box.showModal()
  title.focus({preventScroll:true})
  fit()
  if(initialSlot!=null&&worn[initialSlot])slots.children[initialSlot].click()
 }
 return {open,close,get visible(){return box.open}}
}
