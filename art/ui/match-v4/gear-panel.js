// The recorded path reads exactly the same items, recipe ids, hand and nine-slice insets as the responsive dialog.
import slices from './assets/forge-kit/slices.json'
import {pieces,squads} from './effects-model.js'
const ease=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t)}
const gold='#ffe4a6',mint='#9effdd',white='#fff0e4'
export function gearPanel(t,shot,ms,m,rows,cards){
 const {c,im,art,tap,glow,font,number,dark,unit,card}=t
 const stage=shot.action
 const hit=(x,y,at,r=46)=>{
   const p=(ms-at)/440
   if(p<0||p>=1)return
   c.save()
   glow(x,y,r*1.7,'#f9e281',.48*(1-p))
   c.strokeStyle='#fff4cc';c.lineWidth=4.5;c.globalAlpha=1-p
   c.beginPath();c.arc(x,y,r*(.16+ease(p)),0,Math.PI*2);c.stroke()
   c.fillStyle='#fff9d7';c.beginPath();c.arc(x,y,10*(1-p),0,Math.PI*2);c.fill()
   c.restore()
 }
 if(stage==='ready'){
  if(ms>400)glow(1694,944,156,'#ffde50',.27*ease((ms-400)/245))
  hit(1694,944,760,64);return
 }
 if(stage==='choose'){
  const p=ease((ms-229)/274)
  hit(1304,915,111)
  if(p>0){
    dark(.70*p)
    for(const u of shot.state.units.filter(u=>u.side==='A'))unit(u,true)
    card(cards.at(-1),1304-344*p,916-21*p,155+23*p,0,1,true)
    art('phase',960,401,404,67);font('Chọn tướng đeo',960,401,26)
    hit(1223,612,960,99)
  }
  return
 }
 if(stage==='wearing'){hit(1146,593,523,52);return}
 if(stage!=='recipes'&&stage!=='returnMenu')return
 const removing=stage==='returnMenu'
 const a=ease(ms/273)*(1-ease((ms-shot.ms+258)/258))
 if(a<=0)return
 dark(.68*a)
 c.save();c.translate(960,540+28*(1-a));c.scale(.941+.059*a,.941+.059*a);c.translate(-960,-540);c.globalAlpha*=a
 const nine=(id,x,y,w,h,scale)=>{
  const sprite=im['smith-'+id],{width,height,insets:{left,right,top,bottom}}=slices[id]
  scale=Math.min(scale,w/(left+right),h/(top+bottom))
  const xs=[0,left,width-right,width],ys=[0,top,height-bottom,height]
  const dx=[0,left*scale,w-right*scale,w].map(n=>Math.round(n+x-w/2)),dy=[0,top*scale,h-bottom*scale,h].map(n=>Math.round(n+y-h/2))
  for(let j=0;j<3;j++)for(let i=0;i<3;i++)c.drawImage(sprite,xs[i],ys[j],xs[i+1]-xs[i],ys[j+1]-ys[j],dx[i],dy[j],dx[i+1]-dx[i],dy[j+1]-dy[j])
 }
 const title=(s,x,y,size=30,max=640,color=gold)=>font(s,x,y,size,'Title',color,max,2)
 const body=(s,x,y,size=23,color=white,max=630)=>font(s,x,y,size,'Body',color,max,0)
 const btn=(s,x,y,w,on=false,h=74)=>{
  nine(on?'gold':'violet',x,y,w,h,h/116)
  font(s,x,y+1,h*.405,'Title',on?'#421705':white,w-h*1.34,0)
 }
 const heading=(s,x,y,w=665)=>{
  nine('heading',x,y,w,50,.57);title(s,x,y+1,28,w-128)
 }
 const icon=(id,x,y,w,chosen=false,round=false)=>{
  if(chosen)glow(x,y,w*.94,'#ffce42',.55)
  if(round)art('smith-ring',x,y,w*1.08,w*1.08)
  else nine(chosen?'selected':'cell',x,y,w*(chosen?1.22:1),w*(chosen?1.2:1),w/212)
  if(!id){body('+',x,y,29,'#a99bbf');return}
  const s=w*(round?.82:.881)
  c.save();c.beginPath()
  if(round)c.arc(x,y,s/2,0,Math.PI*2)
  else c.roundRect(x-s/2,y-s/2,s,s,s*.09)
  c.clip();art(id,x,y,s,s);c.restore()
 }
 const X=558,R=1361,held=shot.state.players.A.hand
 const can=(x,y)=>{const l=held.find(k=>k.itemId===x);return l&&held.some(k=>k!==l&&k.itemId===y)}
 const selected=removing||ms>=1600
 const i0=3,j0=selected?6:0
 const product=removing?shot.state.units.find(u=>u.heroId==='lirien').items[0]:m.match(pieces[i0],pieces[j0])
 const item=rows[product]
 nine('panel',960,547,1684,934,.71)
 art('smith-crest',960,86,338,118);art('smith-jewel',960,1005,185,54)
 title('StarCi League',345,156,33)
 btn('Ghép đồ',797,172,295,!removing)
 btn('Đang đeo',1124,172,295,removing)
 art('smith-ring',1696,157,66,66);body('×',1696,157,34,gold)
 const g=c.createLinearGradient(0,236,0,955);g.addColorStop(0,'#fac47500');g.addColorStop(.5,'#fac475');g.addColorStop(1,'#fac47500')
 c.fillStyle=g;c.fillRect(959,221,2,731)
 heading(removing?'Chọn tướng và trang bị':'Bảng ghép 8 × 8',X,251)
 heading(removing?'Tháo trang bị':'Kết quả ghép',R,251)
 art('smith-shine',R,441,470,232)
 const size=168+Math.sin(Math.PI*ease((ms-1600)/310))*15
 icon(product,R,397,size,true)
 title(item.name,R,539,53)
 if(!removing){
  const step=74,px=j=>X+(j-3)*step,py=i=>605+(i-3)*step
  const show=ms>=715
  if(show){
   c.save();c.fillStyle='#fdb12528';c.fillRect(px(-1)-37,py(i0)-37,666,74)
   if(selected)c.fillRect(px(j0)-37,py(-1)-37,74,666)
   c.restore()
  }
  for(let i=-1;i<8;i++)for(let j=-1;j<8;j++){
    const x=px(j),y=py(i)
    if(i<0&&j<0){title('✦',x,y,37);continue}
    const axis=i<0||j<0,A=pieces[i],B=pieces[j],id=axis?A||B:m.match(A,B)
    const on=show&&(axis?(i===i0||j===j0&&selected):i===i0&&j===j0)
    const ready=can(A,B)
    c.save()
    if(!axis&&!ready)c.globalAlpha*=.62
    icon(id,x,y,on?69:65,on,axis)
    c.restore()
    if(!axis&&ready){c.beginPath();c.arc(x+23,y+23,5,0,Math.PI*2);c.fillStyle=mint;c.fill()}
    if(axis&&held.some(v=>v.itemId===id))number(held.filter(v=>v.itemId===id).length,x+23,y+22,22,38,mint)
  }
  body('●   Đủ mảnh trên tay',X,950,23,mint)
  body(item.stats,R,594,28,mint)
  const input=[pieces[i0],pieces[j0]]
  input.forEach((id,i)=>{const x=R+162*(i*2-1);icon(id,x,680,96,false,true);body(rows[id].name,x,755,23,white,265)})
  title('+',R,686,46)
  const lines=selected?['Mỗi lượt 1 lần, khi người đeo đánh chí mạng,','tăng vĩnh viễn 20 Máu tối đa và cộng 20 Máu.']:['Khi người đeo gây sát thương vật lý chí mạng,','tính Giáp mục tiêu thấp hơn 20, tối thiểu 0.']
  lines.forEach((line,i)=>body(line,R,807+i*33,23))
  btn('Ghép vào tay',R,923,492,true,85)
  hit(px(-1),py(i0),684);hit(px(6),py(-1),1517)
  hit(px(6),py(3),1967,53)
  hit(R,923,shot.ms-570,65)
 }else{
  squads.A.forEach((id,i)=>{
   const x=X+210*(i-1),u=shot.state.units.find(v=>v.heroId===id)
   icon(id,x,384,130,i===2,true);title(m.name(id),x,490,31);number(u.items.length+' / 3',x,533,30)
  })
  heading('Trang bị của Lirien',X,602,525)
  for(let k=0;k<3;k++)icon(k?null:product,X+(k-1)*167,719,118,!k)
  body('Tay '+held.length+' / 6',X,837,25)
  for(let k=0;k<6;k++)icon(held[k]?.itemId,X+(k-2.5)*95,915,77,k===held.length)
  body('Lirien',R,592,25)
  for(const [i,k,b,d] of [[0,'Máu tối đa','530','330'],[1,'Chí mạng','50%','0%'],[2,'Bài trên tay',held.length+' / 6',(held.length+1)+' / 6']]){
   const y=655+i*53
   font(k,R-284,y,26,'Body',white,265,0,'left');number(b,R+18,y,38)
   title('→',R+135,y,30);number(d,R+246,y,38,128,i===2?mint:'#ffac91')
  }
  body('Trả nguyên món về tay.',R,840,26,gold)
  btn('Hủy',R-191,923,186,false,76);btn('Tháo về tay',R+100,923,369,true,83)
  hit(R+100,923,shot.ms-570,62)
 }
 c.restore()
 tap('demoPanel',960,540,1920,1080)
}

