const {spawn}=require('node:child_process'),{once}=require('node:events'),fs=require('node:fs')
module.exports=async({im,brief,make})=>{
 const {renderer}=require('./_work/render.cjs'),{performanceTrack,sample}=require('./_work/movie.cjs')
 const track=performanceTrack(),fps=30,frames=Math.ceil(track.duration*fps/1000)
 const cv=make(1920,1080),c=cv.getContext('2d'),draw=renderer(c,im,make)
 const args=['-loglevel','error','-y','-f','rawvideo','-vcodec','rawvideo','-s','1920x1080','-framerate',String(fps),'-pix_fmt','rgba','-i','pipe:0','-c:v','libx264','-crf','16','-threads','5','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart','-an',brief+'combat.mp4']
 const idx=Number(process.env.PART||0),count=Number(process.env.PARTS||1)
 const from=Math.floor(frames*idx/count),to=Math.floor(frames*(idx+1)/count)
 if(process.env.BENCH){console.time('12 frames');for(let i=0;i<12;i++){draw('c',sample(track,15000+i*33),15000+i*33);cv.data()}console.timeEnd('12 frames');return}
 if(count>1){
  args[args.length-1]=brief+'part-'+idx+'.mp4'
  args[args.indexOf('-threads')+1]='2'
  for(let i=Math.max(0,from-45);i<from;i++){
   const t=i*1000/fps,view=sample(track,t)
   if(i===Math.max(0,from-45)||i>=from-15)draw('c',view,t)
  }
 }
 const ff=spawn('ffmpeg.exe',args,{windowsHide:true,stdio:['pipe','ignore','inherit']})
 const done=once(ff,'exit')
 for(let i=from;i<to;i++){
  const t=i*1000/fps,view=sample(track,t)
  draw('c',view,t)
  if(i%120===0)console.log('frame',i,'/',frames)
  if([0,60,167,230,265,440,590,780,1002,1041,1160].includes(i))fs.writeFileSync(brief+'film-'+i+'.jpg',cv.toBuffer('image/jpeg',90))
  if(!ff.stdin.write(Buffer.from(cv.data())))await once(ff.stdin,'drain')
 }
 ff.stdin.end();const [code]=await done
 if(code)throw Error('ffmpeg exit '+code)
 console.log('Movie ready',frames)
}
