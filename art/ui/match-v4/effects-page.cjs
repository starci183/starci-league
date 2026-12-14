const fs=require('fs'),esbuild=require('esbuild')
if(process.argv.includes('--test')){
 esbuild.buildSync({entryPoints:['effects-test.mjs'],outfile:'_work/effects-test.cjs',bundle:true,platform:'node',external:['@napi-rs/canvas']})
 require('./_work/effects-test.cjs')
}else{
 const css=Object.entries({Quiet:'BeVietnamPro-Regular',Ink:'Alegreya-Variable',ScriptFace:'Alegreya-Italic-Variable',Body:'BeVietnamPro-SemiBold',Title:'Spectral-Bold',Digits:'SairaCondensed-ExtraBold'}).map(([n,f])=>'@font-face{font-family:'+n+';src:url(data:font/ttf;base64,'+fs.readFileSync('../../../cocos/assets/resources/fonts/'+f+'.ttf').toString('base64')+')}').join('')
 const code=esbuild.buildSync({entryPoints:['effects-main.js'],platform:'browser',bundle:true,write:false,minify:true}).outputFiles[0].text
 const content=fs.readFileSync('effects.template.html','utf8').replace('/*FONTS*/',()=>css).replace('/*APP*/',()=>'window.DATA='+fs.readFileSync('_work/effects-data.json','utf8')+';'+code.replace(/<\/script/gi,'<\\/script'))
 const info=process.argv.includes('--info')
 const page=info?content.replace('<body>','<body class="info-review">'):content
 fs.writeFileSync(info?'_work/StarCi-Info.html':'_work/effects.html',page.replace('/*UI*/',()=>['forge','hero-sheet','effect-panel','inspect-v8','moon',...(info?['info-review']:[])].map(k=>fs.readFileSync(k+'.css','utf8')).join('\n')))
 console.log(content.length)
}
