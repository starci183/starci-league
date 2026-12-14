const sharp=require('sharp'),fs=require('node:fs')
const out='assets/frames/'
fs.mkdirSync(out,{recursive:true})
;(async()=>{
const img=sharp('frames-sheet.png'),{data,info}=await img.raw().toBuffer({resolveWithObject:true})
const names=['hero-b-en','hero-b-us','back','attack','spell','skill-q','skill-r','item','skill-e']
const frames={}
for(const [i,n] of names.entries()){
 const x=Math.floor(i%3*info.width/3),y=Math.floor(Math.floor(i/3)*info.height/3),w=Math.floor(info.width/3),h=Math.floor(info.height/3)
 let l=x+w,r=x,t=y+h,b=y
 for(let j=y;j<y+h;j++)for(let a=x;a<x+w;a++)if(data[(j*info.width+a)*4+3]>130){l=Math.min(a,l);r=Math.max(a,r);t=Math.min(j,t);b=Math.max(j,b)}
 const rect={left:l-1,top:t-1,width:r-l+3,height:b-t+3}
 if(rect.top+rect.height>info.height)rect.height=info.height-rect.top
 const tile=img.clone().extract(rect)
 await tile.clone().png().toFile(out+n+'.png')
 frames[n]=rect
 if(n==='back')continue
 // Derive the Cocos sprite stencil from each painted frame's own aperture.
 const pixels=await tile.raw().toBuffer(),W=rect.width,H=rect.height,mask=Buffer.alloc(W*H*4)
 const stack=[Math.floor(H/2)*W+Math.floor(W/2)]
 while(stack.length){
   let j=stack.pop();if(j<0||j>=W*H||mask[j*4+3]||pixels[j*4+3]>=225)continue
   mask.fill(255,j*4,j*4+4);stack.push(j+W,j-W,j-1,j+1)
 }
 const coverage=mask.filter((v,i)=>i%4===3&&v>0).length/(W*H)
 if(coverage<.33||coverage>.82||mask[3])throw Error('open mask '+n+' '+coverage)
 console.log(n,rect,coverage.toFixed(3))
 await sharp(mask,{raw:{width:W,height:H,channels:4}}).png().toFile(out+n+'-win.png')
}
fs.writeFileSync(out+'frames.json',JSON.stringify(frames,null,2))
const meta={cell:256,items:{}}
const edges=[0,314,627,941,1254]
for(const [r,name] of ['draw','play','summon','link'].entries()){
 meta.items[name]={kind:'strip',w:1.25,scale:1,blend:'add',box:[314,314],frames:[0,1,2,3].map(i=>({i,x:edges[i],y:edges[r],w:edges[i+1]-edges[i],h:edges[r+1]-edges[r]}))}
}
fs.writeFileSync('assets/flow-1-spritesheet.json',JSON.stringify(meta,null,2))
// Use the project's original hero and spell art for hits. Repack only the frames the playtest needs.
const defs={atk:['sangrath/basic-3','b-hit'],q:['sangrath/q-1','q-flash'],ice:['lirien/q-1','qburst'],rain:['lirien/r-1','rimpact'],wall:['spells/barrier-1','dome'],slow:['spells/exhaust-1','haze'],counter:['spells/counterspell-1','cut'],fire:['spells/ignite-1','spiral'],burn:['spells/ignite-1','spiral'],bolt:['lirien/basic-1','bburst']}
defs.pyrq=['pyrra/q-1','boom'];defs.pyratk=['pyrra/basic-1','hit']
const clips=[],hits={cell:256,items:{}}
for(const [id,[sheet,part]] of Object.entries(defs)){
 const s='../../../cocos/assets/resources/vfx/'+sheet+'-spritesheet'
 const src=JSON.parse(fs.readFileSync(s+'.json')).items[part]
 const item=hits.items[id]={...src,source:sheet+'/'+part,frames:[],box:[256,256],w:1,scale:1}
 for(const [i,f] of src.frames.entries()){
  const {data:input,info}=await sharp(s+'.png').extract({left:f.x,top:f.y,width:f.w,height:f.h}).resize(252,252,{fit:'inside'}).png().toBuffer({resolveWithObject:true})
  const left=clips.length%5*256+2,top=Math.floor(clips.length/5)*256+2
  clips.push({input,left,top});item.frames.push({i,x:left,y:top,w:info.width,h:info.height})
 }
}
await sharp({create:{width:1280,height:Math.ceil(clips.length/5)*256,channels:4,background:'#00000000'}}).composite(clips).png().toFile('assets/hits-1-spritesheet.png')
fs.writeFileSync('assets/hits-1-spritesheet.json',JSON.stringify(hits,null,2))
})().catch(e=>{console.error(e);process.exitCode=1})
