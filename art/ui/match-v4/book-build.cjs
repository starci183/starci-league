const fs=require('fs'),sharp=require('sharp'),assert=require('node:assert/strict'),esbuild=require('esbuild')
const path='../../../cocos/assets/resources/',{art}=JSON.parse(fs.readFileSync('_work/effects-data.json'))
const {skills,arena,heroStats}=(()=>{const code=esbuild.buildSync({stdin:{contents:"export * from './skill-book.js';export * from './effects-model.js'",resolveDir:process.cwd()},bundle:true,platform:'node',format:'cjs',write:false}).outputFiles[0].text;const m={exports:{}};new Function('module','exports',code)(m,m.exports);return m.exports})()
const m=arena(),heroes={},pics={},names=new Set()
const css=Object.entries({Body:'BeVietnamPro-SemiBold',Title:'Spectral-Bold',Digits:'SairaCondensed-ExtraBold'}).map(([n,f])=>'@font-face{font-family:'+n+';src:url(data:font/ttf;base64,'+fs.readFileSync(path+'fonts/'+f+'.ttf').toString('base64')+')}').join('')
;(async()=>{
const pic=async(id,f,w)=>{pics[id]='data:image/webp;base64,'+(await sharp(f).resize(w).webp({quality:91}).toBuffer()).toString('base64')}
for(const k of ['forge','ui-chip','ui-chip-on','btn-sec','btn-gold','ui-arrow','board','skill-q','skill-e','skill-r','skill-q-win','skill-e-win','skill-r-win','spell','spell-win'])pics[k]=art[k]
assert.equal(Object.keys(skills).length,m.w.host.heroes.size)
for(const [id,list] of Object.entries(skills)){
 const h=m.w.host.heroes.get(id);assert.equal(list.length,4)
 heroes[id]={name:h.name,role:({mage:'Pháp sư',fighter:'Đấu sĩ',tank:'Đỡ đòn',assassin:'Sát thủ',marksman:'Xạ thủ',support:'Hỗ trợ'})[h.role],stats:h.stats,skills:[]}
 await pic(id,path+'art/heroes/'+id+'/portrait.jpg',180)
 await Promise.all(list.map(async([name,when,effect],i)=>{
  const k='pqer'[i],slot=k.toUpperCase(),sid=id+'.'+k,skill=h.skills[slot]
  assert.ok(name&&when&&effect&&!names.has(name),sid);names.add(name)
  if(i)assert.equal(skill.id,sid)
  const mana=i?(typeof skill.cost==='number'?skill.cost:heroStats[id][k+'0']):null
  if(i)assert.ok(Number.isFinite(mana),sid)
  heroes[id].skills[i]={id:sid,slot,name,when,effect,mana,speed:!i?'Nội tại':sid==='aurelle.r'?'Trực tiếp':skill.speed==='quick'?'Nhanh':'Thường'}
  await pic(sid,path+'art/heroes/'+id+'/'+k+'.png',360)
 }))
}
const src=fs.readFileSync('book.template.html','utf8').replace('/*FONTS*/',()=>css).replace('/*DATA*/',()=>'const heroes='+JSON.stringify(heroes)+',pics='+JSON.stringify(pics))
fs.writeFileSync('_work/skills.html',src);fs.writeFileSync('_work/skills.json',JSON.stringify(heroes,null,2))
console.log(Object.keys(heroes).length,'heroes',names.size,'distinct skill names',src.length)
})().catch(e=>{console.error(e);process.exitCode=1})
