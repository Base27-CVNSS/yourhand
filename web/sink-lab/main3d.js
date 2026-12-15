import {SinkWorld,ITEMS} from './scene3d.js';
import {FINGER_NAMES} from './robot-hand.js';
import {STEPS,STAGES,createEpisode,applyItemStage,finishStep,clampPercent,interpretCommand} from './simulation-core.js';

const $=id=>document.getElementById(id);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const number=n=>Number(n).toFixed(2);
let world=null,episode=null,started=Date.now(),events=[],selectedSide='left';
let busy=false,autoMode=false,recognition=null,lastHUD=0;
function notice(msg){$('notice').textContent=msg}
function record(type,detail={}){
  events.push({time:new Date().toISOString(),elapsedMs:Date.now()-started,type,...detail,
    hands:world?.rig.getState()||null});
}
function drawSteps(){
  $('step-counter').textContent=Math.min(episode.phase+1,6)+' / 6';
  $('step-list').innerHTML=STEPS.map((s,i)=>'<button class="step '+(i<episode.phase?'done':i===episode.phase?'active':'')+'" data-step="'+i+'" '+(busy?'disabled':'')+'><span class="step-no">'+(i<episode.phase?'✓':String(i+1).padStart(2,'0'))+'</span><span><strong>'+s.label+'</strong><small>'+s.hint+'</small></span></button>').join('');
  document.querySelectorAll('[data-step]').forEach(button=>button.addEventListener('click',()=>runStep(Number(button.dataset.step))));
  $('stage-label').textContent=episode.phase>=6?'HOÀN TẤT · RỬA CHÉN':'0'+(episode.phase+1)+' · '+STEPS[episode.phase].label;
  $('item-label').textContent=episode.selected?(world.entries.get(episode.selected)?.label||episode.selected):'Nhấp vào đồ vật để ưu tiên xử lý';
  const n=episode.items.filter(e=>e.stage==='racked').length;
  $('clean-count').textContent=n+' / '+episode.items.length;
  $('points').textContent=String(n*100);
  $('progress-fill').style.width=(100*n/episode.items.length)+'%';
  $('progress-label').textContent=Math.round(n*100/episode.items.length)+'% hoàn tất';
  $('auto-run').disabled=busy||episode.phase===6;
  $('restart').disabled=busy;
  document.querySelectorAll('.finger-row input,.axis-row input').forEach(input=>input.disabled=busy);
}
function setSelected(id){
  if(!episode||busy)return;
  const item=episode.items.find(x=>x.id===id);
  if(!item||item.stage==='racked')return;
  episode.selected=id;
  world.select(id);
  record('select',{id});
  drawSteps();
  notice('Đã chọn '+(world.entries.get(id)?.label||id)+'. Bước hiện tại: '+STEPS[episode.phase].label);
}
function targetsForItem(e,step){
  const [x,y,z]=e.xyz;
  // Both hands approach the workpiece from the near side (+Z).
  world.rig.setWristTarget('left',[x-.15,y+.24,z+.23]);
  world.rig.setWristTarget('right',[x+.16,y+.26,z+.22]);
  world.rig.setGrip('left',step>=2?18:42);
  world.rig.setGrip('right',step===3?21:36);
}
async function animateTask(entry,step,rackIndex){
  targetsForItem(entry,step);
  await wait(420);
  if(step===0){
    world.rig.setWristTarget('left',[-1.63,1.18,-.32]);
    await wait(280);
  }else if(step===1||step===4){
    world.setWater(true);
    world.rig.setWristTarget('right',[.16,1.07,-.42]);
    await wait(320);
  }else if(step===2){
    world.rig.setWristTarget('right',[-1.45,1.16,.53]);
    await wait(260);
  }else if(step===3){
    for(let i=0;i<3;i++){
      const sign=i%2===0?1:-1;
      world.rig.setWristTarget('right',[entry.xyz[0]+sign*.11,entry.xyz[1]+.28,entry.xyz[2]+.22]);
      await wait(190);
    }
  }else if(step===5){
    const target=[1.55+(rackIndex%3)*.32,1.26,-.53+Math.floor(rackIndex/3)*.46];
    world.rig.setWristTarget('right',target);
    world.rig.setGrip('left',100);
    await wait(410);
  }
  const stage=applyItemStage(episode,entry.id,step);
  world.setItemState(entry.id,stage,rackIndex);
  record('item_stage',{id:entry.id,step,stage});
  world.rig.setGrip('left',100);
  world.rig.setGrip('right',100);
  await wait(140);
}
async function runStep(index){
  if(!world||busy)return;
  if(episode.phase>=6){notice('Mẻ rửa đã hoàn thành. Tạo mẻ mới để tiếp tục.');return}
  if(index!==episode.phase){notice(index<episode.phase?'Công đoạn này đã hoàn thành.':'Cần thực hiện tuần tự để không bỏ sót công đoạn.');return}
  busy=true;drawSteps();record('step_begin',{index});
  notice('Đang thao tác: '+STEPS[index].label+'…');
  try{
    const remaining=[...episode.items].filter(it=>it.stage===(index===0?'dirty':STAGES[index-1]));
    remaining.sort((a,b)=>Number(b.id===episode.selected)-Number(a.id===episode.selected));
    let rackIndex=episode.items.filter(x=>x.stage==='racked').length;
    for(const item of remaining){
      await animateTask(world.entries.get(item.id),index,index===5?rackIndex++:0);
    }
    finishStep(episode);
    record('step_complete',{index});
    notice(episode.phase===6?'Hoàn tất! 6 vật dụng đã được đưa lên khay để ráo.':'Đã hoàn tất '+STEPS[index].label+'. Tiếp theo: '+STEPS[episode.phase].label);
    if(episode.phase===6){episode.selected=null;world.select(null)}
  }catch(e){
    console.error(e);record('step_error',{index,message:String(e)});
    notice('Lỗi mô phỏng: '+e.message);
  }finally{
    world.setWater(false);world.rig.home();busy=false;drawSteps();refreshAxisControls();
  }
}
async function runAll(){
  if(!world||busy||autoMode||episode.phase>=6)return;
  autoMode=true;
  try{while(episode.phase<6){const before=episode.phase;await runStep(before);if(episode.phase===before)break;}}
  finally{autoMode=false;drawSteps();}
}
function reset(){
  if(!world||busy){notice('Không thể đặt lại khi robot đang thao tác.');return}
  world.rig.home();world.resetItems();
  episode=createEpisode(ITEMS.map(e=>e.id));
  started=Date.now();events=[];
  record('episode_reset',{schema:'yourhand.sinklab.3d.v2'});
  drawSteps();refreshAxisControls();notice('Đã tạo mẻ mới. Chọn đồ vật hoặc phát lệnh “bắt đầu rửa chén”.');
}
const AXES=[
  {id:'x',label:'X',min:-1.8,max:1.8,step:.01},
  {id:'y',label:'Y',min:.4,max:2.1,step:.01},
  {id:'z',label:'Z',min:-.95,max:1.65,step:.01}
];
function buildAxisControls(){
  $('axis-controls').innerHTML=AXES.map(axis=>'<div class="axis-row"><label for="axis-'+axis.id+'">'+axis.label+'</label><input type="range" id="axis-'+axis.id+'" min="'+axis.min+'" max="'+axis.max+'" step="'+axis.step+'" aria-label="Wrist target '+axis.label+'"><output id="axis-val-'+axis.id+'">—</output></div>').join('');
  for(const axis of AXES){
    $('axis-'+axis.id).addEventListener('input',()=>{
      if(!world||busy)return;
      const wanted=AXES.map(a=>Number($('axis-'+a.id).value));
      const actual=world.rig.setWristTarget(selectedSide,wanted);
      AXES.forEach((a,i)=>{
        $('axis-'+a.id).value=String(actual.getComponent(i));
        $('axis-val-'+a.id).textContent=actual.getComponent(i).toFixed(2);
      });
    });
    $('axis-'+axis.id).addEventListener('change',()=>{
      if(!world||busy)return;
      record('wrist_xyz',{side:selectedSide,target:world.rig.targets[selectedSide].toArray().map(number)});
    });
  }
  $('home-wrist').onclick=()=>{
    if(!world||busy)return;
    world.rig.setWristTarget(selectedSide,selectedSide==='left'?[-.55,1.18,.9]:[.55,1.18,.9]);
    refreshAxisControls();record('wrist_home',{side:selectedSide});
  };
  refreshAxisControls();
}
function refreshAxisControls(){
  if(!world||!$('axis-x'))return;
  const v=world.rig.targets[selectedSide];
  AXES.forEach((a,i)=>{
    $('axis-'+a.id).value=String(v.getComponent(i));
    $('axis-val-'+a.id).textContent=v.getComponent(i).toFixed(2);
  });
}
function buildFingerControls(){
  const root=$('finger-controls');
  root.innerHTML=FINGER_NAMES.map((name,i)=>'<div class="finger-row"><label for="servo-'+i+'">'+name+'</label><input type="range" min="0" max="100" step="1" id="servo-'+i+'" aria-label="'+name+' open percentage" value="100"><output id="servo-val-'+i+'">100</output></div>').join('');
  for(let i=0;i<5;i++){
    $('servo-'+i).addEventListener('input',e=>{
      if(!world)return;
      const value=clampPercent(e.target.value);
      $('servo-val-'+i).textContent=String(value);
      world.rig.setFinger(selectedSide,i,value);
    });
    $('servo-'+i).addEventListener('change',e=>record('servo',{side:selectedSide,axis:i+1,openPercent:clampPercent(e.target.value)}));
  }
  refreshSliders();
}
function refreshSliders(){
  if(!world)return;
  const hand=world.rig.hands[selectedSide];
  for(let i=0;i<5;i++){
    const v=Math.round(hand.fingers[i].target);
    $('servo-'+i).value=v;
    $('servo-val-'+i).textContent=String(v);
  }
  refreshAxisControls();
  $('select-left').classList.toggle('active',selectedSide==='left');
  $('select-right').classList.toggle('active',selectedSide==='right');
}
function setHand(side,mode){
  if(!world)return;
  if(mode==='pinch')world.rig.setPinch(side);
  else world.rig.setGrip(side,mode==='open'?100:0);
  record('preset',{side,mode});
  refreshSliders();
  notice('Đã thực hiện thế tay '+side+' · '+mode);
}
function executeCommand(text){
  const action=interpretCommand(text);
  record('voice_or_text',{input:text,action});
  $('command').value='';
  if(action.type==='reset')reset();
  else if(action.type==='grip')setHand(action.side,action.open===0?'close':'open');
  else if(action.type==='auto')runAll();
  else if(action.type==='step')runStep(action.index);
  else if(action.type==='next')runStep(episode.phase);
  else notice('Chưa hiểu. Hãy nói “bắt đầu rửa chén”, “rửa sơ”, “xà phòng”, “chà cọ”, “xả sạch”, “để ráo”, “nắm tay trái” hoặc “mở tay phải”.');
}
function exportEpisode(){
  if(!episode)return;
  record('export');
  const content={schema:'yourhand.sinklab.3d.v2',version:'2.0.0',
    caveat:'Illustrative geometry/kinematics and deterministic workflow; no calibrated force, physics, CFD or hardware control.',
    startedAt:new Date(started).toISOString(),exportedAt:new Date().toISOString(),coordinateFrame:{x:'right',y:'up',z:'toward operator',units:'illustrative metres'},
    currentPhase:episode.phase,items:episode.items,robot:world.rig.getState(),events};
  const blob=new Blob([JSON.stringify(content,null,2)],{type:'application/json'});
  const a=document.createElement('a');const url=URL.createObjectURL(blob);
  a.href=url;a.download='yourhand-sinklab3d-episode.json';a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function registerSpeech(){
  $('mic-btn').addEventListener('click',()=>{
    const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SpeechRecognition){notice('Trình duyệt không hỗ trợ nhận dạng giọng nói. Hãy dùng Chrome/Edge và nhập lệnh để thay thế.');return}
    if(recognition){recognition.stop();return}
    const rec=new SpeechRecognition();recognition=rec;
    rec.lang='vi-VN';rec.continuous=false;rec.interimResults=false;rec.maxAlternatives=1;
    rec.onstart=()=>{$('mic-btn').classList.add('active');$('mic-state').textContent='Đang nghe tiếng Việt…'};
    rec.onresult=e=>{const phrase=e.results[0]?.[0]?.transcript;if(phrase)executeCommand(phrase)};
    rec.onerror=e=>notice('Micro: '+e.error+'. Có thể dùng ô nhập lệnh.');
    rec.onend=()=>{recognition=null;$('mic-btn').classList.remove('active');$('mic-state').textContent='Micro đang tắt'};
    try{rec.start()}catch(e){recognition=null;notice('Không thể bật micro: '+e.message)}
  });
}
function updateHUD(state){
  const now=performance.now();if(now-lastHUD<180)return;lastHUD=now;
  const left=state.left.position,right=state.right.position;
  $('wrist-coords').textContent='L ['+left.map(number).join(', ')+'] · R ['+right.map(number).join(', ')+']';
  const hand=state[selectedSide];
  $('pose-coord').textContent='['+hand.position.map(number).join(', ')+']';
  $('joint-angle').textContent=hand.fingerJointDegrees[1].join('° / ')+'°';
  const elapsed=Math.floor((Date.now()-started)/1000);
  $('elapsed').textContent=String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(elapsed%60).padStart(2,'0');
}
function setup(){
  try{world=new SinkWorld($('viewport'),{onSelect:setSelected,onFrame:updateHUD});}
  catch(e){console.error(e);$('loading').innerHTML='<strong>Không thể khởi tạo WebGL</strong><small>'+String(e.message).replace(/[<>&]/g,'')+'</small>';notice('Trình duyệt cần WebGL2 và quyền tải thư viện Three.js từ CDN.');return;}
  $('loading').classList.add('hide');
  world.showAxes(true);reset();buildAxisControls();buildFingerControls();registerSpeech();
  $('command-form').addEventListener('submit',e=>{e.preventDefault();if($('command').value.trim())executeCommand($('command').value.trim())});
  $('auto-run').addEventListener('click',runAll);
  $('restart').addEventListener('click',reset);
  $('export-json').addEventListener('click',exportEpisode);
  $('axes-toggle').addEventListener('change',e=>world.showAxes(e.target.checked));
  for(const [id,view] of [['view-isometric','isometric'],['view-top','top'],['view-front','front']]){
    $(id).addEventListener('click',()=>{
      world.cameraPreset(view);
      document.querySelectorAll('[id^="view-"]').forEach(n=>n.classList.remove('active'));
      $(id).classList.add('active');
      record('camera',{view});
    });
  }
  $('recenter').onclick=()=>world.cameraPreset('isometric');
  $('select-left').onclick=()=>{selectedSide='left';refreshSliders()};
  $('select-right').onclick=()=>{selectedSide='right';refreshSliders()};
  $('open-hand').onclick=()=>setHand(selectedSide,'open');
  $('close-hand').onclick=()=>setHand(selectedSide,'close');
  $('pinch-hand').onclick=()=>setHand(selectedSide,'pinch');
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&recognition){recognition.stop();}
  });
}
setup();
