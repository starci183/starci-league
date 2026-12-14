import {game} from './duel.js'
import {applyAction,legalActions} from '../../../packages/shared/src/bot/index.ts'
export function performanceTrack(){
 const g=game();g.restart(1,0)
 const {replay:r}=g,world=r.world,st=world.state
 for(const p of Object.values(st.players))p.deck=p.deck.map((c,i)=>({cid:c.cid,kind:'spell',spellId:i%2?'barrier':'ignite'}))
 st.players.B.hand=[...st.players.B.hand.slice(0,2),{kind:'skill',cid:'pyrq',heroId:'pyrra',skillId:'pyrra.q'},{kind:'attack',cid:'pyratk'}]
 let t=0
 const list=[]
 function shot(duration,label,extra={}){
   const a=g.snapshot(t)
   const {hero,...plain}=a
   list.push({t,duration,label,hero,state:structuredClone(plain),extra})
   t+=duration
 }
 function side(k){r.setPhase(k)}
 function act(owner,cid,target,attacker){
  const moves=legalActions(world,owner)
  const a=moves.find(x=>x.cardId===cid&&(!target||x.targetUids?.includes(target)||x.targetUid===target)&&(!attacker||x.attackerUid===attacker)&&!x.innerTargetUids?.length)
  if(!a)throw Error(JSON.stringify({owner,cid,target,attacker,moves,hand:st.players[owner].hand}))
  if(owner==='A'&&target){
   g.press(cid,t)
   if(g.snapshot(t).chosen?.caster){shot(520,'attacker');g.press(attacker,t)}
   shot(950,'aim',{hover:target})
  }
  r.commit(owner,a,t)
  shot(1040,'cast '+cid)
 }
 function pass(){
   const who=st.priority,prev=structuredClone(st.units)
   r.commit(who,{type:'pass'},t)
   if(!st.chain.length){
    shot(g.snapshot(t).timeline.end,'resolve',{prev,exchange:r.exchange})
    g.tick(t);side(st.turn==='A'?'play':'foe');shot(970,'damage')
   }else shot(590,'pass')
 }
 function finish(){
   pass();pass()
 }
 function turn(){
   const ids=st.players.A.hand.map(c=>c.cid)
   const prev=structuredClone(st.players)
   applyAction(world,st.turn,{type:'endTurn'})
   for(const who of ['A','B'])if(st.phase==='summon'&&legalActions(world,who).some(a=>a.type==='skipSummon'))applyAction(world,who,{type:'skipSummon'})
   if(st.step==='standby'&&legalActions(world,st.turn).some(a=>a.type==='endStandby'))applyAction(world,st.turn,{type:'endStandby'})
   side(st.turn==='A'?'play':'foe')
   const fresh=st.players.A.hand.filter(c=>!ids.includes(c.cid)).map(c=>c.cid)
   shot(1650,'draw',{fresh,prev,turn:st.turn})
 }
 shot(1300,'open')
 act('A','ice','B-sylvaren');act('B','slow','A-sangrath');shot(850,'choose counter');act('A','counter');finish()
 act('A','atk','B-sylvaren','A-sangrath');finish();turn()
 act('B','pyrq','A-sangrath');act('A','wall','A-sangrath');finish()
 act('B',legalActions(world,'B').find(a=>a.type==='attack'&&a.attackerUid==='B-pyrra').cardId,'A-lirien','B-pyrra');finish();turn()
 act('B','burn','A-sangrath');finish();turn()
 act('A','rain');finish()
 act('A',st.players.A.hand.find(c=>c.skillId==='sangrath.q').cid);finish()
 shot(1550,'end')
 return {duration:t,list}
}
export function sample(track,t){
 const q=track.list.findLast(s=>s.t<=t)||track.list[0],delta=t-q.t,s=q.state
 const v={...s,st:{...s.st},hero:q.hero,elapsed:s.elapsed+delta,seconds:Math.max(0,Math.ceil((s.fraction*5000-delta)/1000)),fraction:Math.max(0,s.fraction-delta/5000)}
 if(q.label==='damage'){v.hits=s.hits;v.rise=delta*.044}
 else v.hits=[]
 if(q.label==='draw')v.deal={fresh:q.extra.fresh,prev:q.extra.prev,turn:q.extra.turn,dt:delta}
 if(q.label==='open')v.arrival=delta
 return v
}
