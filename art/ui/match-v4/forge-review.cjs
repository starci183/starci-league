const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas'),fs=require('fs')
const a=createCanvas(1180,1000),c=a.getContext('2d')
const dir='../../style-test/items/',names=require('./equipment-names.json')
GlobalFonts.registerFromPath('../../../cocos/assets/resources/fonts/BeVietnamPro-SemiBold.ttf','Body')
;(async()=>{
 c.fillStyle='#0d1222';c.fillRect(0,0,1180,1000)
 const say=(text,x,y,col='#ffe2a7',size=18)=>{c.font=size+'px Body';c.fillStyle=col;c.fillText(text,x,y)}
 say('StarCi League   ·   Trang bị tăng Máu',27,43,'#ffe4aa',25)
 for(const [i,label] of ['Dáng 3D','Mẫu gốc','Trong game','Bản thử','64 px','40 px'].entries())say(label,[28,220,443,702,972,1080][i],93,'#bbcee5',16)
 let j=0
 for(const k of ['giants-belt','tim_khong_than','day_chuyen_chuoc_toi']){
  const y=111+(j++)*286
  const files=[dir+k+'/guide/clay.png',dir+k+'/ref.png','../../../cocos/assets/resources/art/cards/'+k+'.png','assets/vitality/'+k+'.png']
  const [guide,ref,old,pic]=await Promise.all(files.map(f=>loadImage(f)))
  for(const [image,x,w] of [[guide,24,175],[ref,220,201],[old,443,237],[pic,702,256],[pic,972,64],[pic,1080,40]])c.drawImage(image,x,y+(256-w)/2,w,w)
  say(names[k],28,y+259)
 }
 fs.writeFileSync('_work/forge-geometry.jpg',a.toBuffer('image/jpeg',96))
 const s=createCanvas(800,678);s.getContext('2d').drawImage(a,0,0,800,678);fs.writeFileSync('_work/forge-sm.jpg',s.toBuffer('image/jpeg',94))
})()
