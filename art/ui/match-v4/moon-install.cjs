// Install the standalone moon resources alongside the existing kits. Keep import UUIDs on regeneration.
const fs=require('node:fs'),{randomUUID}=require('node:crypto')
const base='../../../cocos/assets/resources/skin/',dst=base+'moon',root='assets/moon/'
const files=require('./assets/moon/slices.json')
fs.mkdirSync(dst,{recursive:true})
if(!fs.existsSync(dst+'.meta')){
 const folder=JSON.parse(fs.readFileSync(base+'kit.meta'))
 folder.uuid=randomUUID()
 fs.writeFileSync(dst+'.meta',JSON.stringify(folder,null,2)+'\n')
}
for(const id of [...Object.keys(files),'back','grove',...Array.from('abcdefghij',k=>'back-'+k)]){
 const target=dst+'/'+id+'.png'
 fs.copyFileSync(id.startsWith('back-')?root+'sfumato/'+id.slice(-1)+'.png':root+id+'.png',target)
 if(fs.existsSync(target+'.meta'))continue
 const original=JSON.parse(fs.readFileSync(base+'panel.png.meta'))
 const meta=JSON.parse(JSON.stringify(original).replaceAll(original.uuid,randomUUID()))
 for(const texture of Object.values(meta.subMetas)){
  texture.displayName=id
  texture.userData.wrapModeS=texture.userData.wrapModeT='clamp-to-edge'
 }
 fs.writeFileSync(target+'.meta',JSON.stringify(meta,null,2)+'\n')
}
