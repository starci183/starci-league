const fs=require('node:fs'),path=require('node:path'),sharp=require('sharp'),esbuild=require('esbuild')
const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas')
const root='../../../cocos/assets/resources/',kit=root+'skin/kit5/'
const files={},fonts={Body:'BeVietnamPro-SemiBold',Title:'Spectral-Bold',Digits:'SairaCondensed-ExtraBold'}
const file=(k,f)=>files[k]=f
for(let key of 'abc')for(let n of Object.keys(require('./assets/slices.json')[key]))file(key+'/'+n,'assets/'+key+'/'+n+'.png')
file('board','assets/board-clean.png')
file('field','assets/field-1-spritesheet.png')
file('tear','assets/interrupt-1-spritesheet.png')
for(const n of ['mordrek','clasp','brannoch','cinderclaw'])file(n,root+'art/heroes/'+n+'/portrait.jpg')
for(const n of ['clasp.e','brannoch.r'])file(n,root+'art/heroes/'+n.replace('.','/')+'.png')
file('tank',root+'skin/roles/tank.png')
for(let n of fs.readdirSync('assets/frames').filter(f=>f.endsWith('.png')))file(n.slice(0,-4),'assets/frames/'+n)
file('quick-medal',kit+'cards/quick-medal.png')
for(let n of ['flow','hits'])file(n,'assets/'+n+'-1-spritesheet.png')
for(let n of ['sangrath','sylvaren','pyrra','lirien'])file(n,root+'art/heroes/'+n+'/portrait.jpg')
for(let n of ['lirien.q','lirien.r','sangrath.q','pyrra.q'])file(n,root+'art/heroes/'+n.replace('.','/')+'.png')
for(let n of ['basic-attack','ignite','barrier','exhaust','counterspell','haste'])file(n,root+'art/cards/'+n+'.png')
for(let n of ['mage','fighter','marksman'])file(n,root+'skin/roles/'+n+'.png')
for(let n of ['front','back','bub-0','bub-1','bub-2','bub-3'])file('liquid-'+n,kit+'fx/liquid-'+n+'.png')
file('heart',kit+'bar/pip-on.png')
const b64=f=>fs.readFileSync(f).toString('base64')
const bundle=(name,platform)=>esbuild.buildSync({entryPoints:[name],platform,format:platform==='browser'?'iife':'cjs',bundle:true,write:false,minify:true,target:'es2022'}).outputFiles[0].text
const brief='./_work/';fs.mkdirSync(brief,{recursive:true})
;(async()=>{
 let css='',encoded={},im={}
 for(const [id,name] of Object.entries(fonts)){
  const f=root+'fonts/'+name+'.ttf';GlobalFonts.registerFromPath(path.resolve(f),id); css+='@font-face{font-family:'+id+';src:url(data:font/ttf;base64,'+b64(f)+')}'
 }
 for(const [k,f] of Object.entries(files)){
  encoded[k]='data:image/'+(f.endsWith('png')?'png':'jpeg')+';base64,'+b64(f);im[k]=await loadImage(f)
 }
 if(process.argv.includes('--film')||process.argv.includes('--tear')){
   for(const key of Object.keys(im)){
     const a=im[key],cached=createCanvas(a.width,a.height)
     cached.getContext('2d').drawImage(a,0,0);im[key]=cached
   }
   if(!process.env.PART){
    fs.writeFileSync(brief+'movie.cjs',bundle('performance.mjs','node'))
    fs.writeFileSync(brief+'render.cjs',bundle('render.js','node'))
   }
   if(process.argv.includes('--film'))return require('./movie.cjs')({im,brief,make:createCanvas})
 }
 const code=bundle('main.js','browser')
 if(!fs.existsSync(brief+'effects-data.json')||fs.statSync('effects-build.cjs').mtimeMs>fs.statSync(brief+'effects-data.json').mtimeMs)require('node:child_process').execFileSync(process.execPath,['effects-build.cjs'],{windowsHide:true,stdio:'inherit'})
 const {art,rows,slices}=JSON.parse(fs.readFileSync(brief+'effects-data.json','utf8'))
 const itemIds=['mat_na_liandry','tim_khong_than']
 const viewArt=Object.fromEntries(Object.entries(art).filter(([k])=>itemIds.includes(k)||k.startsWith('smith-')||/^(splash-)?(sangrath|pyrra|lirien|sylvaren)(\.|$)/.test(k)))
 for(const k of itemIds)encoded[k]=art[k]
 const body=fs.readFileSync('index.template.html','utf8').replace('/*FONTS*/',()=>css+fs.readFileSync('hero-sheet.css','utf8')).replace('/*APP*/',()=> 'window.SHEET='+JSON.stringify({art:viewArt,rows,slices})+';window.PAINT='+JSON.stringify(encoded)+';'+code.replace(/<\/script/gi,'<\\/script'))
 fs.writeFileSync(brief+'index.html',body)
 const fieldBody=fs.readFileSync('field.template.html','utf8').replace('/*FONTS*/',()=>css).replace('/*APP*/',()=> 'window.PAINT='+JSON.stringify(encoded)+';'+bundle('field-main.js','browser').replace(/<\/script/gi,'<\\/script'))
 fs.writeFileSync(brief+'field.html',fieldBody)
 if(process.argv.includes('--studio')){
  fs.writeFileSync(brief+'studio.cjs',bundle('studio.js','node'))
  return require('./_work/studio.cjs').renderStudio(im,createCanvas)
 }
 for(let m of ['render','duel'])fs.writeFileSync(brief+m+'.cjs',bundle(m+'.js','node'))
 const {renderer}=require(brief+'render.cjs'),{game}=require(brief+'duel.cjs')
 const cv=createCanvas(1920,1080),render=renderer(cv.getContext('2d'),im,createCanvas)
 const g=game()
 for(let k of 'abc')for(let scene of ['main','aim','chain','cast']){
  g.restart(scene==='main'?0:scene==='chain'?2:1,1000)
  if(scene==='aim')g.press('ice',1010)
  if(scene==='cast'){g.press('ice',1010);g.press('B-sylvaren',1020)}
  const t=scene==='chain'?2200:1470;render(k,g.snapshot(t),t)
  const buf=cv.toBuffer('image/png')
  await sharp(buf).jpeg({quality:94,chromaSubsampling:'4:4:4'}).toFile(brief+k+'-'+scene+'.jpg')
  await sharp(buf).resize(960).jpeg({quality:88}).toFile(brief+k+'-'+scene+'-sm.jpg')
 }
 for(const [id,ms] of [['deal',1180],['entry',470],['half',380],['strike',1870],['full',3000],['dry',4000]]){
  g.draw(0)
  if(id==='strike'){g.restart(2,0);g.press('skip',40);g.tick(1540)}
  if(id==='full'||id==='dry'){g.restart(0,0);g.setMana(id==='full'?200:0)}
  const paint=renderer(cv.getContext('2d'),im,createCanvas)
  paint('c',g.snapshot(ms),id==='strike'?1870:ms)
  await sharp(cv.toBuffer('image/png')).resize(960).jpeg({quality:91}).toFile(brief+id+'-sm.jpg')
 }
 console.log('Ready',body.length)
})().catch(e=>{console.error(e);process.exitCode=1})
