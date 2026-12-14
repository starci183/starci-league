// Overlay the actual Cocos match effects on the v4 arena.
import {renderer} from './render.js'
import {performanceTrack,sample} from './performance.mjs'
import layouts from './layouts.json'
const make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a}
const record=location.hostname==='127.0.0.1'&&location.port==='7463'
const delay=t=>new Promise(r=>setTimeout(r,t))
const note=msg=>{document.title=msg;parent.postMessage({leagueProgress:msg},location.origin);if(record)fetch('/event',{method:'POST',body:msg}).catch(()=>{})}
const mod=name=>System.import('chunks:///_virtual/'+name+'.ts')
async function start(){
 note('Nạp sân đấu')
 const track=performanceTrack(),im={}
 await Promise.all([...Object.entries(window.PAINT).map(async([k,src])=>{const a=new Image();a.src=src;await a.decode();im[k]=a}),...['Body','Title','Digits'].map(n=>document.fonts.load('22px '+n))])
 const cc=await System.import('cc')
 let stage
 for(let i=0;i<400&&!stage;i++){
  stage=cc.director.getScene()?.getComponentInChildren(cc.Canvas)?.node
  if(!stage)await delay(100)
 }
 if(!stage)throw Error('Cocos canvas missing')
 await delay(450)
 const [{playChangeFx},{contentHost},{engineOf},{box},reg]=await Promise.all(['match-fx','local-match','particles','kit2','registry'].map(mod))
 const host=contentHost(),L=layouts.c
 const expected=['sangrath_q','basic_sangrath','lirien_q','lirien_r','pyrra_q','basic_pyrra','spell_ignite','spell_counterspell','spell_barrier']
 for(const key of expected)if(!reg.hasCustom(key))throw Error('Missing effect '+key)
 const drawSurface=make(1920,1080),ctx=drawSurface.getContext('2d'),paint=renderer(ctx,im,make)
 const gameCanvas=document.getElementById('GameCanvas')
 const root=box('arena-v4',stage,1920,1080)
 for(const child of stage.children)if(child!==root&&!child.getComponent(cc.Camera))child.active=false
 const board=box('board',root,1920,1080),floor=box('arena',board,1920,1080),layer=box('fx',root,1920,1080)
 const sprite=floor.addComponent(cc.Sprite);sprite.sizeMode=cc.Sprite.SizeMode.CUSTOM
 const texture=new cc.Texture2D()
 texture.reset({width:1920,height:1080,format:cc.Texture2D.PixelFormat.RGBA8888})
 const sf=new cc.SpriteFrame();sf.texture=texture;sf.packable=false;sprite.spriteFrame=sf
 const slot=(side,lane)=>({x:(lane-2)*L.step,y:540-L.rows[side==='A'?1:0]})
 const parts=new Map()
 for(const u of track.list[0].state.st.units){
  const pt=slot(u.side,u.lane)
  parts.set(u.uid,box('hero-card',board,179,288,pt.x,pt.y))
 }
 const actor=u=>{const n=parts.get(u.uid);return n?{x:n.position.x+960,y:540-n.position.y}:null}
 const engine=engineOf(layer)
 const trace=[]
 for(const key of expected){
  const fx=reg.effectOf(key)
  reg.registerSkillVfx(key,async context=>{trace.push(key);note('VFX '+key);await fx(context)})
 }
 const capture=make(1920,1080),out=capture.getContext('2d')
 let frames=0,index=-1,latest=null,waiting=null,elapsed=0,peak=0
 const fps=30,dt=1/fps
 const after=()=>new Promise(ok=>cc.director.once(cc.Director.EVENT_AFTER_DRAW,()=>{if(record)out.drawImage(gameCanvas,0,0,1920,1080);ok()}))
 const store=async()=>{
  const data=await new Promise(ok=>capture.toBlob(ok,'image/jpeg',.956))
  if(!data)throw Error('Frame capture failed')
  const res=await fetch('/frame/'+index+'/'+frames,{method:'POST',body:data})
  if(!res.ok)throw Error('Frame storage '+res.status)
  frames++
 }
 window.__vfxScale=.68
 if(record)engine.enabled=false
 const show=async(view,t)=>{
  view.native=true;view.actor=actor;paint('c',view,t)
  texture.uploadData(drawSurface)
  if(record){engine.update(dt);peak=Math.max(peak,layer.children.length)}
  await after()
  if(record)await store()
 }
 note('Cocos '+gameCanvas.width+' × '+gameCanvas.height+' · '+expected.length+' hiệu ứng')
 await delay(1800)
 let clock=0
 for(const q of track.list){
  if(q.label!=='resolve'){
   if(!record){
    const start=performance.now()
    while(performance.now()-start<q.duration){
     const now=performance.now()-start,v=sample(track,q.t+now)
     if(q.label==='damage')v.hits=[]
     if(v.flight)v.flight={...v.flight,t:clock+v.flight.t-q.t}
     await show(v,clock+now)
    }
   }
   clock+=q.duration
   continue
  }
  index++;frames=0;peak=0
  const {after:result,before,events}=q.extra.exchange
  const view=sample(track,q.t);view.st=before;view.st.chain=[];view.hits=[];view.flight=null
  const paintStatus=()=>{view.st=before}
  let done=false,spot=null,fail=null
  const links=view.results
  note('Pha '+(index+1)+' · '+links.map(d=>d.name).join(' / '))
  const start=performance.now()
  let mark=0,progress=0
  const task=playChangeFx({host,layer,shown:before,slot,redraw:paintStatus,onLink:async seq=>{
    const end=seq==null?links.length:seq
    while(mark<end){
     if(links[mark].fail){view.spot=links[mark];const until=progress+580;while(progress<until)await delay(10)}
     mark++
    }
    if(seq!=null){view.spot=links[seq];mark=seq+1}
  }},events,result).then(()=>done=true).catch(e=>{fail=e;done=true})
  let tail=0
  while(!done||tail<430){
   if(fail)throw fail
   const now=record?frames*1000/fps:performance.now()-start
   if(now>21000)throw Error('Timeout '+index)
   progress=now
   if(done){tail=now-elapsed;if(tail>220)view.spot=null}
   else elapsed=now
   await show(view,clock+now)
  }
  await task
  note('Kết thúc '+index+' · '+frames+' hình · '+peak+' sprite')
  clock+=progress
 }
 note('Hoàn tất '+trace.join(' / '))
}
start().catch(e=>{note('Lỗi '+String(e)+' '+String(e.stack).slice(0,260));console.error(e)})

