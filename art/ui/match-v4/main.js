import {game,scenarios} from './duel.js'
import {renderer} from './render.js'
import layouts from './layouts.json'
import {createSheet} from './hero-sheet.js'
import {createReview} from './inspect-v8.js'
import {gearDrag} from './gear-drag.js'
import {chooseBack} from './moon-backs.js'
const $=id=>document.getElementById(id),canvas=document.querySelector('canvas'),im={},g=game(true)
const moon=document.body.classList.contains('moon-kit')
const sheet=moon?createReview(window.SHEET,true):createSheet(window.SHEET)
const params=new URLSearchParams(location.search)
let k=Object.hasOwn(layouts,params.get('ui'))?params.get('ui'):'c',mode=[0,1,2,3,4,5].includes(+params.get('scene'))?+params.get('scene'):0
let hit=[],hover='',modal=null,pending=false
let feedback='',until=0
if(moon&&params.get('scene')==='gear')mode=8
const hints=['Chạm Đánh thường, rồi chạm Sylvaren. Blood Slash tự đánh tướng đối diện.','Chọn Shard Bolt để nhắm một tướng hoặc Shardfall để đánh cả hàng.','Dùng Phá Phép để ngắt phép của Bot hoặc Lá Chắn để bảo vệ Sangrath.','Không có lá nối hợp lệ. Chạm Bỏ qua hoặc đợi 5 giây.']
const make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a}
async function boot(){
 await Promise.all([...Object.entries(window.PAINT).map(async([id,v])=>{const a=im[id]=new Image();a.src=v;await a.decode()}),...['Title','Body','Digits',...(moon?['Ink','ScriptFace','Quiet']:[])].map(f=>document.fonts.load('22px '+f))])
 delete window.PAINT
 if(moon)await chooseBack(im,params)
 const draw=renderer(canvas.getContext('2d'),im,make)
 const drag=moon&&gearDrag(canvas,{
  state:()=>{const s=g.snapshot(performance.now());return !modal&&!sheet.visible&&s.phase==='play'?s:null},
  hits:()=>hit,clear:()=>{pending=false;hover=''},
  commit:(id,u)=>g.dropItem(id,u.uid,performance.now()),
  message:msg=>{feedback=msg;until=performance.now()+1750}
 })
 function buttons(id,values,action){for(const [value,label] of Object.entries(values)){const btn=document.createElement('button');btn.textContent=label;btn.dataset.value=value;btn.onclick=()=>action(value);$(id).append(btn)}}
 function update(){for(const id of ['themes','scenes'])for(const b of $(id).children)b.setAttribute('aria-pressed',b.dataset.value===String(id==='themes'?k:mode))}
 const offline=location.protocol==='file:'
 function start(m){
  if(m===5)return location.assign(offline?'StarCi-League-4-luot.mp4':'./combat-v4.mp4')
  if(m===6)return location.assign(offline?'StarCi-VFX-san.html':'./field.html')
  if(m===7)return location.assign(offline?'StarCi-Hieu-ung.html':'./effects.html')
  if(drag)drag.cancel()
  mode=m;modal=null;hover='';until=0
  if(m===4)g.draw(performance.now())
  else g.restart(m===8?1:m,performance.now(),m===8)
  update()
 }
 if(moon){
  k='c'
  buttons('scenes',[...scenarios,'Rút bài'],id=>start(+id))
  buttons('scenes',{8:'Trang bị'},()=>start(8))
 }else{
  buttons('themes',Object.fromEntries(Object.entries(layouts).map(([id,l])=>[id,id.toUpperCase()+' · '+l.title])),id=>{k=id;update()})
  buttons('scenes',[...scenarios,'Rút bài','Xem 4 lượt','VFX sân','Icon & đồ'],id=>start(+id))
 }
 $('restart').onclick=()=>start(mode)
 $('full').onclick=()=>document.fullscreenElement?document.exitFullscreen():(moon?document.documentElement:canvas).requestFullscreen?.()
 $('mana').oninput=e=>g.setMana(+e.target.value)
 function locate(e){const r=canvas.getBoundingClientRect(),scale=Math.min(r.width/1920,r.height/1080)
 const x=(e.clientX-r.left-r.width/2)/scale+960,y=(e.clientY-r.top-r.height/2)/scale+540
 return hit.findLast(a=>x>=a.x&&x<a.x+a.w&&y>=a.y&&y<a.y+a.h)?.id||''}
 canvas.onpointermove=e=>{hover=locate(e);canvas.style.cursor=hover?'pointer':'default'}
 canvas.onpointerleave=()=>hover=''
 canvas.onpointerdown=e=>{pending=true;canvas.setPointerCapture(e.pointerId)}
 canvas.onpointercancel=()=>pending=false
 function inspect(s,u,origin,slot){
    if(!u||s.chosen||!['play','done'].includes(s.phase))return false
    hover=''
    const opts={world:g.replay.world,unit:u,origin,model:u.side==='A'&&s.phase==='play'?g.trainingModel():null,submit:({next,slot})=>{
      const old=structuredClone(s.st)
      g.acceptPreview(next)
      if(drag)drag.remove({old,hand:g.snapshot(performance.now()).hand},u,slot)
    }}
    if(moon){
      const items=u.statuses.flatMap(v=>{
       const status=opts.world.host.statuses.get(v.id)
       if(!status||status.hidden)return []
       const art='status-'+v.id
       return [{id:v.id,statusId:v.id,owner:u.uid,name:status.name,source:'Trạng thái',turns:status.permanent?null:v.turns,
        icon:window.SHEET.art[art]?art:'moon/spark',rule:status.description||status.name}]
      })
      if(u.stacks['lirien.prism'])items.push({id:'prism',icon:'lirien.p',name:'Lăng Kính',source:'Lirien',stacks:u.stacks['lirien.prism'],rule:'Mỗi dấu tăng sát thương từ Prism Shatter.'})
      sheet.open({...opts,u,groups:[{scope:'hero',owner:u.uid,items}],variant:'d',initialSlot:slot})
    }else sheet.open(opts)
    return true
 }
 canvas.onpointerup=e=>{
  if(!pending)return;pending=false
  const key=locate(e),now=performance.now(),s=g.snapshot(now)
  if(modal){modal=null;return}
  if(key==='avatar'){document.querySelector('.avatar-open')?.click();return}
  const gear=moon&&key.startsWith('gear/')?key.split('/'):null
  const u=s.st.units.find(v=>v.uid===(gear?gear[1]:key))
  if(inspect(s,u,{x:e.clientX,y:e.clientY},gear?Number(gear[2]):undefined))return
  if(key==='help')modal=['Cách chơi','Chạm một lá sáng rồi chọn mục tiêu được đánh dấu.','Kéo trang bị từ tay lên tướng mình. Chạm món đang đeo để gỡ.','Khi nối chuỗi, dùng lá sáng trong 5 giây hoặc bỏ qua.','Máu dự kiến giả định đối thủ không phản hồi.']
  else if(key==='history')modal=['Nhật ký',...s.st.log.slice(-4).map(v=>String(v).slice(0,84)),...(!s.st.log.length?['Chưa có nước đi.']:[])]
  else if(key.startsWith('pile')){const p=s.st.players[key[4]==='1'?'A':'B'];modal=['Bài của '+(key[4]==='1'?'bạn':'Bot'),p.deck.length+' lá trong bộ bài',p.grave.length+' lá trong mộ','Chiêu và đòn đánh được tạo trực tiếp trên tay.']}
  else if(key==='end')start(2)
  else if(key==='reset')start(mode)
  else g.press(key||'cancel',now)
  if(e.pointerType!=='mouse')hover=''
 }
 addEventListener('keydown',e=>{if(sheet.visible||document.querySelector('dialog[open]'))return;if(e.key==='Escape'&&mode!==5){modal=null;g.press('cancel',performance.now())}if(!moon&&'abc'.includes(e.key.toLowerCase())){k=e.key.toLowerCase();update()}})
 let prev=-100
 function frame(t){
  requestAnimationFrame(frame);if(t-prev<32)return;prev=t
  g.tick(t)
  const s=g.snapshot(t)
  if(s.phase==='respond'||s.phase==='resolve')modal=null
  if(drag)drag.apply(s,t)
  hit=draw(k,s,t,hover,modal)
  const v=s.st.players.A.mana;$('mana').value=v;$('value').textContent=v+' / 200'
  const tip=s.chosen?'Chạm tướng đang sáng để xác nhận. Chạm vùng tối để hủy.':s.phase==='respond'?hints[s.choices.length?2:3]:s.phase==='done'?'Lượt thử đã xong. Chạm Chơi lại để thử cách khác.':s.phase==='bot'?'Bot đang chọn phản hồi.':s.phase==='resolve'?'Các lá lần lượt có hiệu lực.':s.st.players.A.grave.length?'Chơi tiếp một lá sáng hoặc kết thúc lượt để thử phản hồi.':hints[mode]
  const caption=s.phase==='draw'?'Lá phép bay từ bộ bài. Lá chiêu hiện từ tướng, đòn đánh hiện trên tay.':
   moon&&s.phase==='play'&&!s.chosen&&t<until?feedback:
   moon&&s.phase==='play'&&!s.chosen&&s.hand.some(d=>d.skin==='item')?'Kéo lá đồ từ tay lên tướng đồng minh. Chạm món đã đeo để gỡ.':tip||hints[0]
  if($('info').textContent!==caption)$('info').textContent=caption
 }
 start(mode);requestAnimationFrame(frame)
 if(moon&&params.has('inspect'))requestAnimationFrame(t=>{
  const s=g.snapshot(t)
  inspect(s,s.st.units.find(u=>u.heroId===params.get('inspect')))
 })
}
boot().catch(e=>{$('info').textContent='Không tải được bản thử. '+e.message;console.error(e)})
