const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas')
const {renderer}=require('./_work/moon-render.cjs')
const {arena}=require('./effects-model.js')
const root='../../../cocos/assets/resources/',out='_work/moon-cards/',skin='assets/moon/'
const model=arena(),book=require('./_work/skills.json'),{rows,art}=require('./_work/effects-data.json')
GlobalFonts.registerFromPath(path.resolve(root+'fonts/Alegreya-Variable.ttf'),'Ink')
async function run(){
 const im={},cards=[]
 for(const name of Object.keys(require('./assets/moon/slices.json')))im['moon/'+name]=await loadImage(skin+name+'.png')
 im.medal=im['moon/medal']
 for(const role of ['assassin','fighter','mage','marksman','support','tank'])im[role]=await loadImage(root+'skin/roles/'+role+'.png')
 const sheets={}
 async function draw(kind,id,file,d,u){
   const dir=out+kind+'/'
   fs.mkdirSync(dir,{recursive:true})
   im[id]=await loadImage(file)
   const w=u?188:180,h=u?266:264
   const cv=createCanvas(w*2,h*2),c=cv.getContext('2d')
   c.scale(2,2);c.translate(w/2,h/2-(u?8:0))
   renderer(c,im,createCanvas).printFace({...d,art:id},u)
   assert.equal(c.getImageData(0,0,1,1).data[3],0)
   assert.equal(c.getImageData(w,h,1,1).data[3],255)
   fs.writeFileSync(dir+id+'.png',cv.toBuffer('image/png'))
   const sheet=sheets[kind],i=sheet.n++,ctx=sheet.canvas.getContext('2d')
   ctx.drawImage(cv,14+i%sheet.cols*216+(188-w)/2,14+Math.floor(i/sheet.cols)*294,w,h)
   cards.push({kind,id,name:d.name,slot:d.slot,hero:d.hero,mana:d.cost,speed:d.speed,file:kind+'/'+id+'.png'})
   if(!u)delete im[id]
 }
 for(const [kind,n,cols] of [['heroes',25,5],['skills',100,10],['items',44,8],['spells',31,8]]){
  const canvas=createCanvas(cols*216,Math.ceil(n/cols)*294),ctx=canvas.getContext('2d')
  ctx.fillStyle='#171727';ctx.fillRect(0,0,canvas.width,canvas.height)
  sheets[kind]={canvas,n:0,cols,expected:n}
 }
 for(const [id,h] of Object.entries(book)){
  const role=model.w.host.heroes.get(id).role
  await draw('heroes',id,root+'art/heroes/'+id+'/portrait.jpg',h,{heroId:id,uid:id,role,base:h.stats,hp:h.stats.maxHp,side:'A',lane:2,statuses:[]})
  for(const a of h.skills)await draw('skills',a.id,root+'art/heroes/'+id+'/'+a.slot.toLowerCase()+'.png',{...a,hero:id,cost:a.mana,quick:a.speed==='Nhanh',skin:'skill-'+a.slot.toLowerCase()})
 }
 for(const [id,row] of Object.entries(rows))await draw('items',id,Buffer.from(art[id].split(',')[1],'base64'),{name:row.name,skin:'item'})
 for(const [id,a] of model.w.host.spells)await draw('spells',id,root+'art/cards/'+id+'.png',{name:a.name,skin:'spell',speed:a.speed,quick:a.speed==='quick'})
 await draw('spells','basic-attack',root+'art/cards/basic-attack.png',{name:'Đánh thường',skin:'attack'})
 for(const [kind,s] of Object.entries(sheets)){
  assert.equal(s.n,s.expected)
  fs.writeFileSync(out+kind+'.jpg',s.canvas.toBuffer('image/jpeg',94))
 }
 fs.writeFileSync(out+'index.json',JSON.stringify(cards,null,2))
 console.log('Verified and rendered',cards.length,'faces')
}
run().catch(e=>{console.error(e);process.exitCode=1})
