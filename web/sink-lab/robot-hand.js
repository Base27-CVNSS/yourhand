import * as THREE from 'three';

/**
 * Procedural anthropomorphic five-digit robot hands in metres.
 * Visual joints: 3 hinges per finger. Actuation: 5 independent percent channels per hand.
 * uHand percent convention: 100=open, 0=closed (NOT calibrated servo angles).
 * Geometry is original, schematic, and is not a replica/URDF of any manufacturer.
 */
export const FINGER_NAMES = ['Cái', 'Trỏ', 'Giữa', 'Áp út', 'Út'];
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const GOLD = new THREE.MeshStandardMaterial({color:0xdb9b25,metalness:.87,roughness:.29});
const GOLD_BRIGHT = new THREE.MeshStandardMaterial({color:0xf2bb4a,metalness:.78,roughness:.27});
const DARK = new THREE.MeshStandardMaterial({color:0x172329,metalness:.5,roughness:.57});
const PAD = new THREE.MeshStandardMaterial({color:0x101a1e,metalness:.13,roughness:.94});
const STEEL = new THREE.MeshStandardMaterial({color:0x798c95,metalness:.82,roughness:.25});
const ACCENT = new THREE.MeshStandardMaterial({color:0x41dcc4,emissive:0x0d746e,emissiveIntensity:.32,metalness:.25,roughness:.36});

