import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import sharp from "sharp";
import {fileURLToPath} from "node:url";
const dir=fileURLToPath(new URL("../../cocos/assets/resources/vfx/sangrath/",import.meta.url));
let pages=0,count=0;
const moon=[..."abc"].flatMap(style=>["basic","q","p","e","ebreak","r"].map(slot=>"moon-"+style+"-"+slot+"-1"));
for(const key of [...moon,"flight-p-1","flight-r-1","flight-r-2"]){
  const path=dir+key+"-spritesheet";
  const page=JSON.parse(readFileSync(path+".json","utf8"));
  const {data,info}=await sharp(path+".png").raw().toBuffer({resolveWithObject:true});
  assert.deepEqual([info.width,info.height,info.channels,page.columns,page.rows,page.cell],[2048,2048,4,8,8,256]);
  const used=new Set();
  if(key==="flight-r-1"){
    const wing=page.items.wing;
    assert.equal(wing.frames.length,64);
    assert.deepEqual(wing.pivot,[32,118]);
    for(const [i,f] of wing.frames.entries()){
      assert.deepEqual([f.x,f.y,f.w,f.h],[i%8*256,Math.floor(i/8)*256,256,256]);
      const alpha=(x,y)=>data[4*((f.y+y)*2048+f.x+x)+3];
      assert(alpha(...wing.pivot)>220,"missing shoulder in pose "+i);
      for(let k=0;k<256;k++)assert(!(alpha(0,k)||alpha(255,k)||alpha(k,0)||alpha(k,255)),"wing bleeds at "+i);
    }
  }
  for (const [id,piece] of Object.entries(page.items)){
    for (const {x,y,w,h} of piece.frames){
      assert(x>=0&&y>=0&&x%256===0&&y%256===0&&w>0&&h>0&&x+w<=2048&&y+h<=2048);
      for(let i=x;i<x+w;i+=256)for(let j=y;j<y+h;j+=256){
        const idx=(j>>8)*8+(i>>8);
        assert(!used.has(idx),id);
        used.add(idx);
      }
      let visible=0;
      for (let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
        const p=(j*2048+i)*4;
        if(data[p+3]>32)visible++;
        if(piece.blend==="add"&&Math.max(data[p],data[p+1],data[p+2])<8)assert(data[p+3]<10,id);
      }
      assert(visible>0,id);
      count++;
    }
  }
  for(let j=0;j<2048;j++)for(let i=0;i<2048;i++)
    if(data[(j*2048+i)*4+3]!==0)assert(used.has((j>>8)*8+(i>>8)));
  pages++;
}
console.log(pages+" pages, "+count+" frames");
