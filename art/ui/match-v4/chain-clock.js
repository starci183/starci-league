// One read beat, then a clean board. A counter and its negated neighbour share one tear.
export function sequence(results){
 let end=0
 const beats=[]
 for(let index=0;index<results.length;index++){
  const active=results[index],next=results[index+1]
  const tear=!active.fail&&active.art==='counterspell'&&next?.cause==='negated'&&next.byLink===active.n
  const stage=results.length>1?1000:0
  const duration=tear?1860:active.fail?1150:active.skin==='attack'?1280:active.hero?1840:1460
  const start=end,cast=start+stage
  end=cast+duration
  beats.push({index,start,cast,end,tear,duration})
  if(tear)index++
 }
 return {beats,end}
}

export function atTime(timeline,elapsed){
 const b=timeline.beats.find(q=>elapsed<q.end)
 if(!b)return null
 const stage=elapsed<b.cast
 return {...b,stage,p:Math.max(0,stage?(elapsed-b.start)/(b.cast-b.start):(elapsed-b.cast)/b.duration)}
}

// The rules already ran. Draw only each link's own state change at its impact.
export function visibleState(s){
 const beat=atTime(s.timeline,s.elapsed)
 if(!beat)return s
 const link=s.results[beat.index],impact=link.hero?.58:.48
 const landed=!beat.stage&&beat.p>=impact
 const after=s.results[beat.index+(beat.tear?2:1)]?.before||s.st.units
 const units=landed?after:link.before
 const hits=landed?after.map(u=>{
   const prev=link.before.find(v=>v.uid===u.uid)||u
   return {uid:u.uid,hp:Math.round(u.hp-prev.hp),sh:Math.round(u.shield-prev.shield)}
 }):[]
 return {...s,beat,st:{...s.st,units},hits,rise:landed?(beat.p-impact)*85:0}
}
