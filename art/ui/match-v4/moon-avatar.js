import {AVATARS,DEFAULT_AVATAR,isAvatarId} from '../../../packages/shared/src/online.ts'

export async function chooseAvatar({im,add,tools,token,local,key,params}){
 const open=add(tools,'button')
 open.className='avatar-open'
 open.setAttribute('aria-label','Đổi avatar')
 open.title='Đổi avatar'
 const thumb=add(open,'img');thumb.alt=''
 const box=add(document.body,'dialog')
 box.className='back-picker avatar-picker'
 box.setAttribute('aria-label','Ảnh đại diện')
 const head=add(box,'header')
 add(head,'h2','Ảnh đại diện')
 const close=add(head,'button','×')
 close.setAttribute('aria-label','Đóng ảnh đại diện')
 close.onclick=()=>box.close()
 const preview=add(box,'canvas')
 preview.width=preview.height=256
 preview.setAttribute('aria-label','Xem trước ảnh đại diện')
 const ctx=preview.getContext('2d')
 const note=add(box,'div')
 note.setAttribute('role','status')
 const zoom=add(box,'input')
 zoom.type='range';zoom.min=1;zoom.max=3;zoom.step=.02;zoom.value=1;zoom.hidden=true
 zoom.setAttribute('aria-label','Phóng ảnh')
 const list=add(box,'div');list.className='portraits'
 const choices={}
 const preset=id=>im['avatar-'+id]||im[id]
 const input=add(box,'input')
 input.type='file';input.accept='image/png,image/jpeg,image/webp';input.hidden=true
 const actions=add(box,'div');actions.className='avatar-actions'
 const upload=add(actions,'button','Tải ảnh lên')
 const save=add(actions,'button','Lưu avatar')
 const help=add(box,'small','JPG, PNG hoặc WebP · Tối đa 5 MB')
 let current=DEFAULT_AVATAR,selected=current,source=im[current],busy=false,offsetX=0,offsetY=0,grip
 const valid=v=>isAvatarId(v)||typeof v==='string'&&v.length<=131072&&/^data:image\/jpeg;base64,[a-zA-Z0-9+/]+=*$/.test(v)
 async function apply(v){
   if(!valid(v))throw Error('avatar')
   let img=preset(v)
   if(!img){img=new Image();img.src=v;await img.decode()}
   current=v;im.avatar=img;thumb.src=img.src
 }
 function paint(){
   const k=256/Math.min(source.width,source.height)*Number(zoom.value)
   const w=source.width*k,h=source.height*k
   const bound=(a,size)=>Math.min((size-256)/2,Math.max((256-size)/2,a))
   offsetX=bound(offsetX,w);offsetY=bound(offsetY,h)
   ctx.fillStyle='#141321';ctx.fillRect(0,0,256,256)
   ctx.drawImage(source,(256-w)/2+offsetX,(256-h)/2+offsetY,w,h)
 }
 function select(id,img){
   selected=id;source=img;zoom.hidden=id!==null;zoom.value=1;offsetX=offsetY=0
   preview.classList.toggle('crop',!id)
   for(const [k,b] of Object.entries(choices))b.setAttribute('aria-pressed',String(k===id))
   note.textContent=isAvatarId(id)?AVATARS[id]:id?'Ảnh của bạn':'Kéo ảnh để căn chỉnh'
   help.textContent=!id?'Chỉ lưu phần ảnh đã cắt · 256 × 256 px':'JPG, PNG hoặc WebP · Tối đa 5 MB'
   paint()
 }
 function lock(value){
   busy=value
   for(const b of [save,upload,close,zoom,...Object.values(choices)])b.disabled=value
 }
 for(const [id,name] of Object.entries(AVATARS)){
   const b=choices[id]=add(list,'button'),img=add(b,'img')
   img.alt='';img.src=preset(id).src
   add(b,'span',name)
   b.onclick=()=>select(id,preset(id))
 }
 zoom.oninput=paint
 preview.onpointerdown=e=>{
   if(selected||busy)return
   preview.setPointerCapture(e.pointerId)
   grip={x:e.clientX,y:e.clientY,dx:offsetX,dy:offsetY}
 }
 preview.onlostpointercapture=()=>grip=null
 preview.onpointermove=e=>{
   if(!grip||busy)return
   const scale=256/preview.clientWidth
   offsetX=grip.dx+scale*(e.clientX-grip.x);offsetY=grip.dy+scale*(e.clientY-grip.y);paint()
 }
 upload.onclick=()=>input.click()
 input.onchange=async()=>{
   const file=input.files[0];input.value=''
   if(!file)return
   if(file.size>5*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type)){
     note.textContent='Chọn JPG, PNG hoặc WebP tối đa 5 MB.';return
   }
   lock(true)
   const url=URL.createObjectURL(file)
   try{
     const img=new Image();img.src=url;await img.decode()
     if(img.naturalWidth*img.naturalHeight>32000000)throw Error()
     select(null,img)
   }catch{note.textContent='Ảnh lỗi hoặc quá lớn. Thử ảnh khác.'}
   finally{URL.revokeObjectURL(url);lock(false)}
 }
 async function api(write=false){
   const body=write&&!selected?await new Promise(resolve=>preview.toBlob(resolve,'image/jpeg',.94)):undefined
   if(write&&!selected&&!body)throw Error()
   const res=await fetch('/profile/avatar'+(write&&selected?'?id='+selected:''),{
     method:write?'PUT':'GET',headers:{authorization:'Bearer '+token},body,cache:'no-store',redirect:'error',signal:AbortSignal.timeout(6500)
   })
   if(!res.ok)throw Error()
   return (await res.json()).avatar
 }
 box.oncancel=e=>{if(busy)e.preventDefault()}
 box.onclose=()=>{source=im.avatar;grip=null}
 save.onclick=async()=>{
   if(selected===current){box.close();return}
   lock(true);note.textContent='Đang lưu…'
   try{
     const v=local?selected||preview.toDataURL('image/jpeg',.9):await api(true)
     if(local)localStorage.setItem(key,v)
     await apply(v)
     if(!local)try{localStorage.setItem(key,v)}catch{}
     box.close()
   }catch{note.textContent='Chưa lưu được. Thử lại nhé.'}
   finally{lock(false)}
 }
 await apply(DEFAULT_AVATAR)
 try{
   const saved=local?localStorage.getItem(key):await api()
   if(saved)await apply(saved)
 }catch{try{await apply(localStorage.getItem(key))}catch{}}
 window.addEventListener('storage',e=>{if(e.key===key&&!busy&&valid(e.newValue))apply(e.newValue).catch(()=>{})})
 open.onclick=()=>{select(current,im.avatar);box.showModal()}
 if(params.get('avatar')==='1'&&!params.has('inspect')&&document.querySelector('#restart'))open.click()
}
