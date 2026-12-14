const {createCanvas,loadImage,GlobalFonts}=require('@napi-rs/canvas')
const fs=require('fs'),esbuild=require('esbuild')
const {art,rows}=require('./_work/effects-data.json')
const code=esbuild.buildSync({entryPoints:['effects-model.js'],bundle:true,write:false,format:'cjs',platform:'node'}).outputFiles[0].text
const model={exports:{}};new Function('module','exports',code)(model,model.exports)
const {pieces,arena}=model.exports,m=arena()
const cv=createCanvas(1920,1080),c=cv.getContext('2d'),img={}
const title='#ffe4a2',body='#fff3ed',low='#d0c7e1',yes='#78f9ce',bad='#ffa787',ruby='tim_khong_than',items=['vo_cuc_kiem','bua_lam',ruby],cast=['sylvaren','orrund','lirien']
function tile(id,x,y,w,h=w,a=1){c.save();c.globalAlpha*=a;c.drawImage(img[id],x-w/2,y-h/2,w,h);c.restore()}
const label=(v,x,y,sz=26,color=body,face='Body',align='center',max=760)=>{
 c.save();c.fillStyle=color;c.font=sz+'px '+face;c.textAlign=align;c.textBaseline='middle'
 if(face==='Title'&&color!=='#40190a'){c.shadowColor='#030411';c.shadowOffsetY=3;c.shadowBlur=5}
 c.fillText(v,x,y,max);c.restore()
}
function icon(id,x,y,size=70,focus=false,round=false){
 if(focus){c.save();c.shadowColor='#ffc453';c.shadowBlur=24;tile('ui-tile-on',x,y,size+11,size+11);c.restore()}
 tile(round?'ui-arrow':focus?'ui-tile-on':'ui-tile',x,y,size+6,size+6)
 if(!id){label('+',x,y,34,'#af86bb');return}
 c.save();c.beginPath();if(round)c.arc(x,y,size*.438,0,7);else c.roundRect(x-size*.466,y-size*.466,size*.932,size*.932,7);c.clip();tile(id,x,y,size);c.restore()
}
function btn(text,x,y,w,on=false,sz=30){
 tile(on?'btn-gold':'btn-sec',x,y,w,80);label(text,x,y,sz,on?'#40190a':body,'Title','center',w*.73)
}
function base(mode){
 c.clearRect(0,0,1920,1080);tile('board',960,540,1920,1080)
 c.fillStyle='#07081774';c.fillRect(0,0,1920,1080)
 tile('forge',960,533,1860,1060)
 label('StarCi League',160,155,29,title,'Title','left')
 btn('Ghép đồ',728,172,340,mode===0)
 btn('Đang đeo',1109,172,354,mode===1)
 tile('ui-arrow',1748,160,69,69);label('×',1748,158,40,title)
 tile('ui-tag',552,240,735,56)
 tile('ui-tag',1350,240,750,56)
 label(mode?'Chọn tướng và trang bị':'Bảng ghép 8 × 8',552,239,29,title,'Title')
 label(mode?'Tháo trang bị':'Kết quả ghép',1350,239,29,title,'Title')
}
function apply(mode){
 const x=1350
 icon(ruby,x,376,165,true)
 label('Titanheart',x,512,49,title,'Title')
 if(!mode){
  label('+200 Máu     ·     +50% Chí mạng',x,567,29,yes)
  label('Mỗi lượt 1 lần, khi người đeo đánh chí mạng,',x,627,24,body)
  label('tăng vĩnh viễn 20 Máu tối đa và hồi 20 Máu.',x,663,24,body)
  icon('glove',1174,759,87,false,true);icon('giants-belt',1526,759,87,false,true)
  label('Sparring Glove',1174,831,23,body);label('Giant’s Belt',1526,831,23,body);label('+',1350,760,46,title)
  btn('Ghép vào tay',1350,909,531,true,36)
 }else{
  label('Lirien',x,565,26,low)
  for(let [i,str,a,b] of [[0,'Máu tối đa','530','330'],[1,'Chí mạng','50%','0%'],[2,'Bài trên tay','5 / 6','6 / 6']]){
   const y=627+i*54;label(str,1055,y,26,body,'Body','left');label(a,1379,y,33,body,'Digits');label('→',1483,y,30,title);label(b,1595,y,33,i===2?yes:bad,'Digits')
  }
  label('Trả nguyên món về tay.',x,813,30,title,'Title')
  label('Nội tại ngừng kích hoạt.',x,851,23,low)
  btn('Hủy',1150,916,217,false)
  btn('Tháo về tay',1500,916,410,true,34)
 }
}
function grid(){
 const owned=['long-sword','glove','giants-belt','oversized-rod','chain-vest','tear']
 const has=(i,j)=>i!==j&&owned.includes(pieces[i])&&owned.includes(pieces[j])
 for(let i=-1;i<8;i++)for(let j=-1;j<8;j++){
  const x=552+(j-3)*72,y=587+(i-3)*67
  if(i<0&&j<0){label('✦',x,y,38,title);continue}
  const id=i<0?pieces[j]:j<0?pieces[i]:m.match(pieces[i],pieces[j])
  const axis=i<0||j<0,sel=i===3&&j===6||axis&&(i===3||j===6)
  c.save()
  if(!axis&&!has(i,j))c.globalAlpha=.64
  icon(id,x,y,sel?65:59,sel,axis)
  if(has(i,j)){c.fillStyle=yes;c.beginPath();c.arc(x+21,y+20,5,0,7);c.fill()}
  c.restore()
 }
 label('●   Đủ mảnh trên tay',552,910,23,yes)
}
function worn(){
 for(let j=0;j<3;j++){
  const x=326+j*228
  icon(cast[j],x,360,119,j===2,true)
  label(m.name(cast[j]),x,464,31,j===2?title:low,'Title')
  label(j===2?'1 / 3':'0 / 3',x,505,29,low,'Digits')
 }
 tile('ui-tag',554,597,480,59);label('Trang bị của Lirien',554,597,28,title,'Title')
 for(let i=0;i<3;i++)icon(i?null:ruby,375+i*179,707,123,!i)
 label('Tay 5 / 6',554,826,24,low)
 ;['long-sword','oversized-rod','chain-vest','tear','recurve-bow',null].forEach((v,i)=>icon(v,336+i*87,896,68,false))
}
;(async()=>{
for(const [id,f] of Object.entries({Body:'BeVietnamPro-SemiBold',Title:'Spectral-Bold',Digits:'SairaCondensed-ExtraBold'}))GlobalFonts.registerFromPath('../../../cocos/assets/resources/fonts/'+f+'.ttf',id)
await Promise.all(Object.entries(art).map(async([k,v])=>img[k]=await loadImage(Buffer.from(v.split(',')[1],'base64'))))
for(const n of [0,1]){
 base(n);apply(n);if(n)worn();else grid()
 const f='_work/forge-'+n;fs.writeFileSync(f+'.png',cv.toBuffer('image/png'))
 const a=createCanvas(960,540);a.getContext('2d').drawImage(cv,0,0,960,540);fs.writeFileSync(f+'-sm.jpg',a.toBuffer('image/jpeg',94))
}
})()
