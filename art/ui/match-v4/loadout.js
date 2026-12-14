import {withoutGear,squads,pieces} from './effects-model.js'
const $=id=>document.getElementById(id)
const stats={maxHp:'Máu tối đa',crit:'Chí mạng',ad:'Công',ap:'Phép',armor:'Giáp',mr:'Kháng',attackSpeed:'Tốc Đánh'}
const fmt=(x,id)=>['crit','attackSpeed'].includes(id)?Math.round(100*x)+'%':Number(x.toFixed(1)).toLocaleString('vi-VN')
export function loadout({m,hero,slot,hand,rows,change,submit}){
 const u=m.unit(hero),id=hand!=null?m.a.hand[hand]?.itemId:u.items[slot],wear=hand!=null
 const n=m.a.hand.length
 function el(root,tag,txt,cls){
  const p=document.createElement(tag)
  if(txt)p.textContent=txt
  if(cls)p.className=cls
  root.append(p);return p
 }
 for(let area of ['owners','sockets','bag','preview','compare'])$(area).replaceChildren()
 function icon(root,img,name,active,onClick,cls=''){
  const b=el($(root),'button',null,cls)
  b.title=name;b.setAttribute('aria-label',name);b.setAttribute('aria-pressed',String(active))
  const frame=el(b,'span',null,'token')
  if(img){const a=el(frame,'img');a.src=window.DATA.art[img];a.alt=''}
  else frame.textContent='+'
  b.onclick=onClick
  if(!onClick)b.disabled=true
  return b
 }
 for(const key of squads.A){
  const h=m.unit(key)
  const b=icon('owners',key,m.name(key),key===hero,()=>change(key,hand==null&&h.items.length?0:null,hand),'champ')
  el(b,'strong',m.name(key));el(b,'small',h.items.length+' / '+m.slots)
 }
 $('owner').textContent='Trang bị của '+m.name(hero)
 for(let i=0;i<m.slots;i++){
  const v=u.items[i];icon('sockets',v,v?rows[v].name:'Ô trống',slot===i&&!wear,v?()=>change(hero,i,null):null)
 }
 $('cap').textContent='Tay '+n+' / 6'
 for(let i=0;i<Math.max(6,n);i++){
  const v=m.a.hand[i]?.itemId
  icon('bag',v,v?rows[v].name:'Ô trống',i===hand,v?()=>change(hero,null,i):null,i===n&&id&&!wear?'destination':'')
 }
 $('operation').textContent=wear?'Đeo trang bị':id?'Tháo trang bị':'Trang bị'
 $('decide').hidden=!id
 $('applyGear').textContent=wear?'Đeo cho '+m.name(hero):'Tháo về tay'
 const blocked=wear&&u.items.length>=m.slots
 $('applyGear').disabled=blocked
 $('cancelGear').onclick=()=>change(hero,null,null)
 const pic=el($('preview'),'div',null,'pedestal'+(pieces.includes(id)?' simple':'')),art=el(pic,'img');art.alt='';art.src=window.DATA.art[id||hero]
 el($('preview'),'h3',id?rows[id].name:m.name(hero))
 if(!id){
  $('explain').textContent=u.items.length?'Chọn một món đang đeo để tháo hoặc chọn lá trên tay để đeo.':'Chọn một lá Đồ trên tay để xem chỉ số sau khi đeo.'
  return
 }
 el($('preview'),'p',m.name(hero)+' · '+(rows[id].stats==='—'?'Nội tại':rows[id].stats))
 if(blocked){$('explain').textContent='Đã đủ 3 món. Chọn món muốn tháo trước.';return}
 const next=wear?null:withoutGear(m,hero,slot)
 const before=u.base,after=wear?{...before}:next.unit(hero).base
 if(wear)for(const [key,value] of Object.entries(m.item(id).stats||{}))after[key]=(before[key]??(key==='attackSpeed'?1:0))+value
 function compare(k,l,r,cls){
  const row=el($('compare'),'div')
  for(const [txt,css] of [[k,''],[l,''],['→','arrow'],[r,cls]])el(row,'span',txt,css)
 }
 for(const [k,label] of Object.entries(stats)){
  const base=k==='attackSpeed'?1:0,old=before[k]??base,v=after[k]??base
  if(Math.abs(old-v)>.0001)compare(label,fmt(old,k),fmt(v,k),v>old?'good':'loss')
 }
 compare('Bài trên tay',n+' / 6',(n+(wear?-1:1))+' / 6',!wear&&n>=6?'loss':'good')
 $('explain').textContent=wear?'Lá rời tay và chiếm 1 ô trang bị.':(n>=6?'Tay vượt 6 lá. Cần bỏ bớt ở cuối lượt. ':'')+'Trả nguyên món về tay. '+(u.items.filter(i=>i===id).length>1?'Bản còn lại vẫn giữ nội tại.':'Món này ngừng có hiệu lực.')
 $('applyGear').onclick=()=>submit({next,wear,hero,hand,id})
}
