/** Deterministic sink workflow state machine; no DOM or graphics dependency. */
export const STEPS=Object.freeze([
  {id:'sort',label:'Phân loại thức ăn thừa',hint:'Gạt cặn thức ăn vào thùng rác'},
  {id:'prerinse',label:'Rửa sơ bằng nước',hint:'Mở vòi, tráng chén dĩa'},
  {id:'soap',label:'Thoa xà phòng',hint:'Lấy mút, phủ chất tẩy rửa'},
  {id:'scrub',label:'Chà cọ hai tay',hint:'Một tay giữ, tay kia chà'},
  {id:'rinse',label:'Xả sạch bọt xà phòng',hint:'Xối rửa lại bằng nước'},
  {id:'rack',label:'Đặt lên khay để ráo',hint:'Úp chén dĩa, xếp muỗng đũa'}
]);
export const STAGES=Object.freeze(['sorted','rinsed','soapy','scrubbed','clean','racked']);
export const clampPercent=(n)=>Math.max(0,Math.min(100,Number.isFinite(Number(n))?Number(n):100));
export function createEpisode(ids){
  if(!Array.isArray(ids)||ids.length===0||new Set(ids).size!==ids.length)throw Error('Item IDs must be unique and non-empty');
  return {phase:0,selected:null,items:ids.map(id=>({id,stage:'dirty'}))};
}
export function applyItemStage(state,id,step){
  if(!Number.isInteger(step)||step!==state.phase||step<0||step>=STAGES.length)throw Error('Invalid workflow step');
  const item=state.items.find(x=>x.id===id);
  if(!item)throw Error('Unknown item '+id);
  const from=step===0?'dirty':STAGES[step-1];
  if(item.stage!==from)throw Error('Out-of-order item transition: '+item.stage+' expected '+from);
  item.stage=STAGES[step];return item.stage;
}
export function finishStep(state){
  if(state.phase>=STAGES.length)throw Error('Episode complete');
  if(state.items.some(x=>x.stage!==STAGES[state.phase]))throw Error('Cannot advance while items remain');
  state.phase++;return state.phase;
}
export function normalizeVietnamese(input){
  return String(input||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').trim();
}
export function interpretCommand(input){
  const s=normalizeVietnamese(input);
  if(/dat lai|tao me|me moi|reset|lam lai/.test(s))return {type:'reset'};
  if(/(tay trai|ben trai|left)/.test(s)&&/(nam|kh(ep|ep)|mo tay|xoe)/.test(s))
    return {type:'grip',side:'left',open:/nam|kh(ep|ep)/.test(s)?0:100};
  if(/(tay phai|ben phai|right)/.test(s)&&/(nam|kh(ep|ep)|mo tay|xoe)/.test(s))
    return {type:'grip',side:'right',open:/nam|kh(ep|ep)/.test(s)?0:100};
  if(/tu dong|toan bo|tat ca|bat dau rua|rua chen|lam het/.test(s))return {type:'auto'};
  if(/nhat rac|thuc an|phan loai|gat rac/.test(s))return {type:'step',index:0};
  if(/rua so|trang so|mo nuoc|nuoc dau/.test(s))return {type:'step',index:1};
  if(/xa phong|bot rua|thoa/.test(s))return {type:'step',index:2};
  if(/cha|co rua|ky rua/.test(s))return {type:'step',index:3};
  if(/xa sach|xa nuoc|rua lai|trang lai/.test(s))return {type:'step',index:4};
  if(/khay|de rao|up chen|phoi/.test(s))return {type:'step',index:5};
  if(/tiep theo|buoc tiep/.test(s))return {type:'next'};
  return {type:'unknown',raw:s};
}
