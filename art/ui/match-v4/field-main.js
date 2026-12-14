import {rows} from './matrix.js'
import {fieldState} from './field.js'
import {renderer} from './render.js'
import {game} from './duel.js'
const $=id=>document.getElementById(id),canvas=document.querySelector('canvas'),im={},g=game()
const make=(w,h)=>{const a=document.createElement('canvas');a.width=w;a.height=h;return a}
const el=(tag,text,parent)=>{const element=document.createElement(tag);element.textContent=text;parent.append(element);return element}
let current=0,at=0,paused=false,prev=0,draw,base,group
if(location.protocol==='file:')document.querySelector('header a').href='StarCi-League-4-luot.mp4'
const demoLink=el('a','Icon & đồ',document.querySelector('header nav'))
demoLink.href=location.protocol==='file:'?'StarCi-Hieu-ung.html':'./effects.html'
function toggle(matrix){
 $('layout').hidden=matrix;$('table').hidden=!matrix
 $('show').setAttribute('aria-pressed',String(!matrix));$('matrix').setAttribute('aria-pressed',String(matrix))
}
function seek(ms){at=ms;paused=true;paint()}
function select(n){
 current=(n+rows.length)%rows.length;const r=rows[current]
 toggle(false);at=0;paused=false;$('jump').value=String(current)
 for(const [i,b] of [...$('list').querySelectorAll('button')].entries())b.setAttribute('aria-pressed',i===current?'true':'false')
 $('title').textContent=r.title;$('route').textContent=r.from+' → '+r.to;$('source').textContent='· '+r.source
 $('beats').replaceChildren()
 const marks=[0,r.t1,r.t2,r.ms]
 for(const [j,txt] of [r.prep,r.action,r.settle].entries()){
  const b=el('button','',$('beats'))
  el('b',marks[j]+'–'+marks[j+1]+' ms',b);b.append(txt);b.onclick=()=>seek((marks[j]+marks[j+1])/2)
 }
 $('guard').textContent=r.guard
 if(location.protocol!=='file:')history.replaceState(null,'','#'+r.id)
 paint()
}
function paint(){
 if(!draw)return
 const row=rows[current],t=Math.min(at,row.ms),s={...base,st:structuredClone(base.st)}
 const view=fieldState(s,row,t/row.ms)
 draw('c',view,t)
 $('clock').textContent=Math.round(t)+' / '+row.ms+' ms'
 $('range').value=t*1000/row.ms
 $('play').textContent=paused?'Phát':'Dừng'
 const j=t<row.t1?0:t<row.t2?1:2
 Array.from($('beats').children).forEach((b,i)=>b.classList.toggle('active',i===j))
}
async function start(){
 await Promise.all([...Object.entries(window.PAINT).map(async([k,v])=>{let a=im[k]=new Image();a.src=v;await a.decode()}),...['Title','Body','Digits'].map(f=>document.fonts.load('22px '+f))])
 delete window.PAINT
 draw=renderer(canvas.getContext('2d'),im,make);g.restart(0,0);base=g.snapshot(0)
 for(const [i,row] of rows.entries()){
  const n=String(i+1).padStart(2,'0')
  if(group!==row.group){group=row.group;el('p',group,$('list'))}
  const btn=el('button','',$('list'));el('span',n,btn);btn.append(row.title);btn.onclick=()=>select(i)
  el('option',n+' · '+row.title,$('jump')).value=String(i)
  const tr=el('tr','',$('body')),th=el('td','',tr)
  el('button',n+'  '+row.title,th).onclick=()=>{select(i);scrollTo(0,0)}
  el('small',row.source+' · '+row.ms+' ms',th)
  for(const v of [row.from+' → '+row.to,row.prep,row.action,row.settle])el('td',v,tr)
  const cell=el('td',row.guard,tr);el('small',row.engine,cell)
 }
 $('jump').onchange=e=>select(+e.target.value);$('matrix').onclick=()=>toggle(true);$('show').onclick=()=>toggle(false)
 $('play').onclick=()=>{if(paused&&at>=rows[current].ms)at=0;paused=!paused;paint()};canvas.onclick=$('play').onclick
 $('range').oninput=e=>seek(rows[current].ms*e.target.value/1000)
 $('again').onclick=()=>select(current);$('prev').onclick=()=>select(current-1);$('next').onclick=()=>select(current+1)
 addEventListener('keydown',e=>{if(['INPUT','SELECT','BUTTON'].includes(e.target.tagName))return
  if(e.key==='ArrowRight')select(current+1);if(e.key==='ArrowLeft')select(current-1)
  if(e.code==='Space'){e.preventDefault();$('play').click()}})
 select(Math.max(0,rows.findIndex(r=>r.id===location.hash.slice(1))))
 const tick=t=>{requestAnimationFrame(tick);const dt=t-prev;if(dt<24)return;prev=t
  if(!paused&&!$('layout').hidden){at+=Math.min(dt,80)*Number($('speed').value);if(at>rows[current].ms+460)at=0;paint()}}
 requestAnimationFrame(tick)
}
start().catch(e=>{$('title').textContent=String(e);console.error(e)})
