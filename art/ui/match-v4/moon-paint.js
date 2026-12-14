import cuts from './assets/moon/slices.json'
// A fixed source scale preserves each corner, including instances drawn inside transformed cards.
export function moonPaint(c,im){
 function panel(key,x,y,w,h,scale=.5){
  const img=im['moon/'+key],spec=cuts[key],a=spec.insets[0]
  const d=Math.min(a*scale,w/2,h/2)
  const sx=[0,a,img.width-a,img.width],sy=[0,a,img.height-a,img.height]
  const dx=[x-w/2,x-w/2+d,x+w/2-d,x+w/2],dy=[y-h/2,y-h/2+d,y+h/2-d,y+h/2]
  for(let j=0;j<3;j++)for(let i=0;i<3;i++){
    if(dx[i+1]>dx[i]&&dy[j+1]>dy[j])c.drawImage(img,sx[i],sy[j],sx[i+1]-sx[i],sy[j+1]-sy[j],dx[i],dy[j],dx[i+1]-dx[i],dy[j+1]-dy[j])
  }
 }
 const skins={button:'action',nameplate:'label',phase:'label',tag:'label',chain:'panel'}
 function draw(id,x,y,w,h,a,r){
  if(!Object.hasOwn(skins,id))return false
  c.save();c.translate(x,y);c.rotate(r);c.globalAlpha*=a
  panel(skins[id],0,0,w,h)
  if(id==='button'||id==='phase'&&h>70){
   const color=id==='button'?'#482b22':'#ffe6b8'
   c.fillStyle=color
   const y=h*.32
   for(let i of [-1,1])c.fillRect(10*i,y,w*.14*i,1.15)
   c.translate(0,y);c.rotate(Math.PI/4);c.fillRect(-3,-3,6,6)
  }
  c.restore();return true
 }
 function face(id,w,h,foot){
  c.save()
  const l=-w/2,t=-h/2,b=h/2-foot
  c.beginPath();c.moveTo(l+13,t+1);c.lineTo(-l-13,t+1)
  c.arc(-l-1,t+1,12,Math.PI,Math.PI/2,true)
  c.lineTo(-l-1,b);c.lineTo(l+1,b);c.lineTo(l+1,t+13)
  c.arc(l+1,t+1,12,Math.PI/2,0,true);c.closePath();c.clip()
  const n=Math.max(w,h-foot)
  c.drawImage(im[id],-n/2,t+(h-foot-n)*.45,n,n)
  const g=c.createLinearGradient(0,b-36,0,b)
  g.addColorStop(0,'#0f101d00');g.addColorStop(1,'#0f101d8c');c.fillStyle=g;c.fillRect(l,b-36,w,36)
  c.restore()
  c.fillStyle='#131422'
  c.beginPath();c.moveTo(l+2,b);c.lineTo(-l-2,b);c.lineTo(-l-2,h/2-12)
  c.quadraticCurveTo(-l-12,h/2-12,-l-12,h/2-2);c.lineTo(l+12,h/2-2)
  c.quadraticCurveTo(l+12,h/2-12,l+2,h/2-12);c.closePath();c.fill()
  c.fillStyle='#d7bb94';c.fillRect(l+4,b,w-8,1.3)
  panel('card',0,0,w,h,.56)
 }
 return {panel,draw,face}
}
