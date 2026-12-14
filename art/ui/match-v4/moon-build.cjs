const fs=require('node:fs'),sharp=require('sharp'),esbuild=require('esbuild')
const {loadImage,createCanvas,GlobalFonts}=require('@napi-rs/canvas')
const path=require('node:path')
const dir='assets/moon/',out='_work/',root='../../../cocos/assets/resources/'
const pack=(name,platform)=>esbuild.buildSync({entryPoints:[name],platform,bundle:true,write:false,minify:true}).outputFiles[0].text
const data=require('./_work/effects-data.json')
const css=fs.readFileSync('moon-frame.css','utf8')
const files=require('./assets/moon/slices.json')
const png=n=>'data:image/png;base64,'+fs.readFileSync(dir+n+'.png').toString('base64')
const pieces=Object.fromEntries(Object.keys(files).map(k=>['moon/'+k,png(k)]))
const variables=':root{'+Object.entries(files).map(([name,s])=>'--moon-'+name+':url('+pieces['moon/'+name]+');'+(s.insets?'--moon-'+name+'-cut:'+s.insets.join(' ')+';':'')).join('')+'}'
const fonts={Ink:'Alegreya-Variable',ScriptFace:'Alegreya-Italic-Variable',Quiet:'BeVietnamPro-Regular',Body:'BeVietnamPro-SemiBold',Title:'Spectral-Bold',Digits:'SairaCondensed-ExtraBold'}
const styles=Object.entries(fonts).map(([key,file])=>{
 const f=path.resolve(root+'fonts/'+file+'.ttf')
 GlobalFonts.registerFromPath(f,key)
 return '@font-face{font-family:'+key+';'+(file.includes('Variable')?'font-weight:400 900;':'')+'src:url(data:font/ttf;base64,'+fs.readFileSync(f).toString('base64')+')}'
}).join('')+['inspect-v8','moon','info-review'].map(k=>fs.readFileSync(k+'.css','utf8')).join('\n')+variables+css
async function run(){
 const art=data.art
 const bitmap=async(file,width)=>'data:image/webp;base64,'+(await sharp(file).resize({width,withoutEnlargement:true}).webp({quality:94}).toBuffer()).toString('base64')
 const common={...pieces,board:await bitmap(dir+'grove.png',1920),medal:png('medal'),seal:png('seal'),mana:png('mana')}
 for(const [id,file] of [['tear','interrupt'],['field','field']]){
  const src='assets/'+file+'-1-spritesheet.png'
  common[id]='data:image/webp;base64,'+(await sharp(src).webp({quality:93,alphaQuality:100}).toBuffer()).toString('base64')
 }
 for(const id of ['gear-lights','smith-shine','smith-cell','smith-selected','orrund'])common[id]=art[id]
 for(const k of 'abc')common[k+'/mana']=common.mana
 Object.assign(art,common)
 const backs={}
 for(const id of 'abcdefghij')backs[id]=await bitmap(dir+'sfumato/'+id+'.png',440)
 common.back=backs.c
 common.foeBack=backs.a
 Object.assign(art,common)
 for(const hero of ['sylvaren','pyrra','orrund','brannoch']){
  art['splash-'+hero]=await bitmap('../../../art/'+hero+'/final/card.jpg',1024)
 }
 const study='../../sangrath/_work/moon/'
 art['splash-sangrath']=await bitmap(study+'card.png',1024)
 art.sangrath=await bitmap(study+'avatar.png',500)
 common['avatar-sangrath']=art['avatar-sangrath']=await bitmap(study+'avatar.png',300)
 for(const slot of 'pqer')art['sangrath.'+slot]=await bitmap(study+slot+'.png',420)
 const source=fs.readFileSync('effects.template.html','utf8').replace('<body>','<body class="info-review moon-kit">').replace('/*FONTS*/',()=>['forge','hero-sheet','effect-panel'].map(k=>fs.readFileSync(k+'.css','utf8')).join('\n')+styles)
 fs.writeFileSync(out+'StarCi-Moon-Info.html',source.replace('/*APP*/',()=>'window.DATA='+JSON.stringify(data)+';window.BACKS='+JSON.stringify(backs)+';'+pack('effects-main.js','browser').replace(/<\/script/gi,'<\\/script')))
 const deck={...common}
 for(const k of ['flow','hits','heart','tank','mage','fighter','marksman','basic-attack','sangrath','sylvaren','pyrra','lirien','sangrath.q','lirien.q','lirien.r','pyrra.q','tim_khong_than','mat_na_liandry',...Object.keys(art).filter(k=>k.startsWith('liquid-'))])deck[k]=art[k]
 for(const k of ['ignite','barrier','exhaust','counterspell','haste'])deck[k]=await bitmap(root+'art/cards/'+k+'.png',450)
 const review=Object.fromEntries(Object.entries(art).filter(([k])=>/^(splash-|observatory-|status-|smith-stats|lirien\.|sangrath\.|sylvaren\.|pyrra\.|mat_na_liandry|tim_khong_than)/.test(k)))
 review['moon/spark']=common['moon/spark']
 for(const id of ['bua_lam','long-sword'])deck[id]=review[id]=art[id]
 const html=fs.readFileSync('index.template.html','utf8').replace('<body>','<body class="moon-kit info-review duel-preview">').replace('/*FONTS*/',()=>styles).replace('/*APP*/',()=>'window.SHEET='+JSON.stringify({art:review,rows:data.rows})+';window.BACKS='+JSON.stringify(backs)+';window.PAINT='+JSON.stringify(deck)+';'+pack('main.js','browser').replace(/<\/script/gi,'<\\/script'))
 fs.writeFileSync(out+'StarCi-Moon.html',html)
 if(process.argv.includes('--html'))return
 const im={}
 for(const [k,url] of Object.entries(deck)){
  if(!url)throw Error(k)
  im[k]=await loadImage(Buffer.from(url.split(',')[1],'base64'))
 }
 for(const id of ['render','duel'])fs.writeFileSync(out+'moon-'+id+'.cjs',pack(id+'.js','node'))
 const {renderer}=require('./_work/moon-render.cjs'),{game}=require('./_work/moon-duel.cjs')
 const cv=createCanvas(1920,1080),paint=renderer(cv.getContext('2d'),im,createCanvas)
 if(process.argv.includes('--film')){
   fs.writeFileSync(out+'moon-gear.cjs',pack('gear-drag.js','node'))
   return require('./moon-film.cjs')({cv,paint,game,im,createCanvas})
 }
 for(const [name,mode,equip] of [['board',0,false],['heroes',1,true],['answer',2,true],['target',1,true]]){
  const g=game(equip);g.restart(mode,0)
  if(name==='target')g.press('ice',200)
  const s=g.snapshot(500)
  paint('c',s,500,name==='board'?'atk':'')
  const bytes=cv.toBuffer('image/png')
  fs.writeFileSync(out+'moon-'+name+'.png',bytes)
  await sharp(bytes).resize(960).png().toFile(out+'moon-'+name+'-sm.png')
 }
}
run().catch(e=>{console.error(e);process.exitCode=1})
