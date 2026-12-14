import {CARD_BACKS,DEFAULT_BACK,BOT_BACK,isCardBack} from '../../../packages/shared/src/online.ts'
import {guestToken} from '../../../cocos/assets/scripts/net/identity.ts'
import {chooseAvatar} from './moon-avatar.js'

export async function chooseBack(im,params){
 const token=guestToken()
 const local=location.protocol==='file:'
 const key='starci.league.back.'+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))).map(n=>n.toString(16).padStart(2,'0')).join('')
 const add=(p,k,text='')=>{const n=document.createElement(k);n.textContent=text;p.append(n);return n}
 const picker=add(document.body,'dialog')
 picker.className='back-picker'
 picker.setAttribute('aria-label','Chọn mặt úp')
 const head=add(picker,'header')
 add(head,'h2','Mặt úp')
 const note=add(head,'span')
 note.setAttribute('role','status')
 const close=add(head,'button','×')
 close.setAttribute('aria-label','Đóng chọn mặt úp')
 close.onclick=()=>picker.close()
 const list=add(picker,'section')
 const images={},choices={}
 const tools=add(document.querySelector('#restart')?.parentElement||document.querySelector('#beats'),'div')
 tools.className='profile-tools'
 const open=add(tools,'button','Mặt úp')
 const profile=chooseAvatar({im,add,tools,token,local,key:key.replace('.back.','.avatar.'),params})
 open.className='back-open'
 const thumb=add(open,'img')
 thumb.alt=''
 let current=DEFAULT_BACK,busy=false
 const apply=id=>{
  current=id;im.back=images[id];im.foeBack=images[BOT_BACK]
  thumb.src=images[id].src
  note.textContent='Đang dùng · '+CARD_BACKS[id]
  for(const [k,b] of Object.entries(choices))b.setAttribute('aria-pressed',String(k===id))
 }
 const api=async id=>{
  const res=await fetch('/decks/back'+(id?'?id='+id:''),{method:id?'PUT':'GET',headers:{authorization:'Bearer '+token},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(4500)})
  if(!res.ok)throw Error('profile')
  const data=await res.json()
  if(!isCardBack(data.cardBack)||id&&data.cardBack!==id)throw Error('selection')
  return data.cardBack
 }
 const select=async id=>{
  if(busy)return
  if(id===current){picker.close();return}
  busy=true;note.textContent='Đang lưu…'
  try{
   if(local)localStorage.setItem(key,id)
   else await api(id)
   apply(id)
   try{localStorage.setItem(key,id)}catch{}
   picker.close()
  }catch{note.textContent='Chưa lưu được. Thử lại nhé.'}
  finally{busy=false}
 }
 const load=local?null:api().catch(()=>null)
 await Promise.all(Object.entries(CARD_BACKS).map(async([id,name])=>{
  const b=choices[id]=add(list,'button')
  b.setAttribute('aria-label',name)
  const frame=add(b,'span')
  const img=images[id]=add(frame,'img')
  img.alt='';img.src=window.BACKS[id]
  add(b,'span',name)
  b.onclick=()=>select(id)
  await img.decode()
 }))
 let cached
 try{cached=localStorage.getItem(key)}catch{}
 const saved=await load
 apply(saved||(isCardBack(cached)?cached:DEFAULT_BACK))
 if(saved)try{localStorage.setItem(key,saved)}catch{}
 window.addEventListener('storage',e=>{if(e.key===key&&isCardBack(e.newValue)&&!busy)apply(e.newValue)})
 open.onclick=()=>{picker.showModal();choices[current].focus({preventScroll:true})}
 picker.onclick=e=>{
  const r=picker.getBoundingClientRect()
  if(e.target===picker&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))picker.close()
 }
 await profile
 if(params.get('backs')==='1'&&!params.has('inspect')&&!params.has('avatar'))open.click()
}
