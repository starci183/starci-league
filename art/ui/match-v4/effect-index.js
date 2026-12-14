// Stress-test fixtures for the UI only. These never register effects with the match engine.
const samples={
 field:[
 ['orrund.p','Mountain Core','Orrund',null,'Cộng Giáp cho phe bạn. Hai đồng minh cạnh Orrund nhận gấp đôi.'],
 ['sanctuary','Thánh Địa','Lá phép',1,'Hồi máu cho đồng minh vào pha Chuẩn bị.'],
 ['bua_lam','Suối nguồn','Wellspring',2,'Hồi năng lượng đầu lượt.'],
 ['tim_bang','Gió lạnh','Frostheart',2,'Giảm sát thương đánh thường của đối thủ.'],
 ['day_chuyen_chuoc_toi','Chuông hồi phục','Trang bị',1,'Đồng minh ít máu nhất được hồi máu.'],
 ['orrund.e','Tường đá','Orrund',3,'Giảm sát thương đầu tiên mỗi lượt.'],
 ['pyrra.p','Nhiệt chiến','Pyrra',2,'Đồng minh tăng tốc độ đánh.'],
 ['sylvaren.r','Mưa lá','Sylvaren',1,'Kích hoạt dấu trên các ô khi hết lượt.'],
 ['lirien.e','Mái vòm','Lirien',3,'Phe bạn nhận lá chắn phép.'],
 ['loi_the_ho_ve','Giao ước','Trang bị',4,'Bảo vệ đồng minh có ít máu nhất.']
 ],
 hero:[
 ['mat_na_liandry','Tro Tàn','Duskveil',2,'Đầu lượt của tướng này, chịu sát thương phép bằng 3% máu tối đa.'],
 ['status-silence','Câm Lặng','Lá phép',1,'Không thể tung chiêu.'],
 ['lirien.p','Lăng Kính','Lirien',null,'Giữ dấu khi đổi chỗ. Mất hết dấu khi tướng bị hạ.',3],
 ['status-frost','Băng Giá','Lá phép',2,'Giảm 15% sát thương đánh thường và 8% sát thương chiêu.'],
 ['status-blind','Mù Lòa','Lá phép',1,'Đánh thường trượt mục tiêu.'],
 ['sangrath.p','Hút máu','Sangrath',3,'Hồi máu theo sát thương gây ra.'],
 ['pyrra.e','Phản đòn','Pyrra',1,'Phản lại một phần sát thương.'],
 ['brannoch.p','Đà','Brannoch',null,'Tăng sát thương theo số tầng.',4],
 ['sylvaren.e','Bước lá','Sylvaren',2,'Né lần nhắm mục tiêu kế tiếp.'],
 ['khan_giai_thuat','Thanh tẩy','Trang bị',3,'Chặn một lần khống chế.']
 ],
 slot:[
 ['sylvaren.q','Dấu Tên','Sylvaren · Thornshot',1,'Gây sát thương lên tướng đứng trong ô khi dấu nổ. Ô trống thì dấu biến mất.',2],
 ['sylvaren.r','Mưa tên','Sylvaren · Verdant Volley',1,'Nổ sau nhóm dấu Q trên cùng ô.'],
 ['status-root','Bẫy rễ','Lá phép',2,'Giữ chân tướng tiếp theo bước vào ô.'],
 ['orrund.e','Địa thành','Orrund',3,'Tướng trong ô này được che chắn.'],
 ['ao_choang_lua','Vệt lửa','Trang bị',1,'Gây sát thương phép khi kết thúc lượt.'],
 ['lirien.r','Tinh thạch','Lirien',2,'Tích sức mạnh phép thuật cho tướng trong ô.'],
 ['brannoch.q','Rạn đất','Brannoch',3,'Giảm giáp của tướng trong ô.'],
 ['sanctuary','Mạch sống','Lá phép',2,'Hồi máu khi tướng bước vào ô.'],
 ['pyrra.r','Hỏa điểm','Pyrra',1,'Gây sát thương lên ô vào cuối lượt.'],
 ['sangrath.e','Huyết ấn','Sangrath',4,'Nhận khiên khi mất máu trong ô.']
 ]
}
export const scopes={field:'Sân',hero:'Tướng',slot:'Ô'}
export function sampleEffects(u){
 const owner={field:u.side,hero:u.uid,slot:u.side+'-'+u.lane}
 return Object.entries(samples).flatMap(([scope,items])=>items.map(([icon,name,source,turns,rule,stacks],index)=>({
  id:scope+'-'+index,scope,owner:owner[scope],icon,name,source,turns,rule,stacks,priority:index,
  statusId:icon==='status-silence'?'silence':undefined
 })))
}
export function grouped(records){
 const groups=new Map()
 for(const r of records){
  if(r.turns===0)continue
  const key=r.scope+'/'+r.owner
  if(!groups.has(key))groups.set(key,{scope:r.scope,owner:r.owner,items:[]})
  groups.get(key).items.push(r)
 }
 return [...groups.values()].map(g=>({...g,items:g.items.sort((a,b)=>a.priority-b.priority)}))
}
export function shown(items){
 return items.length>3?[items[0],items[1],{more:items.length-2}]:items
}
export function tickEffects(records){
 return records.map(r=>r.turns==null?r:{...r,turns:Math.max(0,r.turns-1)})
}
export function drawGroups(groups,st,pos,badge,t,info){
 const colors={field:'#ffda7a',hero:'#dd9dff',slot:'#64f9d1'}
 for(const g of groups){
  const {owner,scope,items}=g
  const u=scope==='hero'&&st.units.find(v=>v.uid===owner)
  if(scope==='hero'&&!u)continue
  const point=u?pos(u):null
  const [side,lane]=owner.split('-')
  const x=scope==='field'?202:point?.x??(960+(+lane-2)*263)
  const y=scope==='field'?(side==='A'?623:254):scope==='hero'?point.y-151:(side==='A'?770:397)
  const visible=shown(items)
  const w=scope==='field'?72:58
  t.art('phase',x,y,w*(visible.length+.72),w+18,.86)
  visible.forEach((r,i)=>{
   const id='effects/'+scope+'/'+owner+'/'+i
   badge(id,r.icon,x+(i-(visible.length-1)/2)*(w+6),y,w-4,r.more?'+'+r.more:null,colors[scope],null,true)
   info[id]=[r.name||scopes[scope],items.length+' hiệu ứng',r.more?'Chạm để xem tất cả.':r.rule]
  })
 }
}
