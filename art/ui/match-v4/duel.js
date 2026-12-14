// A small playtest driven by the real StarCi rules, trimmed to one exchange at a time.
import {allPlugins} from '../../../packages/shared/src/content/index.ts'
import {recordingHost} from '../../../packages/shared/src/online.ts'
import {RULES,createGame,getHero,equipItem,wornStats} from '../../../packages/shared/src/engine/index.ts'
import itemNames from './equipment-names.json'
import {applyAction,legalActions,cloneWorld} from '../../../packages/shared/src/bot/index.ts'
import {sequence} from './chain-clock.js'
import {fighterOpenings} from '../../../packages/shared/src/engine/game.ts'
const states=new Map()
const {host,record}=recordingHost(allPlugins,(n,state)=>states.set(n,structuredClone(state.units)))
const card=(cid,kind,id)=>kind==='spell'?{cid,kind,spellId:id}:kind==='skill'?{cid,kind,heroId:id.split('.')[0],skillId:id}:{cid,kind}
const cards=[card('atk','attack'),card('q','skill','sangrath.q'),card('fire','spell','ignite'),card('wall','spell','barrier'),card('counter','spell','counterspell')]
const lirien=[card('atk','attack'),card('ice','skill','lirien.q'),card('rain','skill','lirien.r'),...cards.slice(3)]
const timeout=RULES.chainAnswer.playerSeconds*1000
export const scenarios=['Khai cuộc','Tung chiêu','Nối chuỗi','Không có lá nối']
// Return a detached preview so cancel cannot change the hand, equipment or HP.
export function removalPreview(w,id,slot){
 const next=cloneWorld(w,912),a=next.state.players.A
 const unit=hero=>next.state.units.find(u=>u.side==='A'&&u.heroId===hero)
 const target=unit(id),itemId=target?.items?.[slot]
 if(!itemId||target.hp<=0||target.token)return null
 target.items.splice(slot,1)
 for(const [k,v] of Object.entries(wornStats(next.host.items.get(itemId))))target.base[k]-=v
 target.hp=Math.min(target.hp,target.base.maxHp)
 let cid='training-item',n=0
 while(a.hand.some(c=>c.cid===cid))cid='training-item-'+(++n)
 a.hand.push({cid,kind:'item',itemId})
 return {w:next,a,unit}
}
export function game(trainingItems=false){
 let world,st,mode,phase,chosen,choices,deadline=0,next=0,botUsed=false,results=[],steps=[],hits=[],start=0,info='',resultAt=0
 let intro=-1,flight=null,exchange=null,timeline=null
 const def=c=>c.kind==='spell'?host.spells.get(c.spellId):c.kind==='skill'?host.skills.get(c.skillId):null
 function face(c){
   if(c.kind==='item')return {id:c.cid,art:c.itemId,name:itemNames[c.itemId],skin:'item'}
   const d=def(c),hero=c.heroId
   return {id:c.cid,name:d?.name||'Đánh thường',art:hero?c.skillId:c.spellId||'basic-attack',skin:hero?'skill-'+d.slot.toLowerCase():c.kind,
    quick:d?.speed==='quick',cost:hero?(c.fixedCost??(typeof d.cost==='number'?d.cost:0)):null,hero,temp:!!c.temp}
 }
 const moves=side=>legalActions(world,side).filter(a=>a.cardId&& !a.innerTargetUids?.length)
 const targets=a=>a.type==='attack'?[a.targetUid]:a.type==='equip'?[a.unitUid]:a.targetUids||[]
 const by=uid=>st.units.find(u=>u.uid===uid)
 const hero=u=>host.heroes.get(u.heroId).name
 const active=()=>phase==='play'||phase==='respond'
 function prepare(opts,id,caster=false){
  const forecast={}
  if(!caster && phase==='play')for(const a of opts){
    const sim=cloneWorld(world,912)
    applyAction(sim,'A',a)
    for(let n=0;n<2&&sim.state.priority;n++)applyAction(sim,sim.state.priority,{type:'pass'})
    for(const uid of targets(a)){
      const target=sim.state.units.find(u=>u.uid===uid)
      if(target&&target.hp<by(uid).hp)forecast[uid]=Math.round(target.hp)
    }
  }
  chosen={opts,id,caster,forecast}
 }
 const refresh=()=>{choices=active()?moves('A'):[];chosen=null}
 function restart(m,t,gearTrial=false){
  intro=-1;flight=null;timeline=null
  mode=m;world=createGame(host,{seed:912,sharedAttacks:40,rosters:{A:['sangrath','lirien'],B:['sylvaren','pyrra']}})
  st=world.state
  Object.assign(st,{openLanes:m===1?[1,2]:[2],round:m===1?5:1,phase:'main',step:'main',turn:m>1?'B':'A',priority:null,chain:[],units:[],passes:0,log:[]})
  for(const side of ['A','B']){
   const p=st.players[side]
   Object.assign(p,{mana:80,actsThisTurn:0,turnsTaken:1,grave:[],pendingSummon:undefined})
   for(const [i,id] of p.roster.slice(0,m===1?2:1).entries()){
     const h=getHero(host,id)
     st.units.push({uid:side+'-'+id,heroId:id,side,lane:2-i,role:h.role,damageType:h.damageType,base:{...h.stats},hp:h.stats.maxHp,shield:0,statuses:[],stacks:{},respawnRound:null,cardlessUsed:false})
   }
  }
  st.players.A.hand=structuredClone(m===1?lirien:m===3?[...cards.slice(0,3),card('haste','spell','haste')]:cards)
  st.players.B.hand=[card('slow','spell','exhaust'),card('burn','spell','ignite'),...['b1','b2','b3'].map(cid=>card(cid,'attack'))]
  if(trainingItems&&m<2)st.players.A.hand.push({cid:'training-item',kind:'item',itemId:m===1?'mat_na_liandry':'tim_khong_than'})
  if(trainingItems&&gearTrial&&m===1){
    st.players.A.hand=[...st.players.A.hand.slice(0,2),...['tim_khong_than','bua_lam','mat_na_liandry','long-sword'].map((itemId,i)=>({cid:'loadout-'+i,kind:'item',itemId}))]
  }
  deadline=next=resultAt=0;phase='play';results=[];steps=[];hits=[];info='';botUsed=false;refresh()
  if(m>=2)openBot(t)
 }
 function sangrathTrial(kind,t){
   restart(0,t)
   botUsed=true
   st.players.A.hand=[cards[0],cards[1],card('guard','skill','sangrath.e'),card('reborn','skill','sangrath.r')]
   const u=by('A-sangrath'),foe=by('B-sylvaren')
   if(kind==='blocked')foe.shield=500
   if(kind==='opening'){
     st.rngSeed=7
     fighterOpenings(world,'A')
     const link=st.chain.at(-1)
     if(!link)throw Error('Missing seeded opener')
     steps.push({...face(cards[0]),side:'A',from:u.uid,targets:link.targetUids})
   }else if(kind==='guard'){
     st.turn='B'
     const action=moves('B').find(a=>a.type==='attack'&&a.targetUid===u.uid)
     if(!action)throw Error('Missing incoming attack')
     commit('B',action,t)
     press('guard',t)
   }else{
     refresh()
     press(kind==='blocked'?'q':kind,t)
   }
   if(!st.chain.length)throw Error('Missing Sangrath link '+kind)
   commit(st.priority,{type:'pass'},t)
   commit(st.priority,{type:'pass'},t)
 }
 function openBot(t){
   botUsed=true
   const a=moves('B').find(a=>a.cardId==='burn'&&targets(a).includes('A-sangrath'))
   if(a)commit('B',a,t)
   else{phase='done';refresh()}
 }
 function commit(side,a,t){
   const p=st.players[side]
   if(a.type==='equip'){applyAction(world,side,a);chosen=null;refresh();return}
   if(a.type!=='pass'){
    const c=p.hand.find(c=>c.cid===a.cardId)
    const item={...face(c),side,from:a.casterUid||a.attackerUid}
    flight={item,t,index:p.hand.indexOf(c),count:p.hand.length}
    applyAction(world,side,a)
    item.targets=st.chain.at(-1)?.targetUids||[]
    steps.push(item)
   }else{
     const oldState=structuredClone(st),before=oldState.units
     states.clear()
     const events=record(()=>applyAction(world,side,a))
     if(!st.chain.length){
       exchange={before:oldState,events:structuredClone(events),after:structuredClone(st)}
       results=steps.slice().reverse().map((e,i)=>{
         const n=steps.length-i,miss=events.find(ev=>ev.type==='linkFizzled'&&ev.n===n)
         // byLink on the event tracks blocking statuses. A spell counter modifies the link immediately below.
         const source=miss?.link.mod?.bySkillId
         const byLink=miss?.cause==='negated'&&source==='counterspell'&&steps[n]?.art===source?n+1:miss?.byLink
         const start=events.findIndex(ev=>ev.type==='linkResolving'&&ev.n===n)
         const end=events.findIndex((ev,j)=>j>start&&ev.type==='linkResolving')
         const local=start<0?[]:events.slice(start+1,end<0?undefined:end)
         const costs=local.filter(ev=>ev.type==='hpPaid'&&ev.unit.uid===e.from)
         const heals=local.filter(ev=>ev.type==='healed'&&ev.target.uid===e.from&&ev.source?.uid===e.from)
         const paid=costs.reduce((a,b)=>a+b.amount,0),healed=heals.reduce((a,b)=>a+b.amount,0)
         return {...e,n,before:states.get(n)??before,paid,healed,fail:!!miss,cause:miss?.cause,byLink}
       })
       hits=before.map(u=>({uid:u.uid,hp:Math.round((by(u.uid)?.hp||0)-u.hp),sh:Math.round((by(u.uid)?.shield||0)-u.shield)}))
       timeline=sequence(results,st.units)
       phase='resolve';start=t;next=t+timeline.end;steps=[];deadline=0;refresh();return
     }
   }
   if(st.priority==='B'){phase='bot';next=t+RULES.chainAnswer.botMs;deadline=0}
   else{phase='respond';deadline=t+timeout}
   info='';refresh()
 }
 function tick(t){
   if(phase==='draw'&&t>=next){phase='play';intro=-1;refresh()}
   else if(phase==='bot'&&t>=next){
    const reply=!botUsed&&moves('B').find(a=>a.cardId==='slow'&&targets(a).includes('A-sangrath'))
    botUsed=true;commit('B',reply||{type:'pass'},t)
   }else if(phase==='respond'&&t>=deadline)commit('A',{type:'pass'},t)
   else if(phase==='resolve'&&t>=next){resultAt=t;phase=st.turn==='B'||st.winner?'done':'play';refresh()}
 }
 function press(k,t){
  tick(t)
  if(k==='reset'){restart(mode,t);return}
  if(k==='skip'&&phase==='respond'){commit('A',{type:'pass'},t);return}
  if(k==='end'&&phase==='play'&&!chosen){
    // Move to the canned Bot opening for the next demonstration.
    restart(2,t);return
  }
  if(!active())return
  if(k==='cancel'||chosen?.id===k){chosen=null;return}
  if(chosen&&by(k)){
    const opts=chosen.opts.filter(a=>chosen.caster?a.attackerUid===k:targets(a).includes(k))
    if(!opts.length)return
    if(chosen.caster){
      if(by(k).role!=='marksman'){commit('A',opts[0],t);return}
      prepare(opts,chosen.id);return
    }
    commit('A',opts[0],t);return
  }
  if(chosen)return
  const opts=choices.filter(a=>a.cardId===k)
  if(!opts.length)return
  if(opts[0].type==='attack'&&new Set(opts.map(a=>a.attackerUid)).size===1&&by(opts[0].attackerUid).role!=='marksman'){
    commit('A',opts[0],t);return
  }
  if(!targets(opts[0]).length){commit('A',opts[0],t);return}
  prepare(opts,k,new Set(opts.map(a=>a.attackerUid)).size>1)
 }
 function snapshot(t){
  const allowed=chosen?[...new Set(chosen.opts.flatMap(a=>chosen.caster?[a.attackerUid]:targets(a)))]:[]
  return {mode,st,phase,chosen,allowed,choices,steps,results,timeline,flight,intro:t-intro,elapsed:t-start,hits:[],hand:st.players.A.hand.map(face),hero,
   seconds:Math.max(0,Math.ceil((deadline-t)/1000)),fraction:Math.max(0,(deadline-t)/timeout),rounds:RULES.summonRounds,lanes:RULES.laneOrder}
 }
 function draw(t){restart(0,t);intro=t;phase='draw';next=t+2000;refresh()}
 function dropItem(cardId,uid,t){
   if(phase!=='play'||chosen)return false
   const action=choices.find(a=>a.type==='equip'&&a.cardId===cardId&&a.unitUid===uid)
   if(!action)return false
   commit('A',action,t)
   return true
 }
 function trainingModel(w=world){
   const a=w.state.players.A,unit=id=>w.state.units.find(u=>u.side==='A'&&u.heroId===id)
   const preview=(id,{hand,slot})=>{
     if(phase!=='play'||!trainingItems)return null
     if(slot!=null)return removalPreview(w,id,slot)
     const next=trainingModel(cloneWorld(w,912)),target=next.unit(id)
     if(!target||target.hp<=0)return null
     const worn=target.items??=[]
     if(hand!=null){
       if(worn.length>=RULES.itemSlots||next.a.hand[hand]?.kind!=='item')return null
       equipItem(next.w,'A',next.a.hand[hand].cid,target.uid)
     }else return null
     return next
   }
   return {w,a,unit,slots:RULES.itemSlots,preview}
 }
 function acceptPreview(next){
   if(phase!=='play'||!trainingItems)return
   // Preserve the current world's random stream and all state outside the training equipment.
   const p=next.w.state.players.A
   Object.assign(st.players.A,{hand:p.hand,actsThisTurn:p.actsThisTurn})
   for(const u of st.units.filter(u=>u.side==='A')){
    const n=next.unit(u.heroId)
    Object.assign(u,{items:n.items,base:n.base,hp:n.hp})
   }
   chosen=null;refresh()
 }
 const replay={get world(){return world},get exchange(){return exchange},commit,refresh,setPhase:k=>{phase=k;refresh()}}
 return {restart,draw,tick,press,dropItem,snapshot,replay,record,trainingModel,acceptPreview,sangrathTrial,setMana:v=>{st.players.A.mana=v;const prev=chosen;refresh();if(prev&&choices.some(a=>a.cardId===prev.id))chosen=prev}}
}
