const fs=require('fs'),sharp=require('sharp'),names=require('./equipment-names.json')
const dir='../../style-test/items/'
const lines=f=>fs.readFileSync(dir+f,'utf8').trim().split(/\r?\n/).map(x=>x.split('\t'))
const jobs=Object.fromEntries(lines('jobs.tsv').map(([id,role,job])=>[id,job]))
const hex=Object.fromEntries(lines('pal32.tsv').map(([id,vi,col])=>[id,col]))
const palettes={
'long-sword':'moon-silver blade, oxblood leather, small vermilion stone','oversized-rod':'antique honey gold, faceted grape-purple orb','recurve-bow':'polished warm walnut and yellow-gold, cool white string',glove:'oxblood leather, copper knuckles and orange sparks','chain-vest':'pale silver interlocking rings on deep Prussian blue lining',cloak:'deep royal blue velvet with a shining white silver clasp','giants-belt':'rich brown leather, copper, bright emerald buckle',tear:'translucent cyan glass and a hot white core with a single soft curling tail',
kiem_tu_than:'obsidian steel with a molten blood-red fissure, brass pommel',sung_hextech:'bronze frame with a luminous pale turquoise crystal, bright ivory edge',cuong_dao:'smoky graphite and hot coral edge, honey gold accent',vo_cuc_kiem:'polished warm gold guard, white edge with a golden line and deep violet gem',ao_choang_bong_toi:'inky dark plum silk, silver clasp and lavender glint',dao_tim:'amethyst edge, silver guard with icy pale cyan light',sterak:'black cherry enamel and golden bronze with silvery claws',giao_shojin:'frost blue and warm gold with a deep cobalt tassel',mu_rabadon:'indigo silk, a warm brass band, vivid violet orb',nanh_nashor:'ivory fang, hot magenta energy, smoky purple grip',gang_bao_thach:'bright silver plates, lavender crystal facets and purple haze',vuong_mien:'yellow-gold large planes with a saturated ruby cabochon',quy_thu:'black plum leather cover with luminous violet seal and ivory pages',mat_na_liandry:'ivory mask, thin rose cracks, luminous pink blossom light',truong_truong_sinh:'ivory wings and warm gold around a deep violet prism',dai_bac:'bronze and warm orange with muted walnut',diet_khong_lo:'bright yellow-green crystal edge with dark pine-brown shaft',tim_bang:'transparent glacier blue and ice-white rim over navy shadows',sat_thu_kraken:'dark sea-green metal and bright turquoise edge with golden accents',y_chi_titan:'jade green crescent edges with deep bronze center and waist',than_kiem_manamune:'electric azure glass, cool pale silver with dark royal blue accents',ke_thu_thap:'amber polished metal, dark walnut with blue-black shadow',giap_thien_than:'ivory wings with pale gold breastplate and soft pink core',khan_giai_thuat:'iridescent silver silk and pale sky-blue highlights, a muted gold clasp',tim_khong_than:'indigo heart and brilliant rose-red gemstone restrained gold band',ban_dong_hanh_luden:'warm tangerine luminous ball in red copper setting with a white-hot core',ao_choang_gai:'dark jade steel with silver thorns and green highlights',giap_gargoyle:'blue-grey stone with indigo eyes and violet light',ao_choang_lua:'bright marigold sun clasp, red-orange cloth and honey embers',loi_the_ho_ve:'warm ivory and silver face with a small gold centerpiece and soft azure detail',vuot_rong:'deep sapphire scales and pearly ivory talons',khien_hu_vo:'pale silver crescent on midnight indigo enamel with a blue star',mu_thich_nghi:'brushed dark silver and bright blue-green crest',giap_warmog:'a forest-green torso with mature leaf-gold shoulders and a lime gemstone',day_chuyen_chuoc_toi:'pale champagne gold, feather-white wings, icy mint gem shining at center',bua_lam:'vivid water-blue flame, silver cage and white core'}
const path='_work/items-v5'
fs.mkdirSync(path,{recursive:true})
;(async()=>{
 const briefs=[]
 for(const id of Object.keys(names)){
  const subject=jobs[id].replace(/(Hue:|Colours:|Colors:|RICHNESS:|Background ).*$/i,'').replace(/^Item: /,'')
  if(!subject||!hex[id]||!palettes[id])throw Error(id)
  for(const [k,file] of Object.entries({clay:'guide/clay',color:'guide/color',ref:'ref'})){
   const src=dir+id+'/'+file+'.png'
   await sharp(src).resize(192,192).png().toFile(path+'/'+id+'-'+k+'.png')
  }
  briefs.push({id,subject,hex:hex[id],material:palettes[id],name:names[id]})
 }
 fs.writeFileSync(path+'/briefs.json',JSON.stringify(briefs,null,2))
 console.log(briefs.length)
})()
