import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {BimanualRig} from './robot-hand.js';

const mat=(color,metalness=0,roughness=.65,extra={})=>new THREE.MeshStandardMaterial({color,metalness,roughness,...extra});
const teal=mat(0x43c6bd,.28,.40), gold=mat(0xd99d38,.7,.32);
const steel=mat(0x95a6ad,.86,.28),rimSteel=mat(0xc3d4d5,.88,.21);
const dark=mat(0x304c59,.44,.6),black=mat(0x16272e,.33,.68);
const ceramic=mat(0xf4f0e3,.04,.20),ceramicBlue=mat(0xccdfdc,.05,.22);
const dirt=mat(0x855238,.02,.88),foam=mat(0xdefdff,.04,.08,{transparent:true,opacity:.77});
function mesh(parent,geo,material,x=0,y=0,z=0){
  const o=new THREE.Mesh(geo,material);
  o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;
}
function block(parent,sx,sy,sz,x,y,z,material){return mesh(parent,new THREE.BoxGeometry(sx,sy,sz),material,x,y,z)}
function sphere(parent,r,x,y,z,material,segments=18){return mesh(parent,new THREE.SphereGeometry(r,segments,12),material,x,y,z)}
function cylinder(parent,top,bottom,height,x,y,z,material,radial=32){
  return mesh(parent,new THREE.CylinderGeometry(top,bottom,height,radial),material,x,y,z);
}
function pipe(parent,points,r,material){
  return mesh(parent,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),80,r,10,false),material);
}
function torus(parent,major,minor,x,y,z,material){
  const o=mesh(parent,new THREE.TorusGeometry(major,minor,10,48),material,x,y,z);
  o.rotation.x=Math.PI/2;return o;
}
const defs=[
  {id:'plate-a',label:'Dĩa ăn A',kind:'plate',xyz:[-.64,.66,-.43]},
  {id:'plate-b',label:'Dĩa ăn B',kind:'plate',xyz:[.12,.66,-.19]},
  {id:'bowl-a',label:'Chén A',kind:'bowl',xyz:[-.30,.66,.14]},
  {id:'bowl-b',label:'Chén B',kind:'bowl',xyz:[.58,.66,-.53]},
  {id:'spoon',label:'Muỗng',kind:'spoon',xyz:[.51,.66,.18]},
  {id:'chopsticks',label:'Đũa',kind:'chopsticks',xyz:[-.77,.66,.25]}
];
export const ITEMS=Object.freeze(defs.map(x=>({...x,xyz:[...x.xyz]})));
export class SinkWorld{
  constructor(container,{onSelect=()=>{},onFrame=()=>{}}={}){
    this.container=container;this.onSelect=onSelect;this.onFrame=onFrame;
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(0x203842);
    this.scene.fog=new THREE.Fog(0x203842,6,14);
    this.camera=new THREE.PerspectiveCamera(43,1,.08,80);
    this.camera.position.set(3.3,2.65,4.8);
    this.renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.8));
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure=1.5;
    this.renderer.shadowMap.enabled=true;
    this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute('aria-label','3D sink simulator');
    container.appendChild(this.renderer.domElement);
    this.controls=new OrbitControls(this.camera,this.renderer.domElement);
    this.controls.target.set(0,.93,.04);
    this.controls.enableDamping=true;this.controls.dampingFactor=.075;
    this.controls.minDistance=2.3;this.controls.maxDistance=8;
    this.controls.maxPolarAngle=Math.PI*.48;
    this.controls.update();
    this._lights();this._environment();
    this.rig=new BimanualRig(this.scene);
    this.entries=new Map();
    this._createDishes();
    this.axes=new THREE.AxesHelper(.62);
    this.axes.position.set(-1.72,1.15,1.03);this.scene.add(this.axes);
    this.grid=new THREE.GridHelper(5.5,22,0x35636c,0x35505a);
    this.grid.position.y=.018;this.scene.add(this.grid);
    this.selected=null;this.waterOn=false;this.raycaster=new THREE.Raycaster();this.pointer=new THREE.Vector2();
    this._onPointerDown=e=>this.pointerStart={x:e.clientX,y:e.clientY};
    this._onPointerUp=e=>this._pick(e);
    this.renderer.domElement.addEventListener('pointerdown',this._onPointerDown);
    this.renderer.domElement.addEventListener('pointerup',this._onPointerUp);
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(container);
    this.resize();this.clock=new THREE.Clock();this.active=true;this.ticks=0;this._loop();
  }
  _lights(){
    this.scene.add(new THREE.HemisphereLight(0xe4fbff,0x55717b,2.15));
    const key=new THREE.DirectionalLight(0xfff1d1,3.2);
    key.position.set(-2.8,6,3.3);key.castShadow=true;
    key.shadow.mapSize.set(2048,2048);
    key.shadow.camera.left=-5;key.shadow.camera.right=5;key.shadow.camera.top=5;key.shadow.camera.bottom=-5;
    key.shadow.bias=-.0002;this.scene.add(key);
    const fill=new THREE.PointLight(0x71d8de,28,8,2);
    fill.position.set(2.1,3.6,-1.6);this.scene.add(fill);
  }
  _environment(){
    block(this.scene,20,.08,20,0,-.12,0,mat(0x334e57,.12,.93));
    block(this.scene,10,4,.12,0,2.05,-1.55,mat(0x8ba6a3,.13,.81));
    // Tile lines behind the worktop.
    for(let y=.7;y<3.2;y+=.45)block(this.scene,10,.008,.015,0,y,-1.477,mat(0x587c7e,.08,.9));
    for(let x=-4.8;x<5;x+=.75)block(this.scene,.008,3,.014,x,1.85,-1.473,mat(0x587c7e,.08,.9));
    const counter=mat(0xbac8c5,.13,.45);
    // Four countertop strips leave a real rectangular opening for the sink.
    block(this.scene,1.10,.18,2.65,-1.8,.81,-.03,counter);
    block(this.scene,1.10,.18,2.65,1.8,.81,-.03,counter);
    block(this.scene,2.5,.18,.49,0,.81,-1.11,counter);
    block(this.scene,2.5,.18,.87,0,.81,.81,counter);
    block(this.scene,4.85,.065,2.73,0,.40,-.03,mat(0x38515a,.28,.53));
    // Sink basin; rim four sides, dark recessed floor and steel walls.
    block(this.scene,2.39,.055,.10,0,.91,-.86,rimSteel);
    block(this.scene,2.39,.055,.10,0,.91,.47,rimSteel);
    block(this.scene,.10,.055,1.35,-1.18,.91,-.19,rimSteel);
    block(this.scene,.10,.055,1.35,1.18,.91,-.19,rimSteel);
    block(this.scene,2.23,.055,1.22,0,.53,-.19,dark);
    block(this.scene,2.23,.32,.06,0,.72,-.79,steel);
    block(this.scene,2.23,.32,.06,0,.72,.42,steel);
    block(this.scene,.06,.32,1.18,-1.09,.72,-.19,steel);
    block(this.scene,.06,.32,1.18,1.09,.72,-.19,steel);
    torus(this.scene,.083,.022,.04,.569,-.13,mat(0x24333b,.62,.34));
    cylinder(this.scene,.051,.052,.01,.04,.568,-.13,black,24);
    // Tall mixer tap and spout.
    cylinder(this.scene,.078,.099,.11,.18,.99,-1.10,steel);
    pipe(this.scene,[[.18,1.0,-1.10],[.18,1.31,-1.10],[.18,1.65,-1.04],[.18,1.71,-.89],[.18,1.67,-.69],[.18,1.53,-.59]],.046,rimSteel);
    cylinder(this.scene,.053,.055,.06,.18,1.53,-.59,steel);
    cylinder(this.scene,.018,.018,.20,-.06,1.09,-1.10,gold);
    // Rack: open metal grate on the right of the sink.
    block(this.scene,1.10,.043,1.24,1.87,.925,-.17,mat(0x7ea5a6,.5,.36));
    for(let i=0;i<10;i++){
      const x=1.38+i*.11;
      block(this.scene,.014,.012,1.16,x,.969,-.17,rimSteel);
    }
    for(let i=0;i<11;i++){
      const z=-.74+i*.11;
      block(this.scene,1.04,.012,.014,1.87,.973,z,rimSteel);
    }
    // Trash container at the left.
    cylinder(this.scene,.22,.20,.46,-1.81,1.03,-.35,mat(0x47746e,.23,.53));
    cylinder(this.scene,.224,.224,.035,-1.81,1.279,-.35,black);
    cylinder(this.scene,.179,.179,.014,-1.81,1.299,-.35,mat(0x203e41,.08,.81));
    // Sponge and soap bottle.
    block(this.scene,.28,.06,.18,-1.54,.967,.56,mat(0xf6c956,.02,.89));
    cylinder(this.scene,.078,.091,.31,-1.96,1.11,.57,mat(0x5cd9b9,.2,.41),20);
    cylinder(this.scene,.032,.032,.11,-1.96,1.322,.57,rimSteel);
    block(this.scene,.17,.028,.03,-1.88,1.373,.57,rimSteel);
    // Simple water particles are a visual effect, not CFD.
    this.water=new THREE.Group();this.scene.add(this.water);
    const wm=new THREE.MeshBasicMaterial({color:0x9feafa,transparent:true,opacity:.65,depthWrite:false});
    this.drops=[];
    for(let i=0;i<48;i++){
      const drop=mesh(this.water,new THREE.SphereGeometry(.009+(i%3)*.003,6,5),wm);
      const off=((i*17)%29)/29;
      this.drops.push({mesh:drop,phase:off,x:(Math.sin(i*11.1)*.035),z:(Math.cos(i*13.7)*.03)});
    }
    this.water.visible=false;
  }
  _createDishes(){
    for(const d of defs){
      const group=new THREE.Group();
      group.position.set(...d.xyz);
      group.name=d.id;
      this.scene.add(group);
      if(d.kind==='plate'){
        cylinder(group,.157,.148,.032,0,.05,0,ceramic,48);
        torus(group,.147,.012,0,.071,0,ceramicBlue);
        cylinder(group,.092,.092,.006,0,.068,0,mat(0xe8eddf,.03,.21));
      }else if(d.kind==='bowl'){
        const profile=[[.01,0],[.062,.002],[.102,.025],[.131,.072],[.15,.125],[.143,.13],[.112,.075],[.071,.033],[.015,.026]].map(p=>new THREE.Vector2(...p));
        const cup=mesh(group,new THREE.LatheGeometry(profile,42),ceramicBlue,0,.015,0);
        cup.material.side=THREE.DoubleSide;
        torus(group,.146,.009,0,.14,0,ceramic);
      }else if(d.kind==='spoon'){
        const handle=cylinder(group,.013,.010,.31,.04,.062,.0,steel,14);
        handle.rotation.x=Math.PI/2;
        const scoop=sphere(group,.076,.04,.060,-.18,rimSteel);scoop.scale.set(.63,.22,1);
      }else{
        for(let i=0;i<2;i++){
          const stick=cylinder(group,.013,.009,.38,(i-.5)*.058,.062,0,mat(0xc99351,.24,.5),10);
          stick.rotation.x=Math.PI/2;
        }
      }
      const stain=new THREE.Group();group.add(stain);
      for(let i=0;i<5;i++){
        const s=sphere(stain,.025+((i*7)%4)*.007,Math.sin(i*1.71)*.075,d.kind==='bowl'?.065:.085,Math.cos(i*2.5)*.071,dirt,10);
        s.scale.y=.13;
      }
      const scraps=new THREE.Group();group.add(scraps);
      const foodColors=[0x8a5c2e,0x70a654,0xc58d43,0x985b38];
      for(let i=0;i<6;i++){
        const bite=sphere(scraps,.016+(i%3)*.01,Math.sin(i*2.2)*.087,d.kind==='bowl'?.072:.092,Math.cos(i*2.1)*.073,mat(foodColors[i%4],.03,.87),8);
        bite.scale.set(1,.46,.85);
      }
      const bubbles=new THREE.Group();group.add(bubbles);
      for(let i=0;i<12;i++){
        const b=sphere(bubbles,.021+(i%3)*.007,Math.sin(i*2.14)*.085,.11+(i%2)*.018,Math.cos(i*1.81)*.072,foam,10);
        b.scale.y=.68;
      }
      bubbles.visible=false;
      const halo=torus(group,d.kind==='plate'?.205:.188,.007,0,.01,0,new THREE.MeshBasicMaterial({color:0x3dedd5,transparent:true,opacity:.95}));
      halo.visible=false;
      group.traverse(o=>{o.userData.itemId=d.id});
      this.entries.set(d.id,{...d,group,stain,scraps,bubbles,halo,state:'dirty'});
    }
  }
  _pick(e){
    if(!this.pointerStart||Math.hypot(e.clientX-this.pointerStart.x,e.clientY-this.pointerStart.y)>6)return;
    const rect=this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX-rect.left)/rect.width)*2-1,-((e.clientY-rect.top)/rect.height)*2+1);
    this.raycaster.setFromCamera(this.pointer,this.camera);
    const hits=this.raycaster.intersectObjects([...this.entries.values()].map(d=>d.group),true);
    const id=hits.find(h=>h.object.userData.itemId)?.object.userData.itemId;
    if(id)this.onSelect(id);
  }
  select(id){
    this.selected=id;
    for(const [key,e] of this.entries)e.halo.visible=key===id&&e.state!=='racked';
  }
  setItemState(id,state,rackIndex=0){
    const e=this.entries.get(id);if(!e)return;
    e.state=state;
    if(state==='racked'){
      e.group.position.set(1.55+(rackIndex%3)*.32,1.035,-.53+Math.floor(rackIndex/3)*.46);
      e.group.rotation.set(0,0,0);e.group.scale.setScalar(.82);
    }else{
      e.group.position.set(...e.xyz);e.group.rotation.set(0,0,0);e.group.scale.setScalar(1);
    }
    e.scraps.visible=state==='dirty';
    e.bubbles.visible=state==='soapy'||state==='scrubbed';
    e.stain.visible=!['clean','racked'].includes(state);
    e.stain.scale.setScalar(state==='scrubbed'?.35:state==='rinsed'?.70:1);
    e.halo.visible=id===this.selected&&state!=='racked';
  }
  resetItems(){
    let i=0;for(const e of this.entries.values()){this.setItemState(e.id,'dirty',i);i++;}
    this.water.visible=false;this.waterOn=false;this.select(null);
  }
  setWater(on){this.water.visible=Boolean(on);this.waterOn=Boolean(on)}
  showAxes(on){this.axes.visible=on;this.grid.visible=on}
  cameraPreset(name){
    if(name==='top')this.camera.position.set(0,5.25,.016);
    else if(name==='front')this.camera.position.set(0,1.9,5.7);
    else this.camera.position.set(3.3,2.65,4.8);
    this.controls.target.set(0,.93,.04);this.controls.update();
  }
  resize(){
    const w=Math.max(this.container.clientWidth,1),h=Math.max(this.container.clientHeight,1);
    this.camera.aspect=w/h;this.camera.updateProjectionMatrix();this.renderer.setSize(w,h,false);
  }
  _loop(){
    if(!this.active)return;
    const dt=Math.min(this.clock.getDelta(),.05);
    this.rig.update(dt);this.controls.update();
    if(this.waterOn){
      this.ticks+=dt;
      for(const d of this.drops){
        const p=(this.ticks*2.7+d.phase)%1;
        d.mesh.position.set(.18+d.x*Math.sin(p*6),1.48-p*.78,-.59+d.z*Math.sin(p*9));
      }
    }
    this.renderer.render(this.scene,this.camera);
    this.onFrame(this.rig.getState());
    requestAnimationFrame(()=>this._loop());
  }
  dispose(){
    this.active=false;this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown',this._onPointerDown);
    this.renderer.domElement.removeEventListener('pointerup',this._onPointerUp);
    this.controls.dispose();this.renderer.dispose();
  }
}
