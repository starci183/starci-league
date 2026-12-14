import assert from 'node:assert/strict'
import {atTime,visibleState} from './chain-clock.js'
import {game} from './duel.js'
import {fieldState} from './field.js'
import {rows} from './matrix.js'
import {performanceTrack,sample} from './performance.mjs'
const g=game(),s=t=>g.snapshot(t||0),tap=(key,t)=>g.press(key,t)
g.restart(0,0);tap('atk',1);assert.deepEqual(s().allowed,['B-sylvaren'])
tap('cancel',2);assert.equal(s().chosen,null);assert.equal(s().hand.length,5)
tap('atk',10);tap('B-sylvaren',12);assert.equal(s().steps.length,1)
g.tick(1512);assert.deepEqual(s().choices.map(a=>a.cardId).sort(),['counter','wall'])
tap('counter',1520);assert.equal(s().steps.length,3);g.tick(3020);g.tick(8020)
assert.deepEqual(s().results.map(r=>[r.name,r.fail]),[['Phá Phép',false],['Kiệt Sức',true],['Đánh thường',false]])
assert.equal(s().results[1].cause,'negated')
assert.equal(s().results[1].byLink,3)
const tl=s().timeline
assert.equal(tl.beats.length,2)
assert.equal(atTime(tl,100).stage,true)
assert.equal(atTime(tl,1400).tear,true)
assert.equal(atTime(tl,1400).stage,false)
assert.equal(atTime(tl,tl.beats[1].cast).index,2)
assert.equal(atTime(tl,tl.end),null)
g.restart(2,0);tap('counter',10);g.tick(1510);g.tick(6510)
assert.equal(s().results[1].byLink,2)
assert.equal(s().results[1].cause,'negated')
g.restart(1,0);tap('ice',1);assert.equal(s().allowed.length,2);assert.equal(s().st.players.A.mana,80)
assert.ok(s().chosen.forecast['B-pyrra']<340);tap('B-pyrra',2);assert.equal(s().st.players.A.mana,55)
g.restart(1,0);tap('rain',2);assert.equal(s().steps.length,1);assert.equal(s().st.players.A.mana,20)
g.restart(1,0);g.setMana(0);tap('rain',1);assert.equal(s().steps.length,0)
g.restart(1,0);tap('atk',1);assert.equal(s().chosen.caster,true);tap('A-sangrath',2);assert.equal(s().chosen.caster,false)
g.restart(2,0);tap('wall',200);assert.deepEqual(s().allowed,['A-sangrath']);tap('cancel',4100);assert.equal(s(4100).seconds,1)
g.tick(4999);assert.equal(s().phase,'respond');g.tick(5000);assert.equal(s().phase,'bot');g.tick(6500);assert.equal(s().phase,'resolve')
g.restart(2,0);tap('wall',200);tap('A-sangrath',220);assert.equal(s().steps.length,2)
g.restart(3,0);assert.equal(s().choices.length,0);g.tick(4999);assert.equal(s().phase,'respond');g.tick(5000);assert.equal(s().phase,'bot')
g.restart(2,0);tap('skip',30);g.tick(1530);assert.equal(s().phase,'resolve');g.tick(2300);assert.equal(s().phase,'resolve');g.tick(1530+s().timeline.end);assert.equal(s().phase,'done')
console.log('OK: attack, cancel, chain, targeting, forecast, Quick, mana, self / auto, pass, no cards, expiry')
const track=performanceTrack()
for(const q of track.list.filter(q=>q.label==='resolve')){
 for(const beat of q.state.timeline.beats){
   assert(beat.duration>=1000&&beat.duration<=3000)
   const view=visibleState(sample(track,q.t+beat.cast+50))
   assert.equal(view.beat.stage,false)
   assert.deepEqual(view.st.units,q.state.results[beat.index].before)
 }
}
assert.equal(track.list.filter(q=>q.label==='draw').length,3)
assert.equal(sample(track,track.duration-1).st.units.find(u=>u.heroId==='sylvaren').hp,0)
assert.equal(track.list.filter(q=>q.label==='resolve').length,7)
console.log('Replay OK: four turns, seven resolutions, Sylvaren defeated')
g.restart(0,0)
const view=(id,t)=>fieldState({...s(),st:structuredClone(s().st)},{id},t)
const counts=({hand,st:{players:{A,B}}})=>[hand.length,A.deck.length,A.grave.length,B.hand.length,B.deck.length,B.grave.length]
const deltas={
 draw:[1,-1,0,0,0,0],batch:[2,-2,0,0,0,0],peek:[1,-1,0,0,0,0],generate:[1,0,0,0,0,0],basic:[1,0,0,0,0,0],
 discard:[-1,0,1,0,0,0],cast:[-1,0,1,0,0,0],forced:[0,0,0,-2,0,2],fade:[-1,0,0,0,0,0],
 steal:[1,0,0,-1,0,0],snatch:[1,0,0,0,0,-1],mill:[0,0,0,0,-3,3],reclaim:[1,0,-1,0,0,0],
 shell:[1,0,-1,0,0,0],seed:[0,0,1,0,0,0],pass:[0,0,0,0,0,0],break:[0,0,0,0,0,0]
}
for(const {id,t1,t2,ms} of rows){
 assert.ok(0<t1&&t1<t2&&t2<ms)
 const start=counts(view(id,0)),end=counts(view(id,1))
 assert.deepEqual(end.map((n,i)=>n-start[i]),deltas[id],id)
}
assert.equal(view('pass',.99).choices.length,2)
assert.equal(view('pass',1).choices.length,0)
console.log('Field OK:',rows.length,'staged routes, counts and beat order')
