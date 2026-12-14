// Sangrath Moon. One 8x8 page of shoulder-registered poses rigged in Blender.
import sharp from "sharp";
import {writeFileSync,readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import assert from "node:assert/strict";
const src=fileURLToPath(new URL("../../art/sangrath/vfx/_work/flight/",import.meta.url));
const dest=fileURLToPath(new URL("../../cocos/assets/resources/vfx/sangrath/",import.meta.url));
const blank=()=>sharp({create:{width:2048,height:2048,channels:4,background:"#00000000"}});
async function save(key,items,layers){
 const path=dest+"flight-"+key+"-spritesheet";
 await blank().composite(layers).png().toFile(path+".png");
 writeFileSync(path+".json",JSON.stringify({cell:256,columns:8,rows:8,items}));
}
// Run Blender with scripts/art/sangrath-sail.py first. One pose per cell.
const sail=await sharp(src+"../flight3/sail.png").resize(2048,2048).ensureAlpha().raw().toBuffer();
for(let j=3;j<sail.length;j+=4)if(sail[j]<12)sail[j]=0;
const frames=Array.from({length:64},(_,i)=>({i,x:i%8*256,y:Math.floor(i/8)*256,w:256,h:256}));
const input=await sharp(sail,{raw:{width:2048,height:2048,channels:4}}).png().toBuffer();
await save("r-1",{wing:{kind:"strip",blend:"normal",w:1,scale:1,box:[256,256],pivot:[32,118],frames}},[{input,left:0,top:0}]);
const light=src+"p-kit.png";
const lm=await sharp(light).metadata();assert.equal(lm.width,1536);assert.equal(lm.height,1024);
const names=["fissure","talon","splinter","ribbon","comet","crown"];
const bits=[];
for(let i=0;i<6;i++){
  const b=await sharp(light).extract({left:i%3*512,top:Math.floor(i/3)*512,width:512,height:512}).resize(256,256).ensureAlpha().raw().toBuffer();
  for(let j=0;j<b.length;j+=4){
    const hi=Math.max(b[j],b[j+1],b[j+2]);
    b[j+3]=Math.max(0,Math.round((hi-7.65)/.97));
  }
  bits.push(await sharp(b,{raw:{width:256,height:256,channels:4}}).png().toBuffer());
  if(i===0){
    // Two halves of the same painted seal, registered on the original pivot.
    // Part along the break in the centre. Only expose the split after contact.
    for(const sign of [-1,1]){
      const half=Buffer.from(b);
      for(let y=0;y<256;y++)for(let x=0;x<256;x++){
        const cut=128+Math.sin(y*.18)*1.8+Math.sin(y*.061)*2.5;
        const a=4*(y*256+x)+3;
        half[a]=Math.round(half[a]*Math.min(1,Math.max(0,.5+sign*(x-cut)/5)));
      }
      const tag=sign<0?"left":"right";
      const split=await sharp(half,{raw:{width:256,height:256,channels:4}}).png().toBuffer();
      bits[tag]=split;
    }
  }
}
for(const slot of ["p","r"]){
 const items={},parts=[];
 if(slot==="p"){
   const input=await sharp(dest+"moon-a-basic-1-spritesheet.png")
     .extract({left:256,top:0,width:256,height:256}).png().toBuffer();
   parts.push({input,left:1536,top:0});
   items.spark={kind:"piece",blend:"add",w:1,scale:1,box:[256,256],frames:[{x:1536,y:0,w:256,h:256}]};
 }
 if(slot==="p")for(const [i,key] of ["left","right"].entries()){
    const x=i*256,y=256;
    parts.push({input:bits[key],left:x,top:y});
    items[key]={kind:"piece",blend:"add",w:1,scale:1,box:[256,256],frames:[{x,y,w:256,h:256}]};
 }
 const keys=slot==="p"?names:["crown","splinter","talon"];
 for(const [i,name] of keys.entries()){
   const x=256*i;
   parts.push({input:bits[names.indexOf(name)],left:x,top:0});
   items[name]={kind:"piece",blend:"add",w:1,scale:1,box:[256,256],frames:[{x,y:0,w:256,h:256}]};
 }
 // Retain only secondary painted light from Sangrath's registered atlas.
 const old=dest+"moon-a-"+slot+"-1-spritesheet";
 const dict=JSON.parse(readFileSync(old+".json")).items;
 for(const name of slot==="p"?["p-glow"]:["p-glow","r-flame","r-ember"]){
   const p=dict[name],frames=[];
   for(const [i,f] of p.frames.entries()){
     const [x,y]=name==="r-flame"?[i*512,256]:name==="r-ember"?[i*256,1024]:[1792,0];
     const input=await sharp(old+".png").extract({left:f.x,top:f.y,width:f.w,height:f.h}).png().toBuffer();
     parts.push({input,left:x,top:y});frames.push({...f,x,y});
   }
   items[name]={...p,frames};
 }
 await save(slot==="p"?"p-1":"r-2",items,parts);
}
