const sharp=require('sharp'),fs=require('fs')
const map={
 panel:[24,37,942,480,103,114,96,116],
 crest:[974,123,545,191],jewel:[1040,348,408,118],
 gold:[25,555,520,113,27,109,28,110],
 violet:[554,558,380,104,24,78,24,76],
 heading:[949,565,566,84,19,123,19,124],
 cell:[65,747,204,201,35,36,35,36],
 selected:[333,733,236,228,57,57,57,57],
 ring:[618,725,235,238],shine:[876,685,639,319]
}
;(async()=>{
fs.mkdirSync('assets/forge-kit',{recursive:true})
const config={}
for(const [k,[left,top,width,height,...slice]] of Object.entries(map)){
 const a=sharp('forge-sheet.png').extract({left,top,width,height})
 await a.png().toFile('assets/forge-kit/'+k+'.png')
 const [t,r,b,l]=slice
 config[k]={file:k+'.png',width,height,source:{left,top},mode:slice.length?'sliced':'sprite',...(slice.length?{insets:{top:t,right:r,bottom:b,left:l}}:{})}
}
fs.writeFileSync('assets/forge-kit/slices.json',JSON.stringify(config,null,2))
})()
