const {createCanvas,GlobalFonts,loadImage}=require('@napi-rs/canvas')
const fs=require('node:fs'),path=require('node:path')
const {CARD_BACKS}=require('../../../packages/shared/src/online.ts')
GlobalFonts.registerFromPath(path.resolve('../../../cocos/assets/resources/fonts/Alegreya-Variable.ttf'),'Ink')
async function draw(){
 const canvas=createCanvas(1344,884),c=canvas.getContext('2d')
 c.fillStyle='#10111e';c.fillRect(0,0,1344,884)
 const border=await loadImage('assets/moon/card.png')
 const edges=[0,30,162,192],x=[0,14,222,236],y=[0,14,340,354]
 let i=0
 for(const [id,name] of Object.entries(CARD_BACKS)){
  const img=await loadImage('assets/moon/sfumato/'+id+'.png')
  if(img.width!==1024||img.height!==1536)throw Error(id)
  c.save();c.translate(34+i%5*260,28+Math.floor(i/5)*418)
  c.drawImage(img,0,0,236,354)
  for(let a=0;a<3;a++)for(let b=0;b<3;b++)c.drawImage(border,edges[a],edges[b],edges[a+1]-edges[a],edges[b+1]-edges[b],x[a],y[b],x[a+1]-x[a],y[b+1]-y[b])
  c.fillStyle='#f2ddbf';c.font='500 29px Ink';c.textAlign='center';c.fillText(name,118,391)
  c.restore();i++
 }
 fs.writeFileSync('_work/StarCi-Sfumato.jpg',canvas.toBuffer('image/jpeg',95))
}
draw()
