import {rows} from './matrix.js'
import {fieldState} from './field.js'
import {renderer} from './render.js'
import {game} from './duel.js'
import fs from 'node:fs'
import {performanceTrack,sample} from './performance.mjs'
export function renderStudio(im,make){
 const c=make(1920,1080),g=game(),draw=renderer(c.getContext('2d'),im,make)
 g.restart(0,0);const s=g.snapshot(0)
 const save=(id,at,row)=>{
  const v=fieldState({...s,st:structuredClone(s.st)},row,at)
  draw('c',v,Math.floor(at*row.ms));fs.writeFileSync('_work/'+id+'.jpg',c.toBuffer('image/jpeg',94))
 }
 for(const row of rows)save('action-'+row.id,row.id==='break'?.68:.5,row)
 g.restart(2,0);g.press('counter',10);g.tick(1510);g.tick(6510)
 draw('c',g.snapshot(7350),7350)
 fs.writeFileSync('_work/response.jpg',c.toBuffer('image/jpeg',93))
 for(let i=0;i<7;i++)save('tear-'+i,[.1,.27,.38,.45,.56,.72,.9][i],rows[0])
 fs.writeFileSync('_work/matrix.json',JSON.stringify(rows,null,2))
 if(process.argv.includes('--tear')){
   const track=performanceTrack(),q=track.list.find(a=>a.label==='resolve'),v=sample(track,q.t)
   const state={...v,phase:'field',flight:null,hits:[],st:q.extra.exchange.before}
   fs.mkdirSync('_work/tear',{recursive:true})
   for(let i=0;i<40;i++){
     state.field={id:'break',p:i/39}
     draw('c',state,q.t+i*1000/30)
     fs.writeFileSync('_work/tear/'+String(i).padStart(3,'0')+'.jpg',c.toBuffer('image/jpeg',96))
   }
 }
 console.log('Verified',rows.length)
}