function mesh(geometry, material, parent, x=0,y=0,z=0){
  const o=new THREE.Mesh(geometry,material);
  o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o;
}
function box(parent,w,h,d,material,x=0,y=0,z=0){
  return mesh(new THREE.BoxGeometry(w,h,d),material,parent,x,y,z);
}
function sphere(parent,r,material,x=0,y=0,z=0){
  return mesh(new THREE.SphereGeometry(r,14,10),material,parent,x,y,z);
}
function rounded(parent,w,h,d,r,material,x=0,y=0,z=0){
  // Rounded edges convey machined aluminium shells without external CAD data.
  const core=new THREE.Group();core.position.set(x,y,z);parent.add(core);
  box(core,w-2*r,h,d,material);
  box(core,w,h-2*r,d,material);
  box(core,w,h,d-2*r,material);
  for(const sx of [-1,1])for(const sy of [-1,1])for(const sz of [-1,1]){
    sphere(core,r,material,sx*(w/2-r),sy*(h/2-r),sz*(d/2-r));
  }
  return core;
}
function segment(parent,length,width,material){
  const g=new THREE.Group();parent.add(g);
  rounded(g,width,length,width*.84,Math.min(width*.2,.014),material,0,length/2,0);
  box(g,width*.65,length*.67,.010,PAD,0,length*.53,width*.46);
  sphere(g,width*.38,STEEL,0,0,0);
  return g;
}
class Finger{
  constructor(palm,index,side){
    this.index=index;
    const thumb=index===0;
    const s=side==='left'?1:-1;
    const xs=[-.137,-.083,-.026,.035,.092];
    const lengths=thumb?[.085,.071,.062]:index===4?[.091,.068,.052]:index===1?[.108,.083,.059]:[.118,.09,.066];
    const widths=thumb?.047:index===4?.030:.036;
    this.root=new THREE.Group();
    this.root.position.set(thumb?xs[0]*s:xs[index]*s,thumb?.074:.235,thumb?.005:-.003);
    palm.add(this.root);
    if(thumb){
      this.root.rotation.z=side==='left'?.82:-.82;
      this.root.rotation.y=side==='left'?.37:-.37;
    }else{
      this.root.rotation.z=(index-2.3)*.045;
    }
    this.joints=[];
    let parent=this.root;
    for(let k=0;k<3;k++){
      const hinge=new THREE.Group();
      parent.add(hinge);
      this.joints.push(hinge);
      const part=segment(hinge,lengths[k],widths*(k===2?.78:1),k%2===0?GOLD_BRIGHT:GOLD);
      if(k===2)rounded(part,widths*.78,.026,widths*.68,.008,PAD,0,lengths[k]-.008,widths*.36);
      const next=new THREE.Group();
      next.position.y=lengths[k];
      hinge.add(next);
      parent=next;
    }
    this.open=100;
    this.target=100;
  }
  setOpenPercent(v){this.target=clamp(Number(v)||0,0,100)}
  update(dt){
    const a=1-Math.exp(-Math.max(dt,0)*9);
    this.open+=(this.target-this.open)*a;
    const close=(100-this.open)/100;
    const bends=this.index===0?[.68,1.0,.70]:[1.02,1.20,.81];
    for(let i=0;i<3;i++)this.joints[i].rotation.x=-close*bends[i];
    if(this.index===0)this.root.rotation.y=(this.root.rotation.y<0?-1:1)*(.37+.34*close);
  }
  getAngles(){return this.joints.map(j=>Number((j.rotation.x*180/Math.PI).toFixed(1)))}
}
export class DexterousHand{
  constructor(side='left'){
    this.side=side;
    this.root=new THREE.Group();
    this.root.name=side+'-wrist';
    this.root.rotation.set(-1.15,0,side==='left'?-.16:.16);
    this.palm=new THREE.Group();
    this.root.add(this.palm);
    rounded(this.palm,.30,.28,.087,.035,GOLD,0,.115,0);
    rounded(this.palm,.242,.183,.015,.027,PAD,0,.14,.052);
    for(let i=0;i<4;i++)sphere(this.palm,.010,STEEL,-.104+i*.07,.042,.046);
    rounded(this.palm,.064,.025,.017,.008,ACCENT,0,.046,.054);
    this.fingers=Array.from({length:5},(_,i)=>new Finger(this.palm,i,side));
    const wrist=new THREE.Group();this.root.add(wrist);
    mesh(new THREE.CylinderGeometry(.074,.09,.10,16),DARK,wrist,0,-.072,0);
    mesh(new THREE.CylinderGeometry(.067,.073,.055,16),STEEL,wrist,0,-.129,0);
    rounded(wrist,.17,.075,.13,.022,GOLD,0,-.19,0);
    this.root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
  }
  setFingerOpenPercent(axis,value){if(Number.isInteger(axis)&&axis>=0&&axis<5)this.fingers[axis].setOpenPercent(value)}
  setGrip(open){for(const f of this.fingers)f.setOpenPercent(open)}
  setPinch(){this.fingers.forEach((f,i)=>f.setOpenPercent(i<2?13:100))}
  update(dt){for(const f of this.fingers)f.update(dt)}
  getState(){return {side:this.side,position:this.root.position.toArray().map(n=>Number(n.toFixed(3))),fingerOpenPercent:this.fingers.map(f=>Number(f.open.toFixed(1))),fingerJointDegrees:this.fingers.map(f=>f.getAngles())}}
}
function link(parent,r1,r2,material){
  const obj=mesh(new THREE.CylinderGeometry(r1,r2,1,18),material,parent);
  return obj;
}
function setLink(link,a,b,radius){
  const v=new THREE.Vector3().subVectors(b,a),len=v.length();
  link.position.copy(a).addScaledVector(v,.5);
  link.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize());
  link.scale.set(1,len,1);
}
export class BimanualRig{
  constructor(scene){
    this.hands={left:new DexterousHand('left'),right:new DexterousHand('right')};
    this.armGroups={};
    this.targets={left:new THREE.Vector3(-.55,1.18,.9),right:new THREE.Vector3(.55,1.18,.9)};
    this.shoulders={left:new THREE.Vector3(-1.18,1.47,1.57),right:new THREE.Vector3(1.18,1.47,1.57)};
    this.lengths=[1.51,1.60];
    for(const side of ['left','right']){
      scene.add(this.hands[side].root);
      this.hands[side].root.position.copy(this.targets[side]);
      const group=new THREE.Group();scene.add(group);
      const upper=link(group,.069,.079,DARK);
      const fore=link(group,.065,.063,GOLD);
      const elbow=sphere(group,.083,STEEL);
      const shoulder=sphere(group,.085,GOLD,...this.shoulders[side].toArray());
      this.armGroups[side]={upper,fore,elbow,shoulder};
    }
    this.update(.016);
  }
  setWristTarget(side,xyz){
    const shoulder=this.shoulders[side];
    const desired=new THREE.Vector3(...xyz);
    // Keep a reachable 2-link triangle; clamp before commanding the hand.
    const delta=desired.clone().sub(shoulder);
    const d=delta.length(),maximum=this.lengths[0]+this.lengths[1]-.025;
    if(d>maximum)desired.copy(shoulder).addScaledVector(delta,maximum/d);
    if(d<.09)desired.z+=.09;
    this.targets[side].copy(desired);
    return desired.clone();
  }
  setGrip(side,open){this.hands[side].setGrip(open)}
  setPinch(side){this.hands[side].setPinch()}
  setFinger(side,index,open){this.hands[side].setFingerOpenPercent(index,open)}
  home(){
    this.setWristTarget('left',[-.55,1.18,.9]);
    this.setWristTarget('right',[.55,1.18,.9]);
    this.setGrip('left',100);this.setGrip('right',100);
  }
  update(dt){
    const lerp=1-Math.exp(-Math.min(dt,.1)*5);
    for(const side of ['left','right']){
      const hand=this.hands[side];
      hand.root.position.lerp(this.targets[side],lerp);
      hand.update(dt);
      const shoulder=this.shoulders[side],wrist=hand.root.position;
      const dir=wrist.clone().sub(shoulder),d=Math.max(.01,dir.length());
      const unit=dir.clone().normalize();
      const [l1,l2]=this.lengths;
      const a=clamp((l1*l1-l2*l2+d*d)/(2*d),-.78,.78);
      const h=Math.sqrt(Math.max(0,l1*l1-a*a));
      const toward=new THREE.Vector3(side==='left'?-1:1,-.55,.17);
      const perp=toward.addScaledVector(unit,-toward.dot(unit)).normalize();
      const elbow=shoulder.clone().addScaledVector(unit,a).addScaledVector(perp,h);
      const arms=this.armGroups[side];
      setLink(arms.upper,shoulder,elbow);
      setLink(arms.fore,elbow,wrist);
      arms.elbow.position.copy(elbow);
    }
  }
  getState(){return {left:this.hands.left.getState(),right:this.hands.right.getState(),mode:'visual coupled-joint kinematics; 5 independent percent channels per hand'}}
}
