const fs=require('fs'),sharp=require('sharp')
;(async()=>{
 const parts=[],items={}
 for(const [i,name] of ['craft','equip','remove'].entries()){
  const p=await sharp('_work/light'+i+'.png').resize(512,512).greyscale().raw().toBuffer()
  const data=Buffer.alloc(512*512*4),col=[[255,195,82],[255,197,94],[105,231,255]][i]
  for(let j=0;j<512*512;j++){
    let alpha=Math.max(0,p[j]-2)
    for(let k=0;k<3;k++)data[j*4+k]=col[k]+(255-col[k])*(alpha/255)**3
    data[j*4+3]=alpha
  }
  parts.push({input:data,raw:{width:512,height:512,channels:4},left:i*512,top:0})
  items[name]={blend:'add',kind:'light',frames:[{i:0,x:i*512,y:0,w:512,h:512}]}
 }
 const file='assets/gear-lights-1-spritesheet'
 await sharp({create:{width:1536,height:512,channels:4,background:'#00000000'}}).composite(parts).png().toFile(file+'.png')
 fs.writeFileSync(file+'.json',JSON.stringify({items},null,2))
})()
