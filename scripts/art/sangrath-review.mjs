// Pack painted study pages for the Cocos review build. Each tile is measured in board card widths.
import sharp from "sharp";
import {mkdirSync,readFileSync,writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
const source=fileURLToPath(new URL("../../art/sangrath/_work/moon/",import.meta.url));
const dest=fileURLToPath(new URL("../../cocos/assets/resources/vfx/sangrath/",import.meta.url));
mkdirSync(dest,{recursive:true});
for(const key of "pqer")await sharp(source+key+".png").resize(256,256,{kernel:"lanczos3"}).png().toFile(source+key+"-256.png");
const table=["style\tslot\tasset\tgrid\tblend\tseconds"];
for(const style of "abc"){
 const file=source+style+"-kit.png";
 const {width,height}=await sharp(file).metadata();
 if(width!==1536||height!==1024)throw Error("Expected three columns and two rows");
 for(const [slot,pieces] of Object.entries({
  p:[["price",0,1,1,.40],["return",3,1,1,.56]],
  basic:[["cut",1,1,1,.51],["spark",2,1,1,.51]],
  q:[["cleave",4,2,2,.74],["spark",2,1,1,.74]],
  e:[["shell",5,2,2,.78]],ebreak:[],
  r:[["wings",7,4,2,1.18],["core",0,1,1,1.18]]
 })){
  const items={},layers=[];
  let x=0;
  for(const [name,index,cols,rows,duration] of pieces){
   const solid=index>5,cell=solid?418:512;
   const w=cols*256,ht=rows*256;
   const img=sharp(solid?source+"sangrath-1-spritesheet.png":file)
     .extract({left:(index%3)*cell,top:Math.floor(index/3)*cell+(index===7?46:0),width:cell,height:index===7?268:cell})
     .resize(w,ht,{fit:"contain",background:"#00000000"}).ensureAlpha();
   // Same light key as vfx_cut.py. Preserve the paint's registration in the tile.
   const raw=await img.raw().toBuffer();
   for(let i=0;i<raw.length;i+=4){
     if(solid){
       if(raw[i+3]<8)raw[i+3]=0;
       continue;
     }
     const brightest=Math.max(raw[i],raw[i+1],raw[i+2]);
     raw[i+3]=Math.max(0,Math.round((brightest-7.65)/.97));
   }
   const input=await sharp(raw,{raw:{width:w,height:ht,channels:4}}).png().toBuffer();
   layers.push({input,left:x,top:0});
   const blend=solid?"normal":"add";
   items[name]={kind:"piece",blend,w:cols,scale:1,box:[w,ht],frames:[{x,y:0,w,h:ht}]};
   table.push([style,slot,name,cols+"x"+rows,blend,duration].join("\t"));
   x+=w;
   if(x>2048||ht>2048)throw Error("Page overflow");
  }
  // Repack the original painted motion stages. Never change a sealed page.
  const extras={
    p:[["p-1","p-glow","p-wisp"]],
    basic:[["basic-3","b-hit"],["basic-1","b-burst"]],
    q:[["basic-3","b-hit"],["q-2","q-swirl","q-spray"]],
    e:[["e-1","e-bubble","e-glint","e-ribbon"]],
    ebreak:[["ebreak-1","x-burst","x-flash"]],
    r:[["r-1","r-flame","r-ember"],["p-1","p-glow"]]
  };
  const used=new Set();
  function reserve(w,h){
    for(let y=0;y<=8-h;y++)for(let x=0;x<=8-w;x++){
      const cells=Array.from({length:w*h},(_,i)=>(y+Math.floor(i/w))*8+x+i%w);
      if(cells.some(c=>used.has(c)))continue;
      cells.forEach(c=>used.add(c));
      return {x:x*256,y:y*256};
    }
    throw Error("No free reservation on "+slot);
  }
  for(const piece of Object.values(items)){
    const [f]=piece.frames;
    const at=reserve(f.w/256,f.h/256);
    if(at.x!==f.x||at.y!==f.y)throw Error("Invalid base reservation");
  }
  for(const [sheet,...names] of extras[slot]){
    const base=dest+sheet+"-spritesheet";
    const assets=JSON.parse(readFileSync(base+".json","utf8")).items;
    for(const key of names){
      const piece=assets[key], frames=[];
      for(const f of piece.frames){
        const cols=Math.ceil(f.w/256),rows=Math.ceil(f.h/256);
        const pos=reserve(cols,rows);
        const raw=await sharp(base+".png").extract({left:f.x,top:f.y,width:f.w,height:f.h}).ensureAlpha().raw().toBuffer();
        if(piece.blend==="add")for(let i=0;i<raw.length;i+=4){
          const bright=Math.max(raw[i],raw[i+1],raw[i+2]);
          if(bright<8)raw[i+3]=0;
        }
        const input=await sharp(raw,{raw:{width:f.w,height:f.h,channels:4}}).png().toBuffer();
        frames.push({...f,...pos});
        layers.push({input,left:pos.x,top:pos.y});
        table.push([style,slot,key,cols+"x"+rows,piece.blend,slot==="ebreak" ? .46 : pieces[0][4]].join("\t"));
      }
      items[key]={...piece,frames};
    }
  }
  const path=dest+"moon-"+style+"-"+slot+"-1-spritesheet";
  await sharp({create:{width:2048,height:2048,channels:4,background:"#00000000"}}).composite(layers).png().toFile(path+".png");
  writeFileSync(path+".json",JSON.stringify({cell:256,columns:8,rows:8,items}));
 }
}
writeFileSync(source+"sheet-spec.tsv",table.join("\n")+"\n");
