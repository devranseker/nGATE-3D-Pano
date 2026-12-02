// nGATE 3D · NETKON
import * as THREE from 'three';
import { HS, RAILS, DUCTS, RX0, NSLOT, SIDE, RAILZ, FIELD, DOOR, COLORS, SECTIONS, SEC_MAX, COARSE } from '../constants';
import { MC, mat, box, cyl, textCanvas, textPlane, glowTex, glow } from './util';

export function buildCabinet(scene:any){
// room
const floor=box(400,1,300,mat('#2a3138',{r:0.9})); floor.position.set(20,-47.5,20); scene.add(floor);
const wall=box(400,200,1,mat('#222b34',{r:0.95})); wall.position.set(20,50,-3); scene.add(wall);
// cabinet
const cab=new THREE.Group(); scene.add(cab);
const grey=mat('#d6d8d3',{r:0.55});
[[-30.5,0,1,82],[30.5,0,1,82]].forEach(([x,y,w,h])=>{ const m=box(w,h,21,grey); m.position.set(x,y,9.5); cab.add(m); });
[[41],[-41]].forEach(([y])=>{ const m=box(62,1,21,grey); m.position.set(0,y,9.5); cab.add(m); });
const back=box(60,82,1,grey); back.position.set(0,0,-1); cab.add(back);
const plate=box(58,78,0.4,mat('#b9bcb4',{m:0.4,r:0.45})); plate.position.set(0,0,0.2); cab.add(plate);
const plinth=box(62,5,20,mat('#30363c')); plinth.position.set(0,-44,9.5); cab.add(plinth);
// rails
const railTex=(()=>{ const cv=document.createElement('canvas'); cv.width=256; cv.height=16; const x=cv.getContext('2d'); x.fillStyle='#cfd3d6'; x.fillRect(0,0,256,16); x.fillStyle='#7d858c'; for(let i=0;i<256;i+=32) x.fillRect(i+6,6,18,4); const t=new THREE.CanvasTexture(cv); t.wrapS=THREE.RepeatWrapping; t.repeat.set(6,1); t.colorSpace=THREE.SRGBColorSpace; return t; })();
RAILS.forEach(y=>{ const r=box(49,3.5,0.8,new THREE.MeshStandardMaterial({map:railTex,metalness:0.6,roughness:0.35})); r.position.set(0,y,0.8); cab.add(r); });
// ducts
const ductMat=mat('#9ea6ad',{r:0.7}), ductCoverMat=mat('#aab1b7',{r:0.6});
const ductCovers=[];
function duct(x,y,w,h,vert){ const g=new THREE.Group(); const bk=box(w,h,0.3,ductMat); bk.position.z=0.55; g.add(bk);
  const fins=vert?[[-w/2,0,0.25,h],[w/2,0,0.25,h]]:[[0,-h/2,w,0.25],[0,h/2,w,0.25]];
  fins.forEach(([fx,fy,fw,fh])=>{ const f=box(fw,fh,5.6,ductMat); f.position.set(fx,fy,3.4); g.add(f); });
  const cv=box(w+0.3,h+0.3,0.3,ductCoverMat); cv.position.z=6.3; cv.visible=false; g.add(cv); ductCovers.push(cv);
  g.position.set(x,y,0); cab.add(g); }
DUCTS.forEach(y=>duct(0,y,50,4,false)); duct(-SIDE,0,4,62,true); duct(SIDE,0,4,62,true);
// incoming supply cable (decorative)
{ const c=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(-21,40,4),new THREE.Vector3(-21,50,4),new THREE.Vector3(-21,70,-1)]),20,0.8,10),mat('#1d1f22',{r:0.4})); cab.add(c); }
// door
const doorPivot=new THREE.Group(); doorPivot.position.set(-31,0,20.6); scene.add(doorPivot);
const doorMat=new THREE.MeshStandardMaterial({color:'#d9dbd6',roughness:0.5,transparent:true,opacity:1});
const doorPanel=box(62,82,1.2,doorMat); doorPanel.position.set(31,0,0); doorPivot.add(doorPanel); doorPanel.userData={door:true};
{ const h=box(1.6,9,1.6,mat('#2c2f33')); h.position.set(58,0,1.4); doorPivot.add(h); const plate2=box(18,5,0.2,mat('#ffffff')); plate2.position.set(31,-34,0.7); doorPivot.add(plate2); const np=textPlane('NETKON · nGATE 3D',17,2.6,'#ffffff','#ff4747'); np.position.set(31,-33.4,0.81); doorPivot.add(np); const np2=textPlane('netkon.com.tr',12,1.4,'#00000000','#33aaff'); np2.position.set(31,-35.6,0.81); doorPivot.add(np2); }
const doorDevs=new THREE.Group(); doorPivot.add(doorDevs);
// field board
const board=box(40,78,1,mat('#a7835a',{r:0.85})); board.position.set(53,-4,-1); scene.add(board);
{ const lbl=textPlane('SAHA / YÜKLER',14,2.4,'#00000000','#3b2a18'); lbl.position.set(53,37.5,-0.4); scene.add(lbl); }

  return {doorPivot,doorMat,doorPanel,doorDevs,ductCovers};
}
