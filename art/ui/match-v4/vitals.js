// Use the same layout for the battlefield and the inspector. Each notch spans 100 HP.
export const types=[
 ['shield','Khiên chung','#f9fcff'],
 ['shieldMagic','Khiên phép','#56caff'],
 ['shieldPhysical','Khiên vật lý','#ffd354']
]
export function bar(u){
 const max=u.base.maxHp,hp=Math.max(0,Math.min(max,u.hp))
 const parts=types.map(([key,name,color])=>({name,color,amount:Math.max(0,u[key]||0)})).filter(p=>p.amount)
 const shield=parts.reduce((a,v)=>a+v.amount,0)
 const cap=Math.max(1,max,hp+shield),ticks=[]
 for(let x=100;x<cap;x+=100)ticks.push(x/cap)
 return {hp,max,parts,shield,cap,ticks}
}
export function damageTrail(){
 const history=new Map()
 return (u,time,b)=>{
   let p=history.get(u.uid)
   const total=b.hp+b.shield
   if(!p||p.max!==b.max||p.time>time||time-p.time>1500||total>p.total)
     p={time,max:b.max,total,from:total,at:time}
   if(total<p.total){
     p.from=Math.max(p.total,p.end||0)
     p.at=time
   }
   p.total=total;p.time=time
   const t=Math.min(1,Math.max(0,(time-p.at-160)/460))
   p.end=total+(p.from-total)*(1-t*t*(3-2*t))
   history.set(u.uid,p)
   return p.end
 }
}
export function drawVitals(c,b,mine,end,future){
 const cap=Math.max(b.cap,end),w=118/cap
 c.save();c.translate(-59,119);c.beginPath();c.roundRect(0,0,118,15,7);c.clip()
 c.fillStyle='#170d1a';c.fillRect(0,0,118,15)
 c.fillStyle='#ff8b68';c.fillRect(0,0,end*w,15)
 c.fillStyle=mine?'#279656':'#c73543';c.fillRect(0,0,w*b.hp,15)
 let x=b.hp
 for(const p of b.parts){
  c.fillStyle=p.color;c.fillRect(x*w,0,p.amount*w,15);c.fillStyle='#171d3577';c.fillRect(x*w,0,1,15)
  x+=p.amount
 }
 if(typeof future==='number'){c.fillStyle='#ffd996';c.fillRect(future*w,0,Math.max(b.hp-future,0)*w,15)}
 c.fillStyle='#fff5';c.fillRect(0,0,x*w,2)
 c.fillStyle='#050916a8'
 for(let i=100;i<cap;i+=100)c.fillRect(i*w,0,i%500?1.6:2.4,i%500?6:12)
 c.restore()
}
