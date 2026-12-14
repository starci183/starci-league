// Local film export. Rasterise the same hero sheet with the real fonts and item states.
const fs=require('node:fs'),http=require('node:http'),esbuild=require('esbuild'),crypto=require('node:crypto')
const key=crypto.randomUUID()
const {art,rows,slices}=require('./_work/effects-data.json')
const folder='_work/triple'
fs.mkdirSync(folder,{recursive:true})
const css=fs.readFileSync('_work/effects.html','utf8').split('<style>')[1].split('</style>')[0]
 .replace(/([\d.]+)(dvh|vw)\b/g,(_,v,unit)=>Number(v)*(unit==='vw'?12.8:7.2)+'px')
const script=esbuild.buildSync({stdin:{resolveDir:process.cwd(),contents:`
import {createSheet} from './hero-sheet.js'
import {trial,wearer} from './triple.js'
async function render(){
 const sheet=createSheet(window.DATA),status=document.querySelector('output')
 const css=document.querySelector('style').textContent
 for(const tag of ['two','choose','three']){
   const model=trial(tag==='three'?3:2)
   sheet.open({model,unit:model.unit(wearer),world:model.w,submit(){}})
   const box=document.querySelector('.hero-sheet')
   if(tag==='choose')box.querySelector('.hs-add').click()
   await document.fonts.ready
   const holder=document.createElement('div')
   holder.setAttribute('style','position:relative;width:1280px;height:720px;overflow:hidden;')
   const styles=document.createElement('style')
   styles.textContent=css+' dialog.hero-sheet[open]{position:absolute;inset:0;display:block} .hs-interior{font-size:inherit}'
   styles.textContent+=' * ,*::before,*::after {animation:none!important}'
   holder.append(styles)
   const copy=box.cloneNode(true)
   copy.querySelector('.hs-interior').className=tag==='choose'?'hs-interior hs-compact hs-tight':'hs-interior'
   holder.append(copy)
   const xml=new XMLSerializer().serializeToString(holder)
   const svg='<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" viewBox="0 0 1280 720"><foreignObject width="1280" height="720">'+xml+'</foreignObject></svg>'
   const pic=new Image()
   pic.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
   await pic.decode()
   const c=document.createElement('canvas');c.width=1920;c.height=1080
   c.getContext('2d').drawImage(pic,0,0,1920,1080)
   const b=await new Promise(resolve=>c.toBlob(resolve))
   const res=await fetch('./'+tag,{method:'POST',body:b})
   if(!res.ok)throw Error('Export '+tag)
   sheet.close()
   status.textContent+=' '+tag
 }
 status.textContent+=' • OK'
}
render().catch(e=>{document.querySelector('dialog[open]')?.close();document.querySelector('output').textContent=String(e)})
`},platform:'browser',bundle:true,write:false,minify:true}).outputFiles[0].text
const entries=Object.entries(art).filter(([k])=>/^(smith-|splash-lirien|orrund|lirien\.|tim_khong_than|mat_na_liandry|bua_lam)/.test(k))
const page='<!doctype html><meta charset=utf-8><title>StarCi League · Xuất cảnh Lirien</title><style>'+css+'</style><output>Lirien</output><script>window.DATA='+JSON.stringify({art:Object.fromEntries(entries),rows,slices})+';'+script+'</script>'
const done=new Set()
const server=http.createServer((req,res)=>{
 const tag=req.url.slice(key.length+2)
 if(req.url==='/'+key+'/'&&req.method==='GET'){res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(page)}
 if(req.method!=='POST'||req.url!=='/'+key+'/'+tag||!['two','choose','three'].includes(tag)||req.headers['content-type']!=='image/png'||req.headers.origin!=='http://127.0.0.1:'+server.address().port){res.writeHead(404);return res.end()}
 let size=0,buf=[]
 req.on('data',b=>{size+=b.length;if(size>12000000)req.destroy();else buf.push(b)})
 req.on('end',()=>{fs.writeFileSync(folder+'/'+tag+'.png',Buffer.concat(buf));done.add(tag);console.log(tag,size);res.end('ok');if(done.size===3)server.close()})
})
server.listen(0,'127.0.0.1',()=>console.log('http://127.0.0.1:'+server.address().port+'/'+key+'/'))
setTimeout(()=>server.close(),300000).unref()
