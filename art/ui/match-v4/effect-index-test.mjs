import assert from 'node:assert/strict'
import {trial} from './triple.js'
import {bar,damageTrail} from './vitals.js'
import {sampleEffects,grouped,tickEffects,shown} from './effect-index.js'
import {dealDamage,swapLanes} from '../../../packages/shared/src/engine/combat.ts'
import {readFileSync} from 'node:fs'
import {forUnit,sections,castBarrier} from './inspect-v8.js'
import {applyStatus,removeStatus} from '../../../packages/shared/src/engine/combat.ts'
const {art}=JSON.parse(readFileSync('_work/effects-data.json','utf8'))
const m=trial(3),u=m.unit('lirien'),v=m.unit('sylvaren')
let data=sampleEffects(u)
assert.equal(castBarrier(m.w,u,data),undefined)
assert(applyStatus(m.w,u,'silence',1))
assert.equal(castBarrier(m.w,u,data)?.name,'Câm Lặng')
assert.equal(castBarrier(m.w,v,data),undefined)
removeStatus(m.w,u,'silence')
assert.equal(castBarrier(m.w,u,data),undefined)
for(const effect of data)assert(art[effect.icon],effect.icon)
assert.deepEqual(grouped(data).map(g=>g.items.length),[10,10,10])
for(const mode of ['a','b','c','d']){
 const all=sections(forUnit(grouped(data),u),mode,u.lane).flatMap(([,a])=>a)
 assert.equal(all.length,30)
 assert.equal(new Set(all.map(r=>r.id)).size,30)
}
assert.equal(forUnit(grouped(data),m.unit('pyrra')).length,0)
for(const g of grouped(data))assert.equal(shown(g.items)[2].more,8)
for(let n=0;n<=40;n++){
 const a=shown(Array.from({length:n},()=>({})))
 assert(a.length<=3)
 assert.equal(a.reduce((s,r)=>s+(r.more||1),0),n)
}
assert(swapLanes(m.w,u,v))
assert.equal(forUnit(grouped(data),u).length,20)
assert.equal(forUnit(grouped(data),v).length,20)
assert(!forUnit(grouped(data),u).some(e=>e.scope==='slot'))
assert(!forUnit(grouped(data),v).some(e=>e.scope==='hero'))
assert.equal(grouped(data).find(g=>g.scope==='slot').owner,v.side+'-'+v.lane)
assert.equal(grouped(data).find(g=>g.scope==='hero').owner,u.uid)
for(let i=0;i<5;i++)data=tickEffects(data)
assert(grouped(data).every(g=>g.items.every(r=>r.turns===null)))
for(const [type,raw,target] of [['physical',255,[430,0,100,0]],['magic',204,[440,10,0,80]],['true',150,[350,0,100,80]]]){
 Object.assign(u,{hp:440,shield:60,shieldMagic:100,shieldPhysical:80})
 const trail=damageTrail()
 const b=bar(u)
 assert.equal(b.cap,680)
 assert.equal(b.ticks.length,6)
 assert.equal(trail(u,0,b),680)
 dealDamage(m.w,null,u,raw,type,null)
 assert.deepEqual([u.hp,u.shield,u.shieldMagic,u.shieldPhysical],target)
 assert.equal(trail(u,55,bar(u)),680)
 assert.equal(trail(u,800,bar(u)),530)
}
u.hp=680
assert.equal(bar(u).cap,860)
console.log('OK: 30 anchors, overflow to 40, swap, expiry, general/magic/physical shields, damage trail, overflow HP')
