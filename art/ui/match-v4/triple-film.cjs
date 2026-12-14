// From match-v4 run effects-build.cjs, effects-page.cjs and triple-plates.cjs first.
const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas'),esbuild=require('esbuild'),fs=require('fs')
const {art,rows,timeline}=require('./_work/effects-data.json')
const {spawn}=require('node:child_process')
const dir='_work/triple'
const fps=30, count=570, jobs=4
const run=(cmd,args)=>new Promise((resolve,reject)=>spawn(cmd,args,{windowsHide:true,stdio:'inherit'}).on('exit',code=>code===0?resolve():reject(Error('exit '+code))))
const frame=n=>dir+'/'+String(n).padStart(4,'0')+'.jpg'
async function main(){
 const part=Number(process.argv[2])
 if(!Number.isInteger(part)){
   await Promise.all(Array.from({length:jobs},(_,i)=>run(process.execPath,[__filename,String(i),...process.argv.slice(3)])))
   return run('ffmpeg',['-loglevel','error','-y','-framerate',String(fps),'-i',dir+'/%04d.jpg','-frames:v',String(count),'-an','-c:v','libx264','-threads','6','-preset','veryfast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart',dir+'/lirien-triple.mp4'])
 }
 const code=esbuild.buildSync({stdin:{contents:"export {trial,wearer,loadout} from './triple.js';export {renderer} from './render.js';export {scene} from './effects-view.js'",resolveDir:process.cwd()},bundle:true,write:false,format:'cjs',platform:'node'}).outputFiles[0].text
 const model={exports:{}};new Function('module','exports',code)(model,model.exports)
 const {trial,wearer,loadout,renderer,scene}=model.exports
 for(const [name,f] of Object.entries({Title:'Spectral-Bold',Body:'BeVietnamPro-SemiBold',Digits:'SairaCondensed-ExtraBold'}))GlobalFonts.registerFromPath('../../../cocos/assets/resources/fonts/'+f+'.ttf',name)
 const im={},plates={}
 await Promise.all(Object.entries(art).map(async([id,url])=>{const pic=await loadImage(Buffer.from(url.split(',')[1],'base64'));const a=createCanvas(pic.width,pic.height);a.getContext('2d').drawImage(pic,0,0);im[id]=a}))
 for(const key of ['two','choose','three'])plates[key]=await loadImage(dir+'/'+key+'.png')
 const worlds=[0,1,2,3].map(trial)
 const canvas=createCanvas(1920,1080),ctx=canvas.getContext('2d'),draw=renderer(ctx,im,createCanvas)
 const ease=t=>{const u=Math.max(0,Math.min(1,t));return u*u*(3-2*u)}
 // Tap indicators are a film overlay. All equip animation and card positions use the gameplay renderer.
 const taps=[[28,788,926],[53,1223,612],[153,874,925],[178,1223,612],[263,1223,612],[307,619,871],[384,1618,911],[469,1223,612]]
 const starts=[56,181,390],cache={}
 function paint(n){
   const now=n*1000/fps
   const level=starts.filter(f=>n>=f).length,slot=level-1,m=worlds[level]
   const flight=level&&n<starts[slot]+59?{kind:'equip',old:worlds[slot].s,hero:wearer,slot,index:0,count:3-slot,start:starts[slot]*1000/fps}:null
   const selected=(n>=31&&n<56||n>=156&&n<181)?m.a.hand[0].cid:null
   const hover=(n>=15&&n<31||n>=142&&n<156)?m.a.hand[0].cid:''
   const tab=n>=472?'three':n>=310&&n<390?'choose':n>=266&&n<310?'two':''
   const opacity=tab==='three'?ease((n-472)/6):tab?ease((n-266)/6)*(1-ease((n-385)/5)):0
   if(tab&&opacity===1&&cache[tab])ctx.drawImage(cache[tab],0,0)
   else{
     const {state}=scene({m,shots:[{action:'ready',state:m.s}],index:0,ms:1200,key:'gear',gear:true,selected,hover,rows,timeline,now,flight})
     draw('c',state,now,hover)
     if(tab){
       ctx.save()
       ctx.fillStyle='rgba(7,5,30,'+.80*opacity+')'
       ctx.fillRect(0,0,1920,1080)
       ctx.globalAlpha=opacity
       const k=1-.23*(1-opacity)
       ctx.translate(960+71*(1-opacity),540+19*(1-opacity))
       ctx.scale(k,k)
       ctx.drawImage(plates[tab],-960,-540)
       ctx.restore()
       if(opacity===1){const a=cache[tab]=createCanvas(1920,1080);a.getContext('2d').drawImage(canvas,0,0)}
     }
   }
   for(const [at,x,y] of taps){
     const p=(n-at+9)/15
     if(p<0||p>=1)continue
     ctx.save();ctx.translate(x,y)
     ctx.globalAlpha=Math.min(1,Math.sin(Math.PI*p)*1.45)
     const r=p<.6?43-26*ease(p/.6):17+43*ease((p-.6)/.4)
     ctx.shadowColor='#431500';ctx.shadowBlur=6;ctx.lineWidth=4;ctx.strokeStyle='#ffdd8c'
     ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.stroke()
     ctx.fillStyle='#fff4c9';ctx.beginPath();ctx.arc(0,0,6,0,Math.PI*2);ctx.fill();ctx.restore()
   }
 }
 for(let n=part;n<count;n+=jobs){
   if(process.argv.includes('--plates')&&fs.existsSync(frame(n))&&(n<266||n>=390&&n<472))continue
   paint(n)
   fs.writeFileSync(frame(n),canvas.toBuffer('image/jpeg',96))
 }
 console.log('part',part,'complete',loadout.join(', '),worlds[3].unit(wearer).base.maxHp)
}
main().catch(err=>{console.error(err);process.exit(1)})
