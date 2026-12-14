// Repack the painted Moon board studies onto the same 8x8 grid as hero effects.
import sharp from "sharp";
import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {fileURLToPath} from "node:url";
const root = fileURLToPath(new URL("../../",import.meta.url));
const target=root+"cocos/assets/resources/vfx/match/";
mkdirSync(target,{recursive:true});
const parts=[],items={};
let cell=0;
for(const sheet of ["flow","interrupt","gear-lights"]){
  const path=root+"art/ui/match-v4/assets/"+sheet+"-1-spritesheet";
  const source=JSON.parse(readFileSync(path+".json","utf8"));
  for(const [key,item] of Object.entries(source.items)){
    const frames=[];
    for(const f of item.frames){
      if(cell>=64)throw Error("Atlas full");
      const x=cell%8*256,y=(cell>>3)*256;
      const raw=await sharp(path+".png").extract({left:f.x,top:f.y,width:f.w,height:f.h})
        .resize(250,250,{fit:"contain",background:"#00000000"}).ensureAlpha().raw().toBuffer();
      for(let i=0;i<raw.length;i+=4){
        // The old flow sheet was painted over a translucent light wash.
        // Key out its pedestal and feather the last pixels at each tile edge.
        if(sheet==="flow"){
          const x=(i/4)%250, y=Math.floor(i/1000);
          const edge=Math.min(x,y,249-x,249-y);
          const a=Math.max(0,(raw[i+3]-40)*255/215);
          raw[i+3]=Math.round(a*Math.min(1,edge/29));
        }
        if(raw[i+3]<10 || (item.blend==="add" && Math.max(raw[i],raw[i+1],raw[i+2])<8))raw[i+3]=0;
      }
      parts.push({input:raw,raw:{width:250,height:250,channels:4},left:x+3,top:y+3});
      frames.push({x,y,w:256,h:256});cell++;
    }
    items[key]={blend:item.blend,frames};
  }
}
const name=target+"interaction-1-spritesheet";
await sharp({create:{width:2048,height:2048,channels:4,background:"#00000000"}}).composite(parts).png().toFile(name+".png");
writeFileSync(name+".json",JSON.stringify({columns:8,rows:8,cell:256,items}));
console.log(cell+" interaction frames");
