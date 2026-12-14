const fs=require('fs'),sharp=require('sharp'),{createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas')
const list=require('./_work/items-v5/briefs.json'),dir='assets/items-v5/',ready='_work/review-v5/'
for(const f of [dir,ready])fs.mkdirSync(f,{recursive:true})
GlobalFonts.registerFromPath('../../../cocos/assets/resources/fonts/BeVietnamPro-SemiBold.ttf','Body')
GlobalFonts.registerFromPath('../../../cocos/assets/resources/fonts/Spectral-Bold.ttf','Title')
;(async()=>{
 const raw=[],all=[]
 for(const [i,d] of list.entries()){
  const id=d.id,component=i<8,src='_work/items-v5/'+id+(component?'-base':'')+'.png'
  const a=sharp(src),size=await a.metadata()
  if(size.width!==size.height||size.width<1024)throw Error(id+' '+size.width+'x'+size.height)
  await a.resize(1024,1024,{kernel:'lanczos3'}).png().toFile(dir+id+'.png')
  await a.resize(256,256,{kernel:'lanczos3'}).png().toFile(dir+id+'-256.png')
  const small=await a.resize(128,128,{kernel:'lanczos3'}).png().toBuffer()
  raw.push({input:small,left:(i%8)*128,top:Math.floor(i/8)*128})
  all.push({...d,component,sourceSize:size.width,sprite:{x:(i%8)*128,y:Math.floor(i/8)*128,w:128,h:128}})
 }
 fs.writeFileSync(dir+'catalog.json',JSON.stringify(all,null,2))
 await sharp({create:{width:1024,height:768,channels:4,background:'#0000'}}).composite(raw).png().toFile(dir+'catalog.png')
 console.log('Exported',list.length)
 const paint=(ctx,txt,x,y,n=18,col='#fff1d9',style='Body',align='left')=>{ctx.fillStyle=col;ctx.font=n+'px '+style;ctx.textAlign=align;ctx.fillText(txt,x,y,align==='center'?224:1620)}
 const poster=createCanvas(1880,1555),c=poster.getContext('2d')
 c.fillStyle='#090d1c';c.fillRect(0,0,1880,1555)
 paint(c,'StarCi League',49,61,42,'#ffe3ab','Title')
 paint(c,'08  /  Mảnh cơ bản',49,116,28,'#aef0d6','Title')
 paint(c,'36  /  Trang bị ghép',49,390,28,'#f2c074','Title')
 for(let offset=0;offset<44;offset+=8){
  const sheet=createCanvas(2240,1030),s=sheet.getContext('2d');s.fillStyle='#101224';s.fillRect(0,0,2240,1030)
  paint(s,'StarCi League    /    '+(offset?'Trang bị ghép':'Mảnh cơ bản')+'    ·    '+String(1+offset).padStart(2,'0')+' – '+String(Math.min(44,offset+8)),30,40,28,'#fed99e','Title')
  for(const [j,d] of list.slice(offset,offset+8).entries()){
   const i=offset+j,x=122+j*263
   const [orig,newer,clay,colour]=await Promise.all(['../../../cocos/assets/resources/art/cards/'+d.id+'.png',dir+d.id+'-256.png','_work/items-v5/'+d.id+'-clay.png','_work/items-v5/'+d.id+'-color.png'].map(f=>loadImage(f)))
   const px=49+j*223,py=offset?418+(offset/8-1)*222:137
   c.drawImage(newer,px,py,180,180)
   paint(c,d.name,px+90,py+204,17,'#f1e8de','Body','center')
   paint(s,d.name,x+128,80,18,'#ffdfaa','Body','center')
   s.drawImage(clay,x+7,99,118,118);s.drawImage(colour,x+130,99,118,118)
   s.drawImage(orig,x,233,256,256);s.drawImage(newer,x,505,256,256)
   for(const [idx,w] of [64,40].entries()){
    const y=800+idx*96;s.drawImage(orig,x+128-w-12,y,w,w);s.drawImage(newer,x+140,y,w,w)
   }
  }
  for(const [y,label] of [[154,'Blender'],[362,'Gốc'],[636,'Đề xuất'],[841,'64 px'],[923,'40 px']])paint(s,label,22,y,19)
  paint(s,'Hai hàng cuối so sánh bản gốc bên trái và bản mới bên phải.',120,995,21,'#a8cadb')
  fs.writeFileSync(ready+'comparison-'+(1+offset/8)+'.jpg',sheet.toBuffer('image/jpeg',96))
 }
 fs.writeFileSync('_work/items-review.jpg',poster.toBuffer('image/jpeg',97))
 await sharp('_work/items-review.jpg').resize(1180).jpeg({quality:94}).toFile('_work/items-review-sm.jpg')
})().catch(e=>{console.error(e);process.exitCode=1})
