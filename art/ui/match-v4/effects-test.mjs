import {staging,arena,pieces,ids,withoutGear} from './effects-model.js'
import {scene} from './effects-view.js'
import {renderer} from './render.js'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas')
const {art,rows,timeline}=JSON.parse(fs.readFileSync('_work/effects-data.json'))
const im={}
async function run(){
for(const [n,file] of Object.entries({Body:'BeVietnamPro-SemiBold',Title:'Spectral-Bold',Digits:'SairaCondensed-ExtraBold'}))GlobalFonts.registerFromPath('../../../cocos/assets/resources/fonts/'+file+'.ttf',n)
await Promise.all(Object.entries(art).map(async([k,s])=>im[k]=await loadImage(Buffer.from(s.split(',')[1],'base64'))))
const cv=createCanvas(1920,1080),draw=renderer(cv.getContext('2d'),im,createCanvas)
const products=new Set()
for(const x of pieces)for(const y of pieces){
 const m=arena()
 m.give(x);assert.ok(!m.pair(x,y)[1]);m.give(y)
 assert.equal(m.match(x,y),m.match(y,x))
 const c=m.craft(x,y)
 assert.equal(m.a.hand.length,1);assert.equal(m.a.actsThisTurn,0)
 products.add(c.itemId);assert.equal(c.itemId,m.match(x,y))
 m.equip(c.cid,'orrund');assert.equal(m.a.hand.length,0);assert.equal(m.unit('orrund').items[0],c.itemId)
}
assert.equal(products.size,36);assert.equal(ids.length,44)
console.log('OK 64 recipes, 36 products, equips')
for(const id of ids){
 const initial=arena(),base=structuredClone(initial.unit('lirien').base)
 initial.equip(initial.give(id).cid,'lirien')
 const old=structuredClone(initial.unit('lirien').base)
 const projected=withoutGear(initial,'lirien',0)
 assert.deepEqual(initial.unit('lirien').base,old)
 assert.deepEqual(projected.unit('lirien').base,base)
 assert.equal(projected.a.hand.length,1);assert.equal(projected.a.hand[0].itemId,id)
 projected.equip(projected.a.hand[0].cid,'lirien')
 assert.deepEqual(projected.unit('lirien').base,old)
}
const loadout=arena()
for(let i=0;i<2;i++)loadout.equip(loadout.give('tim_khong_than').cid,'lirien')
for(let i=0;i<6;i++)loadout.give('tear')
const fewer=withoutGear(loadout,'lirien',1)
assert.equal(fewer.a.hand.length,7);assert.equal(fewer.unit('lirien').hp,530)
assert.deepEqual(fewer.unit('lirien').items,['tim_khong_than'])
console.log('44 return / re-equip previews, duplicates and full hand OK')
for(let key of ['tiers','gearfx','proc','all','slot','unit','aura','card','gear']){
 const {m,shots}=staging(key)
 if(key==='tiers'){
   assert.deepEqual(shots.map(x=>x.state.units.find(u=>u.heroId==='lirien').hp),[330,410,330,530])
   assert.deepEqual(shots.map(x=>x.state.players.A.hand.length),[1,0,1,0])
 }
 if(key==='gearfx'){
   assert.deepEqual(shots.map(x=>x.action),['ready','recipes','craft','choose','equip','wearing','returnMenu','remove'])
   assert.deepEqual(shots.map(x=>x.state.players.A.hand.length),[6,6,5,5,4,4,4,5])
   assert.deepEqual(shots.map(x=>x.state.units.find(u=>u.heroId==='lirien').hp),[330,330,330,330,530,530,530,330])
 }
 if(key==='proc'){
  assert.equal(m.a.mana,190);assert.equal(m.a.hand[0].skillId,'lirien.e')
  assert.equal(m.unit('sangrath').hp,306)
 }
 if(key==='gear'){
  const c=m.craft('long-sword','glove');m.equip(c.cid,'sylvaren')
  m.equip(m.give('cloak').cid,'sylvaren');m.equip(m.give('glove').cid,'sylvaren')
  assert.throws(()=>m.equip(m.give('tear').cid,'sylvaren'))
 }
 if(key==='all'){
   assert.equal(m.unit('sangrath').stacks['lirien.prism'],3)
   assert.equal(m.unit('sangrath').lane,3)
   assert.equal(m.unit('pyrra').lane,2);assert.ok(m.unit('pyrra').hp<340)
   assert.equal(m.s.slotMarks.length,0);assert.equal(m.unit('sylvaren').stacks['orrund.auraArmor'],123)
 }
 for(const [index,b] of shots.entries())for(const ms of [420,860,b.ms-20]){
  const {state,info}=scene({m,shots,index,key,ms,gear:key==='gear',rows,timeline,now:ms})
  draw('c',state,ms)
  if(key==='tiers'&&b.motion&&ms===860){
    const close=scene({m,shots,index,key,ms:1215,gear:false,rows,timeline,now:1215})
    draw('c',close.state,1215)
    let thumb=createCanvas(820,460);thumb.getContext('2d').drawImage(cv,0,0,820,460)
    fs.writeFileSync('_work/tier-'+index+'-sm.jpg',thumb.toBuffer('image/jpeg',95))
  }
  if(ms===b.ms-20&&['all','card','gear','proc'].includes(key)){
   let thumb=createCanvas(890,501);thumb.getContext('2d').drawImage(cv,0,0,890,501)
   fs.writeFileSync('_work/lab-'+b.action+'-sm.jpg',thumb.toBuffer('image/jpeg',92))
  }
 }
 console.log(key,'OK')
}
}
run().catch(e=>{console.error(e);process.exitCode=1})

