// Capture the actual Moon renderer on a deterministic rules timeline.
const {spawn}=require('node:child_process'),{once}=require('node:events'),fs=require('node:fs')
const {showGearFlight}=require('./_work/moon-gear.cjs')
module.exports=async({cv,paint,game,im,createCanvas})=>{
 const fps=24,g=game(true)
 for(const [id,img] of Object.entries(im)){
   const cached=createCanvas(img.width,img.height)
   cached.getContext('2d').drawImage(img,0,0);im[id]=cached
 }
 const ff=spawn('ffmpeg.exe',['-loglevel','error','-y','-f','rawvideo','-s','1920x1080','-framerate',String(fps),'-pix_fmt','rgba','-i','pipe:0','-c:v','libx264','-threads','5','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart','-an','_work/StarCi-Moon-VFX.mp4'],{windowsHide:true,stdio:['pipe','ignore','inherit']})
 const done=once(ff,'exit')
 let t=0
 async function run(ms,fx,hover){
   for(let i=0;i<Math.round(ms*fps/1000);i++){
     g.tick(t)
     const s=g.snapshot(t)
     fx?.(s,t,i/(Math.round(ms*fps/1000)-1))
     paint('c',s,t,hover)
     if(!ff.stdin.write(Buffer.from(cv.data())))await once(ff.stdin,'drain')
     t+=1000/fps
   }
 }
 try{
   g.restart(1,t,true)
   const u=g.trainingModel().unit('lirien')
   const fly=f=>run(2250,(s,t)=>showGearFlight(s,f,t))
   for(let j=0;j<3;j++){
     const {hand,st}=g.snapshot(t),d=hand[2],old=structuredClone(st)
     const sx=974+(2-(hand.length-1)/2)*(j?185:172.4)
     await run(625,(s,t,p)=>s.gearDrag={x:sx+(713-sx)*p,y:935-363*p,card:d,targets:[u],over:p>.76?u.uid:null})
     if(!g.dropItem(d.id,u.uid,t))throw Error('equip')
     await fly({kind:'equip',d,old,hero:'lirien',slot:j,origin:{x:713,y:522},start:t})
   }
   const old=structuredClone(g.snapshot(t).st)
   g.acceptPreview(g.trainingModel().preview('lirien',{slot:1}))
   const hand=g.snapshot(t).hand
   await fly({kind:'remove',d:hand.at(-1),old,hero:'lirien',slot:1,count:hand.length,index:hand.length-1,start:t})
   g.restart(1,t)
   g.press('ice',t);await run(750,null,'B-sylvaren')
   g.press('B-sylvaren',t);await run(2750,null,'counter')
   g.press('counter',t);await run(1750)
   g.press('skip',t);await run(g.snapshot(t).timeline.end+750)
   g.restart(2,t);await run(1125,null,'wall')
   g.press('wall',t);await run(625,null,'A-sangrath')
   g.press('A-sangrath',t);await run(1750)
   g.press('skip',t);await run(g.snapshot(t).timeline.end+750)
   g.draw(t);await run(2542)
 }finally{ff.stdin.end()}
 const [exit]=await done
 if(exit)throw Error('ffmpeg failed')
 console.log('Moon VFX',Math.round(t),'ms')
}
