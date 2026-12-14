const fs=require('fs'),{spawnSync}=require('child_process')
const {performanceTrack}=require('./_work/movie.cjs')
const track=performanceTrack()
const base=process.argv[2],target=process.argv[3]
const args=['-loglevel','error','-y','-threads','3','-i',base],parts=[],graph=[],report=[]
let start=0,total=0,n=0
function original(end){
 if(end<=start)return
 const id='b'+n
 graph.push('[0:v]trim=start_frame='+start+':end_frame='+end+',setpts=PTS-STARTPTS,setsar=1,format=yuv420p['+id+']')
 parts.push('['+id+']');total+=end-start
}
for(let i=0;i<track.list.length;i++){
 const q=track.list[i]
 if(q.label!=='resolve')continue
 const count=fs.readdirSync('_work/native-frames').filter(f=>f.startsWith(n+'-')&&f.endsWith('.jpg')).length
 if(count<30)throw Error('capture '+n)
 const at=Math.round(q.t*.03)
 original(at+(n===0?40:n===2?12:0))
 args.push('-threads','2','-framerate','30','-i','_work/native-frames/'+n+'-%04d.jpg')
 const id='e'+n
 graph.push('['+(n+1)+':v]scale=in_range=full:out_range=tv,format=yuv420p,setsar=1,setpts=PTS-STARTPTS['+id+']')
 parts.push('['+id+']')
 report.push([+(total/30).toFixed(2),count,q.state.results.map(x=>x.name)])
 total+=count
 const after=track.list[i+1]
 start=Math.round((after.t+after.duration)*.03)
 n++
}
original(Math.ceil(track.duration*.03))
graph.push(parts.join('')+'concat=n='+parts.length+':v=1:a=0[out]')
fs.writeFileSync('_work/cut.json',JSON.stringify({total,report},null,2))
console.log(total,report)
const result=spawnSync('ffmpeg.exe',[...args,'-filter_complex_threads','4','-filter_complex',graph.join(';'),'-map','[out]','-an','-c:v','libx264','-pix_fmt','yuv420p','-r','30','-threads','8','-crf','16','-preset','veryfast','-movflags','+faststart',target],{windowsHide:true,stdio:'inherit'})
process.exitCode=result.status??1
