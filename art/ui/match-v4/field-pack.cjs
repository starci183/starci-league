const fs=require('fs'),sharp=require('sharp')
const sheets={'clasp-vc/q':['magnet','grab-burst','card-trail','card-halo','magnet-aura'],'clasp-vc/r':['r-static','r-burst','r-rings'],'clasp-vc/e':['e-xmark','e-aura','zap'],'mordrek/p':['p-soul','p-burn','p-thread','p-ash'],'cinderclaw-vc/p':['p-swirl','p-glow','p-card-burn','p-card-gold'],'spells/foresight':['swirl','orb'],'noctua/r':['wing','moon'],'noctua/r-2':['burn']}
;(async()=>{
const tiles=[],sheet={cell:256,items:{}}
for(const [dir,names] of Object.entries(sheets)){
 const src='../../../cocos/assets/resources/vfx/'+dir+(/-2$/.test(dir)?'':'-1')+'-spritesheet'
 const items=JSON.parse(fs.readFileSync(src+'.json')).items
 for(const name of names){
  const item=items[name],frames=[]
  if(!item)throw Error(dir+name)
  for(const [i,f] of item.frames.slice(0,4).entries()){
    const {data:input,info}=await sharp(src+'.png').extract({left:f.x,top:f.y,width:f.w,height:f.h}).resize(250,250,{fit:'inside'}).png().toBuffer({resolveWithObject:true})
    const x=(tiles.length%7)*256+3,y=Math.floor(tiles.length/7)*256+3
    tiles.push({input,left:x,top:y});frames.push({i,x,y,w:info.width,h:info.height})
  }
  sheet.items[name]={source:dir,kind:item.kind,blend:item.blend,frames}
 }
}
await sharp({create:{width:1792,height:256*Math.ceil(tiles.length/7),channels:4,background:'#00000000'}}).composite(tiles).png().toFile('assets/field-1-spritesheet.png')
fs.writeFileSync('assets/field-1-spritesheet.json',JSON.stringify(sheet,null,2))
const {width,height}=await sharp('assets/interrupt-1-spritesheet.png').metadata()
const fx={cell:256,items:{}}
for(const [i,n] of ['fracture','flare','paper','ash'].entries()){
 const w=width/2,h=height/2
 fx.items[n]={blend:i<2?'add':'normal',kind:'piece',w:1,scale:1,box:[w,h],frames:[{i:0,x:i%2*w,y:Math.floor(i/2)*h,w,h}]}
}
fs.writeFileSync('assets/interrupt-1-spritesheet.json',JSON.stringify(fx,null,2))
})()
