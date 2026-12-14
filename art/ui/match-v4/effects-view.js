import L from './layouts.json'
import {RULES} from '../../../packages/shared/src/engine/index.ts'
import {skills} from './skill-book.js'
import {gearMotion} from './gear-motion.js'
import {gearPanel} from './gear-panel.js'
import {drawGroups} from './effect-index.js'
import {pieces} from './effects-model.js'
const layout={...L.c,rows:[235,612],hero:158,step:263,hand:[960,925,155,172,0],count:[960,773],turn:[961,38,385]}
const sat=t=>Math.max(0,Math.min(1,t)),ease=t=>sat(t)**2*(3-2*sat(t)),num=n=>Number(n.toFixed(1)).toLocaleString('vi-VN')
const cc={silence:['Câm Lặng','Không thể tung chiêu.'],root:['Xích Chân','Không thể đánh thường.'],blind:['Mù Lòa','Đòn đánh thường trượt.'],frost:['Băng Giá','Giảm 15% sát thương đánh thường và 8% sát thương chiêu.']}
export function scene({m,shots,index,ms,key,gear,selected,hover,rows,timeline,flight,now,groups}){
 const shot=shots[index],before=shots[Math.max(index-1,0)].state,action=shot.action,swap=action==='swap'
 const timing={arrow:690,shards:610,swap:0,detonate:560,mountain:710,sanctuary:625,start:0,worn:0,ashes:690,blue:930}
 const at=key==='tiers'?0:timing[action]??520
 let st=gear?m.s:ms<at?before:shot.state
 const old=flight?.old||before
 const motion=flight?{...flight,elapsed:now-flight.start}:shot.motion?{...shot.motion,elapsed:ms}:null
 if(motion){
   const result=gear?m.s:shot.state
   const d=motion.kind==='equip'?old.players.A.hand[motion.index]:result.players.A.hand.at(-1)
   motion.d={id:d.cid,name:rows[d.itemId].name,skin:'item',art:d.itemId,component:pieces.includes(d.itemId)}
   st={...result,units:motion.elapsed<(motion.kind==='equip'?1190:motion.kind==='remove'?694:0)?old.units:result.units}
 }
 const shardCount=action==='shards'?Math.max(0,Math.min(shot.damage.length,1+Math.floor((ms-610)/310))):0
 if(shardCount&&shardCount<shot.damage.length){
   const rest=shot.damage.slice(shardCount).reduce((a,b)=>a+b,0)
   st={...st,units:st.units.map(u=>u.heroId==='sangrath'?{...u,hp:u.hp+rest}:u)}
 }
 const unit=id=>st.units.find(u=>u.heroId===id),pulse=.5+.5*Math.sin(now/350)
 const pos=u=>{
  let x=960+(u.lane-2)*263,y=layout.rows[+(u.side==='A')]
  if(swap){
   const was=before.units.find(o=>o.uid===u.uid).lane,d=u.lane-was,p=ease((ms-200)/1070)
   x-=d*263*(1-p);y+=Math.sin(p*Math.PI)*d*60
  }
  return {x,y}
 }
 const source=unit('orrund'),land=source.statuses.find(v=>v.id==='orrund.landslide'),holy=source.statuses.find(v=>v.id==='spell.sanctuary')
 const info={},cards=[],overflow={}
 const skillNames={'sylvaren.q':'Thornshot','lirien.q':'Shard Bolt','orrund.r':'Landslide',sanctuary:'Thánh Địa'}
 const artList=key==='proc'?['lirien.q']:key==='card'?['silence','root','frost','blind']:['sylvaren.q','lirien.q','orrund.r','sanctuary']
 const sourceId={arrow:'sylvaren.q',shards:'lirien.q',mountain:'orrund.r',sanctuary:'sanctuary'}[action]||action
 const itemText=id=>[rows[id].name,(pieces.includes(id)?'Mảnh cơ bản':'Món ghép')+(rows[id].stats==='—'?'':' · '+rows[id].stats),rows[id].txt]
 const describe=id=>({
   'sylvaren.q':'Ghim tên vào ô của mục tiêu. Đầu lượt sau, người đang đứng trong ô nhận sát thương.',
   'lirien.q':'Ba mảnh pha lê đánh một tướng. Mỗi lần gây sát thương đặt một tầng Lăng Kính.',
   'orrund.r':'Khuếch đại giáp Mountain Core lên ba lần trong hai lượt. Orrund miễn Choáng.',
   sanctuary:'Đầu ba lượt kế tiếp, mỗi đồng minh nhận phép hồi 5% máu tối đa.'
 }[id]||cc[id]?.[1])
 const skillCost={'sylvaren.q':25,'lirien.q':25,'orrund.r':60}
 if(gear||key==='gearfx'||key==='tiers'){
  for(const c of st.players.A.hand){
   const id=c.itemId
   cards.push({id:c.cid,art:id,name:rows[id].name,skin:'item',component:pieces.includes(id)})
   info[c.cid]=itemText(id)
  }
 }else for(const id of artList){
   if(st.players.A.grave.some(c=>c.spellId===id||c.skillId===id))continue
   const hero=id.includes('.')?id.split('.')[0]:null
   const name=skillNames[id]||cc[id]?.[0]
   cards.push({id,art:id,name,skin:hero?'skill-'+id.at(-1):'spell',hero,cost:skillCost[id],quick:id==='orrund.r'||id==='silence'})
   info[id]=[name,hero?m.name(hero)+' · '+skillCost[id]+' mana':'Lá phép',describe(id)]
 }
 if(key==='proc')for(const c of st.players.A.hand.filter(v=>v.temp)){
   const skill=m.w.host.skills.get(c.skillId)
   const name=skills[c.heroId]['PQER'.indexOf(skill.slot)][0]
   cards.push({id:c.cid,name,art:skill.id,skin:'skill-'+skill.slot.toLowerCase(),hero:c.heroId,cost:0,quick:skill.speed==='quick',temp:true})
   info[c.cid]=[name,'Wellspring · Tạm','Miễn phí. Biến mất khi hết lượt đối phương.']
 }
 function fx(t,id,x,y,w,p,alpha=1,rot=0,ratio=1){
   if(p<0||p>=1)return
   const {c,im,art}=t,{count,blend}=timeline[id],k=id+Math.min(count-1,Math.floor(p*count)),h=im[k].height/im[k].width*w*ratio
   c.save();if(blend==='add')c.globalCompositeOperation='lighter'
   art(k,x,y,w,h,alpha,rot);c.restore()
 }
 const render={
  layout,floating:motion&&motion.elapsed<1950?motion.hero:null,
  hideCard:action==='choose'&&ms>230?cards.at(-1).id:motion&&motion.elapsed<(motion.kind==='craft'?1600:motion.kind==='remove'?1830:0)?motion.d.id:action==='blue'&&ms<1590?cards[0]?.id:ms<at?sourceId:null,
  under(t){
   const {glow}=t
   for(const u of st.units.filter(v=>v.side==='A')){
    const {x,y}=pos(u),near=u!==source
    glow(x,y+44,166,land?'#ff9b29':'#81d5ff',land?.38:.18)
    fx(t,'p-halo',x,y+103,near?264:212,.45,.53+pulse*.2,0,.32)
    if(land)fx(t,'r-peak',x,y+50,214,.4,.86)
    if(holy)fx(t,'rings',x,y+101,213,.6,.66,0,.32)
   }
   for(const mark of st.slotMarks){
    const x=960+(mark.lane-2)*263
    glow(x,367,142,'#0bdd81',.55)
    fx(t,'rune',x,355,227,.3+pulse*.58,.97,0,.37)
   }
  },
  over(t){
   const {c,art,font,number,glow,medal,tap,card,vfx,dark}=t
   function badge(id,img,x,y,w,count,color,txt,rect=false,pop=1){
    info[id]=txt;tap(id,x,y,w+9,w+9)
    w*=pop
    if(w<1)return
    c.save();c.translate(x,y)
    const lit=hover===id
    if(lit)c.scale(1.14,1.14)
    c.shadowColor=lit?'#fdf1a7':color;c.shadowBlur=lit?23:9
    c.beginPath()
    if(rect)c.roundRect(-w/2,-w/2,w,w,id.startsWith('worn-')&&t.im['moon/socket']?0:9)
    else c.arc(0,0,w/2,0,Math.PI*2)
    c.fillStyle='#12152a';c.fill();c.strokeStyle=lit?'#fff3aa':color;c.lineWidth=3;c.stroke()
    c.shadowBlur=0
    if(img){c.save();c.clip();art(img,0,0,w,w);c.restore()}
    else number(count,0,0,30)
    if(count&&img){
     c.beginPath();c.arc(w*.4,w*.34,14,0,Math.PI*2);c.fillStyle='#0a1025';c.fill()
     c.strokeStyle=color;c.lineWidth=1.4;c.stroke();number(count,w*.4,w*.34,23)
    }
    c.restore()
   }
   const team=st.units.filter(u=>u.side==='A')
   const details=team.map(u=>m.name(u.heroId)+'  +'+num(u.stacks['orrund.auraArmor'])+' giáp').join('\n')
   const aura=land?'orrund.r':'orrund.p'
   if(groups)drawGroups(groups,st,pos,badge,t,info)
   else{
   fx(t,'p-halo',185,585,147,.5,.74+pulse*.23,now/8000)
   badge('team',aura,185,585,85,land?.turns,'#ffd17a',[land?'Landslide':'Mountain Core','Orrund · Cả phe',details+'\n'+(land?'Giáp Mountain Core ×3. Orrund miễn Choáng.':'Tướng kề nhận gấp đôi. Cập nhật đầu lượt mình.')])
   if(holy)badge('holy','sanctuary',297,585,74,Math.min(3,holy.turns),'#65ffd9',['Thánh Địa','Lá phép · Đồng minh',describe('sanctuary')])
   if(hover==='team'||hover==='holy')for(const u of team){
    const {x,y}=pos(u);art('tag',x,y-66,150,51)
    font(hover==='team'?'+'+num(u.stacks['orrund.auraArmor'])+' giáp':'+5% máu',x,y-67,20,'Body','#fff0bd')
   }
   }
   for(const u of st.units){
    const {x,y}=pos(u),name=m.name(u.heroId)
    info[u.uid]=[name,u.side==='A'?'Đồng minh':'Đối phương',num(u.hp)+' / '+u.base.maxHp+' máu · '+num(u.base.armor)+' giáp\n'+u.base.ad+' công · '+u.base.ap+' phép\n'+(u.items.length?u.items.map(id=>rows[id].name).join(' · '):'Chưa đeo đồ')]
    u.items.forEach((id,i)=>{
     if(render.floating===u.heroId||state.attachment?.hero===u.heroId)return
     badge('worn-'+u.uid+i,id,x-77,y-19+i*50,43,null,pieces.includes(id)?'#a99b8f':'#ffd890',itemText(id),true)
    })
    const stack=u.stacks['lirien.prism']
    const list=u.statuses.filter(v=>cc[v.skillId]).map(v=>({img:'status-'+v.skillId,count:v.turns,title:cc[v.skillId][0],txt:cc[v.skillId][1]}))
    if(stack){
      const phase=shardCount||stack
      list.unshift({img:'lirien.p',count:phase,title:'Lăng Kính',txt:'Theo '+name+' khi đổi ô. Mỗi tầng cộng 2 sát thương phép cho lần trúng chiêu tiếp theo của Lirien. Mất khi bị hạ.',prism:true})
      fx(t,'gem',x+77,y-49+4*pulse,39,.5,.92)
    }
    const ash=u.statuses.find(v=>v.id==='item.mat_na_liandry.ashes')
    if(ash)list.push({img:'mat_na_liandry',count:ash.turns,title:'Tro Tàn',txt:'Duskveil của Lirien gây sát thương phép bằng 3% máu tối đa của mục tiêu ở pha Chuẩn bị của mục tiêu.'})
    const shown=list.length>3?list.slice(0,2).concat({more:list.length-2}):list
    shown.forEach((v,j)=>{
      const id='unit-'+u.uid+j
      overflow[id]={u,index:j,items:list.map((o,i)=>({id:u.uid+'-'+i,icon:o.img,name:o.title,source:o.prism?'Lirien':o.img==='mat_na_liandry'?'Duskveil':'Lá phép',turns:o.prism?null:o.count,stacks:o.prism?o.count:null,rule:o.txt}))}
      const txt=v.more?['Hiệu ứng của '+name,list.length+' hiệu ứng đang hoạt động','Chạm để xem tất cả.']:
       [v.title,name+' · '+v.count+(v.prism?' tầng':' lượt'),v.txt]
      const isNew=!swap&&u.heroId==='sangrath'&&j===shown.length-1&&(cc[action]||action==='shards')
      const scale=isNew?1+.27*Math.sin(Math.PI*sat((ms-at)/320)):1
      badge(id,v.img,x+(j-(shown.length-1)/2)*61,y-126,50,v.more?'+'+v.more:v.count,v.prism?'#db9bff':'#ff6a69',txt,false,scale)
    })
   }
   for(const mark of st.slotMarks){
     const x=960+(mark.lane-2)*263
     badge('slot',mark.skillId,x,397,61,1,'#68ffb9',['Thornshot','Sylvaren · Ô '+(mark.lane+1),'Nổ ở pha Chuẩn bị kế tiếp của Sylvaren. Gây '+num(mark.amount)+' sát thương vật lý trước giảm trừ cho người đứng trong ô. Ô trống thì mất dấu.'],true)
   }
   if(!gear&&ms<at&&at>0&&sourceId!=='detonate'){
     const i=cards.findIndex(d=>d.id===sourceId)
     if(i>=0){
       const p=ease(ms/at),k=cards[i],dx=k.hero?pos(unit(k.hero)).x:960
       const sx=960+(i-(cards.length-1)/2)*172
       card(k,sx+(dx-sx)*p,925-320*p,155-106*p,.1*p,1-p*.8)
     }
   }
   if(action==='arrow'){
    const q=ease((ms-240)/450)
    if(ms>240&&ms<690){fx(t,'aura-trail',690+270*q,610-233*q,177,q*.99,1,-.72);fx(t,'tip-q',697+263*q,612-232*q,112,.2,1,-.72)}
    fx(t,'qburst',960,366,290,(ms-600)/615)
    fx(t,'leaves',960,370,320,(ms-620)/950)
   }
   if(action==='shards')for(let j=0;j<3;j++){
    const t0=ms-j*310,q=ease((t0-150)/460)
    if(t0>150&&t0<610){
     const x=1223-263*q+(j-1)*71*Math.sin(q*Math.PI),y=612-377*q
     fx(t,'shard',x,y,94,j/3,.99,-2.15)
     glow(x,y,62,'#c97dff',.67)
    }
    fx(t,'burst',960,232,243,(t0-570)/448,1-ease((t0-660)/340))
    if(t0>=610&&t0<1000&&shot.damage[j])number('−'+Math.round(shot.damage[j]),905+j*54,223-(t0-610)*.12,45,93,'#ffe5ff')
   }
   if(key==='proc'&&action==='shards')vfx('play',1146,593,168,(ms-340)/684)
   if(action==='ashes'){
    const p=ease((ms-180)/506)
    glow(991,109,82,'#ff5826',1-ease(ms/1050))
    if(ms>180&&ms<690)medal('mat_na_liandry',991-31*p,109+126*p,49+31*p)
    vfx('burn',960,240,252,(ms-490)/940)
    if(ms>690&&ms<1710)number(Math.round(unit('sangrath').hp-before.units.find(u=>u.heroId==='sangrath').hp),960,239-(ms-690)*.069,60,120,'#ffb996')
   }
   if(action==='blue'){
    const p=ease((ms-170)/760)
    if(ms<940){const x=1146-726*p,y=643+304*p-110*Math.sin(p*Math.PI);glow(x,y,95,'#42baff',.94);medal('bua_lam',x,y,59);vfx('draw',x,y,227,p)}
    vfx('link',420,947,294,(ms-735)/655)
    if(ms>930&&ms<2200)number('+'+(st.players.A.mana-before.players.A.mana),420,865-(ms-930)*.05,59,126,'#95ecff')
    if(ms>=930&&ms<1590&&cards.length){const q=ease((ms-930)/660);card(cards[0],1146-186*q,643+282*q,35+120*q,0,q);vfx('summon',1146-186*q,643+282*q,279,q)}
   }
   if(action==='detonate'){
    fx(t,'bloom',960,321,315,(ms-110)/770)
    fx(t,'qburst',960,234,343,(ms-480)/618)
    fx(t,'leaves',960,243,306,(ms-510)/888)
    if(ms>560&&ms<1560)number(Math.round(unit('pyrra').hp-before.units.find(u=>u.heroId==='pyrra').hp),960,218-(ms-560)*.052,62,144,'#fff2af')
   }
   if(action==='mountain'){
    fx(t,'p-heart',960,562,138,(ms-80)/710)
    for(const u of team){
     const {x}=pos(u),q=(ms-440-Math.abs(u.lane-2)*190)/1080
     fx(t,'r-burst',x,652,320,q,1-ease(q))
     fx(t,'r-ember',x,562,320,q)
     if(q>0&&q<1)number('+'+num(u.stacks['orrund.auraArmor']),x,546-q*53,42,120,'#ffe99b')
    }
   }
   if(action==='sanctuary')for(const u of team)vfx('summon',pos(u).x,612,267,(ms-380)/740)
   if(cc[action])vfx('play',960,217,235,(ms-360)/610)
   art('button',1694,943,338,92);font(groups?'Xem Lirien':'Ghép đồ 8×8',1694,945,32,'Title','#341c09',244,0);tap('craft',1694,943,333,94)
   if(gear&&selected){
    dark(.73)
    for(const u of team)if(u.items.length<m.slots&&u.hp>0)t.unit(u,true)
    art('phase',960,400,430,66);font('Chọn tướng đeo',960,401,27)
    const d=cards.find(v=>v.id===selected)
    if(d)card(d,960,901,168,0,1,true)
   }
   if(motion)gearMotion(t,motion,rows,pos,unit,old)
   if(key==='gearfx'&&!motion)gearPanel(t,shot,ms,m,rows,cards)
  }
 }
 const state={lab:render,st,phase:'lab',hand:cards,choices:cards.map(c=>({cardId:c.id})),hero:u=>m.name(u.heroId),
 actor:pos,steps:[],hits:[],rounds:RULES.summonRounds,lanes:RULES.laneOrder}
 return {state,info,cards,overflow}
}
