const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas'),esbuild=require('esbuild'),fs=require('fs')
const {art,rows,timeline}=require('./_work/effects-data.json')
const {spawn}=require('node:child_process')
const code=esbuild.buildSync({stdin:{contents:"export {staging} from './effects-model.js';export {renderer} from './render.js';export {scene} from './effects-view.js'",resolveDir:process.cwd()},bundle:true,write:false,format:'cjs',platform:'node'}).outputFiles[0].text
const model={exports:{}};new Function('module','exports',code)(model,model.exports)
const {staging,scene,renderer}=model.exports
;(async()=>{
 for(const [name,f] of Object.entries({Title:'Spectral-Bold',Body:'BeVietnamPro-SemiBold',Digits:'SairaCondensed-ExtraBold'}))GlobalFonts.registerFromPath('../../../cocos/assets/resources/fonts/'+f+'.ttf',name)
 const im={}
 await Promise.all(Object.entries(art).map(async([id,url])=>{const pic=await loadImage(Buffer.from(url.split(',')[1],'base64'));const a=createCanvas(pic.width,pic.height);a.getContext('2d').drawImage(pic,0,0);im[id]=a}))
 const key='gearfx',{shots,m}=staging(key),canvas=createCanvas(1920,1080),ctx=canvas.getContext('2d'),draw=renderer(ctx,im,createCanvas)
 const part=Number(process.argv[2])
 if(process.argv.includes('--stills')){
  for(const [index,shot] of shots.entries()){
    const ms=({recipes:2450,craft:911,choose:1040,equip:1060,returnMenu:1490,remove:861})[shot.action]
    if(!ms)continue
    const {state}=scene({m,shots,index,key,ms,gear:false,rows,timeline,now:ms})
    draw('c',state,ms)
    const a=createCanvas(960,540);a.getContext('2d').drawImage(canvas,0,0,960,540)
    fs.writeFileSync('_work/step-'+shot.action+'-sm.jpg',a.toBuffer('image/jpeg',95))
  }
  return
 }
 fs.mkdirSync('_work/attach',{recursive:true})
 if(!Number.isInteger(part)){
  const run=(cmd,args)=>new Promise((resolve,reject)=>spawn(cmd,args,{windowsHide:true,stdio:'inherit'}).on('exit',code=>code===0?resolve():reject(Error('exit '+code))))
  await Promise.all([0,1,2,3].map(i=>run(process.execPath,[__filename,String(i)])))
  const frames=shots.reduce((n,v)=>n+Math.round(v.ms*.03),0)
  return run('ffmpeg',['-v','error','-y','-framerate','30','-i','_work/attach/%04d.jpg','-frames:v',String(frames),'-an','-c:v','libx264','-threads','6','-preset','veryfast','-crf','15','-pix_fmt','yuv420p','-movflags','+faststart','_work/attach-vfx.mp4'])
 }
 let n=0
 for(const [index,shot] of shots.entries())for(let i=0;i<Math.round(shot.ms*.03);i++){
  const now=n++*1000/30,ms=i*1000/30
  if((n-1)%4!==part)continue
  const {state}=scene({m,shots,index,key,ms,gear:false,rows,timeline,now})
  draw('c',state,now)
  const jpeg=canvas.toBuffer('image/jpeg',97)
  if([12,21,27,30,32,36,39].includes(i)){
   const thumb=createCanvas(768,432);thumb.getContext('2d').drawImage(canvas,0,0,768,432);fs.writeFileSync('_work/reel-'+index+'-'+i+'-sm.jpg',thumb.toBuffer('image/jpeg',95))
  }
  fs.writeFileSync('_work/attach/'+String(n-1).padStart(4,'0')+'.jpg',jpeg)
 }
 console.log(n,'frames')
})().catch(err=>{console.error(err);process.exit(1)})
