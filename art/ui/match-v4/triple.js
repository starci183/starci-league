import {arena,previewGear} from './effects-model.js'
export const wearer='lirien'
export const loadout=['tim_khong_than','bua_lam','mat_na_liandry']
export function trial(count=0){
 let m=arena()
 for(const id of loadout)m.give(id)
 for(let i=0;i<count;i++)m=previewGear(m,wearer,{hand:0})
 return m
}
