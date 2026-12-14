const fs=require('node:fs'),esbuild=require('esbuild')
const v4=fs.readFileSync('_work/index.html','utf8')
const css=v4.slice(v4.indexOf('@font-face'),v4.indexOf('*{box-sizing'))
const p=v4.indexOf('window.PAINT='),data=v4.slice(p,v4.indexOf('};',p)+2)
if(data.length<9000000)throw Error('Missing art')
const code=esbuild.buildSync({entryPoints:['native.js'],minify:true,platform:'browser',bundle:true,format:'iife',write:false,target:'es2022'}).outputFiles[0].text
const html=fs.readFileSync('../../../cocos/build/web-desktop/index.html','utf8')
fs.writeFileSync('_work/arena-vfx.html',html.replace('</head>','<style>'+css+'</style></head>').replace('</body>',()=>'<script>'+data+code.replace(/<\/script/gi,'<\\/script')+'</script></body>'))
console.log(css.length,data.length,code.length)
