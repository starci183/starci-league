const {createCanvas}=require('@napi-rs/canvas'),fs=require('fs')
const a=createCanvas(1536,1024),c=a.getContext('2d')
const geo={width:1536,height:1024,rect:[36,49,1464,926],plate:[495,20,546,98],gem:[768,45,35]}
c.strokeStyle='#ad7d40'; c.fillStyle='#201c39';c.lineWidth=22;c.beginPath();c.roundRect(...geo.rect,38);c.stroke()
c.lineWidth=5;c.strokeStyle='#ffe4a6';c.beginPath();c.roundRect(50,63,1436,898,25);c.stroke()
for(const x of [0,1])for(const y of [0,1]){
 c.save();c.translate(x*1536,y*1024);c.scale(x?-1:1,y?-1:1)
 c.beginPath();c.moveTo(26,193);c.lineTo(12,80);c.lineTo(41,30);c.lineTo(189,41);c.lineTo(74,84);c.closePath();c.fill();c.stroke()
 c.fillStyle='#662eab';c.beginPath();c.moveTo(37,41);c.lineTo(76,53);c.lineTo(57,89);c.lineTo(29,93);c.closePath();c.fill();c.stroke();c.restore()
}
c.beginPath();c.roundRect(...geo.plate,34);c.fill();c.stroke()
c.fillStyle='#6253cf';c.beginPath();c.moveTo(768,6);c.lineTo(797,27);c.lineTo(768,52);c.lineTo(739,27);c.closePath();c.fill();c.stroke()
fs.writeFileSync('forge-guide.png',a.toBuffer('image/png'));fs.writeFileSync('forge-guide.json',JSON.stringify(geo))
