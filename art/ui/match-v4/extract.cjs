// Extract the nine independent painted sprites from each RGBA sheet, retaining the artist's alpha.
const sharp=require('sharp'),fs=require('node:fs')
const regions={seal:[2,2,374,506],mana:[2,511,374,400],nameplate:[380,2,724,222],button:[380,225,724,222],chain:[380,448,724,363],phase:[380,815,724,207],turn:[1105,2,430,420],medal:[1105,425,430,373],tag:[1105,815,430,207]}
const cuts={nameplate:[36,104,36,104],button:[40,92,40,92],phase:[28,90,28,90],chain:[80,112,80,112],tag:[30,66,30,66]}
;(async()=>{
const meta={}
for (const k of 'abc') {
 const src=sharp('kit-'+k+'.png'), data=await src.raw().toBuffer()
 const out='assets/'+k; fs.mkdirSync(out,{recursive:true});meta[k]={}
 for (const [n,[x,y,w,h]] of Object.entries(regions)){
  let l=x+w,r=x,t=y+h,b=y
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)if(data[(j*1536+i)*4+3]>30){l=Math.min(i,l);r=Math.max(i,r);t=Math.min(j,t);b=Math.max(j,b)}
  const rect={left:l-2,top:t-2,width:r-l+5,height:b-t+5}
  await src.clone().extract(rect).png().toFile(out+'/'+n+'.png')
  meta[k][n]={...rect,...cuts[n]?{insetsTRBL:cuts[n],preserveCenterCrest:true}:{fixed:true}}
 }
 console.log(k,Object.entries(meta[k]).map(([name,m])=>name+' '+m.width+'x'+m.height).join(' '))
}
fs.writeFileSync('assets/slices.json',JSON.stringify(meta,null,2))
})()
