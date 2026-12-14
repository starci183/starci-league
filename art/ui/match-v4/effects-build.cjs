const fs=require('fs'),sharp=require('sharp'),esbuild=require('esbuild')
const root='../../../cocos/assets/resources/'
const {ids,data}=esbuild.buildSync&&(()=>{const out=esbuild.buildSync({entryPoints:['effects-model.js'],bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text;const m={exports:{}};new Function('module','exports',out)(m,m.exports);return m.exports})()
const rows={}
for(const line of fs.readFileSync('../../../docs/ITEMS.md','utf8').split(/\r?\n/)){
 const id=line.match(/^\| .+?\(\x60([^\x60]+)\x60\)/)?.[1];if(!ids.includes(id))continue
 const [,name,,stats,txt]=line.split('|').map(s=>s.trim())
 rows[id]={name:name.split(' (')[0],stats,txt:txt.replace(/\{(p\d+)\}/g,(_,key)=>{
   const n=data[id][key];if(n==null)throw Error(id+key)
   return (n>0&&n<1?Number((n*100).toFixed(3))+'%':String(n).replace('.',','))
 }).replace(' (`RULES.critDamage`)','').replace(/; /g,', ').replace(/: /g,', ').replaceAll('Standby Phase','pha Chuẩn bị').replace(/^Liên tục, /,'')}
}
if(Object.keys(rows).length!==44)throw Error('items')
const groups={'sylvaren/q':['tip-q','qburst','aura-trail','leaves'],'sylvaren/p':['rune','bloom'],'lirien-vc/p':['gem','rings'],'lirien-vc/q':['shard','burst','ribbon-arc'],'orrund/p':['p-heart','p-halo','p-plate1','p-plate2','p-rim'],'orrund/r':['r-burst','r-crack0','r-peak','r-glow','r-ember']}
;(async()=>{
 const art={},timeline={}
 Object.entries(require('./equipment-names.json')).forEach(([id,name])=>{rows[id].name=name})
 const add=async(id,file,w=256,frame)=>{
  let pic=sharp(file)
  if(frame){const {x:left,y:top,w:width,h:height}=frame;pic=pic.extract({left,top,width,height})}
  const buf=await pic.resize(w,w,{fit:'inside',withoutEnlargement:true}).webp({quality:94,alphaQuality:100}).toBuffer()
  art[id]='data:image/webp;base64,'+buf.toString('base64')
 }
 await add('forge','assets/forge.png',1536)
 await add('smith-stats','assets/hero-glyphs-v6.png',480)
 await add('observatory-lirien','assets/observatory-lirien.png',1440)
 const slices=require('./assets/forge-kit/slices.json')
 await add('gear-lights','assets/gear-lights-1-spritesheet.png',1536)
 for(const [k,v] of Object.entries(slices))await add('smith-'+k,'assets/forge-kit/'+v.file,1280)
 for(const k of ['btn-gold','btn-sec','btn-off','btn-teal'])await add(k,'../match-v3/kit5/panels/'+k+'.png',480)
 for(const k of ['chip','chip-on','tag','arrow','tile','tile-on'])await add('ui-'+k,'../lobby/kit/controls/'+k+'.png',460)
 for(const [group,names] of Object.entries(groups)){
  const src=root+'vfx/'+group+'-1-spritesheet'
  const {items}=require(src+'.json')
  for(const name of names){
    const {frames,blend}=items[name];timeline[name]={count:frames.length,blend}
    await Promise.all(frames.map((f,i)=>add(name+i,src+'.png',340,f)))
  }
 }
 for(const k of ['board-clean','flow-1-spritesheet','hits-1-spritesheet'])await add(k.split('-')[0],'assets/'+k+'.png',2048)
 for(const k of Object.keys(require('./assets/slices.json').c))await add('c/'+k,'assets/c/'+k+'.png',900)
 for(const k of fs.readdirSync('assets/frames').filter(f=>f.endsWith('.png')))await add(k.slice(0,-4),'assets/frames/'+k,780)
 for(const id of ['sangrath','pyrra','brannoch','sylvaren','lirien','orrund']){
  await add(id,root+'art/heroes/'+id+'/portrait.jpg',490)
  await add('splash-'+id,root+'art/heroes/'+id+'/card.jpg',600)
  for(const n of ['p','q','e','r'])await add(id+'.'+n,root+'art/heroes/'+id+'/'+n+'.png',340)
 }
 for(const k of ['tank','fighter','marksman','mage'])await add(k,root+'skin/roles/'+k+'.png')
 for(const k of ['silence','root','frost','blind'])await add('status-'+k,root+'status/badge/'+k+'.png')
 for(const k of [...ids,'silence','root','frost','blind','sanctuary','basic-attack']){
  const newArt='assets/items-v5/'+k+'-256.png'
  const hp=fs.existsSync(newArt)?newArt:'assets/vitality/'+k+'.png'
  await add(k,fs.existsSync(hp)?hp:root+'art/cards/'+k+'.png',300)
 }
 for(const k of ['front','back','bub-0','bub-1','bub-2','bub-3'])await add('liquid-'+k,root+'skin/kit5/fx/liquid-'+k+'.png',600)
 await add('heart',root+'skin/kit5/bar/pip-on.png');await add('quick-medal',root+'skin/kit5/cards/quick-medal.png')
 fs.writeFileSync('_work/effects-data.json',JSON.stringify({art,timeline,rows,slices}));console.log(Object.keys(art).length)
})().catch(e=>{console.error(e);process.exitCode=1})
