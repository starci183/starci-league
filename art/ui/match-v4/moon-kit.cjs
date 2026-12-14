// Geometry masters at 2x. The reference has one concave arc per corner.
const fs=require('node:fs'),{createCanvas}=require('@napi-rs/canvas')
const root='assets/moon/',slices={}
const ink='#111320',pale='#f2dbb6',gold='#cbaa86'
function panel(c,w,h,r,d=1){
 c.beginPath()
 c.moveTo(r+d,d);c.lineTo(w-r-d,d);c.arc(w-d,d,r,Math.PI,Math.PI/2,true)
 c.lineTo(w-d,h-r-d);c.arc(w-d,h-d,r,-Math.PI/2,-Math.PI,true)
 c.lineTo(r+d,h-d);c.arc(d,h-d,r,0,-Math.PI/2,true)
 c.lineTo(d,r+d);c.arc(d,d,r,Math.PI/2,0,true);c.closePath()
}
function gradient(c,h,colors){
 const a=c.createLinearGradient(0,0,0,h)
 colors.forEach((v,i)=>a.addColorStop(i/(colors.length-1),v))
 return a
}
function asset(name,w,h,inset,draw){
 const cv=createCanvas(w*2,h*2),c=cv.getContext('2d');c.scale(2,2);draw(c,w,h)
 fs.writeFileSync(root+name+'.png',cv.toBuffer('image/png'))
 slices[name]={file:name+'.png',width:w*2,height:h*2,scale:.5,insets:inset?[inset*2,inset*2,inset*2,inset*2]:null}
}
for(const [id,r,fill] of [['rim',17,null],['panel',17,[ '#1d1e31',ink ]],['label',9,['#232239','#10121f']],['action',12,['#d2a76e','#fce5b6','#e9c38b']],['card',10,null],['socket',5,['#302d3a','#171625']]]){
 asset(id,96,96,r+5,(c,w,h)=>{
   if(id==='socket'){c.beginPath();c.rect(.75,.75,w-1.5,h-1.5)}
   else panel(c,w,h,r)
   if(fill){c.fillStyle=gradient(c,h,fill);c.fill()}
   c.lineWidth=id==='socket'?1:1.55;c.strokeStyle=gradient(c,h,[pale,'#c5a485',pale]);c.stroke()
   if(['card','action'].includes(id)){
    panel(c,w,h,r,4.5);c.lineWidth=.85;c.strokeStyle=id==='card'?'#ffe8bb78':'#805634';c.stroke()
   }
 })
}
asset('selection',80,80,19,(c,w,h)=>{
 c.translate(w/2,h/2);c.fillStyle='#ffe4ac'
 for(let i=0;i<4;i++){
  c.beginPath();c.moveTo(-40,-40);c.lineTo(-21,-40);c.lineTo(-37,-37);c.lineTo(-40,-21);c.fill()
  c.rotate(Math.PI/2)
 }
})
function star(c,x,y,r){
 c.save();c.translate(x,y);c.fillStyle=pale;c.beginPath()
 for(let i=0;i<8;i++){
  let a=i*Math.PI/4,b=i%2?r*.235:r;c.lineTo(b*Math.cos(a),b*Math.sin(a))
 }
 c.closePath();c.fill();c.restore()
}
for(const id of ['medal','mana']){
 asset(id,144,144,0,(c,w,h)=>{
  c.translate(72,72)
  c.beginPath();c.arc(0,0,70,0,Math.PI*2);c.fillStyle=ink;c.fill()
  c.lineWidth=id==='mana'?2:4;c.strokeStyle=pale;c.stroke()
  c.beginPath();c.arc(0,0,65,0,Math.PI*2);c.lineWidth=1.5;c.strokeStyle=gold;c.stroke()
 })
}
asset('seal',180,252,0,(c,w,h)=>{
 panel(c,w,h,11);c.fillStyle='#17172b76';c.fill();c.strokeStyle='#f4dfbcb0';c.lineWidth=1.4;c.stroke()
 c.save();c.translate(90,130)
 for(let i=0;i<2;i++){
  c.beginPath();c.arc(0,0,116-i*6,-2.36,-.78);c.lineWidth=.9;c.strokeStyle='#ffecc068';c.stroke()
 }
 c.restore();star(c,90,14,7)
 c.strokeStyle='#dbcfc1';c.fillStyle='#dbcfc1';c.globalAlpha=.65
 c.beginPath();c.lineWidth=3;c.arc(90,121,9,Math.PI,Math.PI*2);c.lineTo(99,125);c.moveTo(81,121);c.lineTo(81,125);c.stroke()
 c.beginPath();c.roundRect(76,124,28,22,3);c.fill()
 c.fillStyle=ink;c.beginPath();c.arc(90,132,3,0,2*Math.PI);c.fill();c.fillRect(88.4,132,3.2,8)
})
asset('spark',32,32,0,c=>star(c,16,16,15))
asset('quick',44,44,0,c=>{
 c.beginPath();c.arc(22,22,20,0,2*Math.PI);c.fillStyle=ink;c.fill()
 c.strokeStyle=gold;c.lineWidth=2;c.stroke()
 c.beginPath();for(const [x,y] of [[28,6],[11,24],[21,24],[16,38],[33,18],[23,18]])c.lineTo(x,y)
 c.fillStyle=pale;c.fill()
})
fs.writeFileSync(root+'slices.json',JSON.stringify(slices,null,2)+'\n')
