// nGATE 3D · NETKON
import * as THREE from 'three';
import { HS, RAILS, DUCTS, RX0, NSLOT, SIDE, RAILZ, FIELD, DOOR, COLORS, SECTIONS, SEC_MAX, COARSE } from '../constants';
import { ctx, byId, newProject } from '../context';
import { on, DEFS, D, LIB, libLabel, termsOf, tLabel } from '../catalog';
import { MC, mat, box, cyl, textCanvas, textPlane, glowTex, glow } from './util';

/* ================= component visuals ================= */
export const pickables=new Set<any>();
export function regPick(m,data){ m.userData=data; pickables.add(m); }
export const pickMat=new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false});
export const screwMat=mat('#c9ccd1',{m:0.8,r:0.3}), darkMat=mat('#2a2d31'), blackMat=mat('#16181a');
export function addScrew(g,c,t,x,y,z,dirZ=1){
  const s=cyl(0.27,0.25,screwMat,12); s.rotation.x=Math.PI/2; s.position.set(x,y,z); g.add(s);
  const sl=box(0.42,0.07,0.05,darkMat); sl.position.set(x,y,z+0.13*dirZ); g.add(sl);
  const pk=new THREE.Mesh(new THREE.SphereGeometry(COARSE?0.75:0.48,8,6),pickMat); pk.position.set(x,y,z+0.15*dirZ); g.add(pk); regPick(pk,{c,t});
  c.tpos[t]=new THREE.Vector3(x,y,z+0.12*dirZ);
}
export function faceTexture(c){
  const d=DEFS[c.type]; const W=Math.round(d.w*HS*60), H=Math.round(d.h*60);
  const cv=document.createElement('canvas'); cv.width=W; cv.height=H; const x=cv.getContext('2d');
  x.fillStyle=d.body; x.fillRect(0,0,W,H);
  const dark=c.type==='vfd'||c.type==='termN'||c.type==='termPE';
  const ink=dark?'#f2f2f2':'#22262a';
  x.textAlign='center'; x.textBaseline='middle';
  // screw wells
  const row=(arr,y)=>arr.forEach((t,i)=>{ const px=(i+0.5)*W/arr.length; x.fillStyle=dark?'#0004':'#0002'; x.beginPath(); x.arc(px,y,20,0,7); x.fill(); x.fillStyle=ink; x.font=`600 ${arr.length>5?15:17}px Arial`; x.fillText(tLabel(t),px,y+(y<H/2?32:-32)); });
  row(d.top,45); row(d.bottom,H-45);
  x.fillStyle=ink;
  if(c.type.startsWith('term')){ x.save(); x.translate(W/2,H/2); x.rotate(-Math.PI/2); x.font='700 20px Arial'; x.fillText(c.tag,0,0); x.restore(); }
  else {
    x.font=`700 ${W<130?22:28}px Arial`; x.fillText(c.tag,W/2,H*0.3);
    const f=d.face?d.face(c):''; if(f){ x.font=`700 ${W<130?20:24}px Arial`; x.fillText(f,W/2,H*0.69); }
    x.globalAlpha=0.55; x.font='600 12px Arial'; x.fillText('NETKON',W/2,H*0.77); x.globalAlpha=1;
  }
  if(c.type==='contactor'){ x.strokeStyle='#555'; x.lineWidth=2; x.strokeRect(W*0.3,H*0.42,W*0.4,H*0.16); }
  if(c.type==='feed'){ const cols=['#8d9298','#8d9298','#8d9298','#2f6fd6','#3aa346']; cols.forEach((cc,i)=>{ x.fillStyle=cc; x.fillRect(i*W/5+3,70,W/5-6,H-140); }); }
  const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=4; return t;
}
export function screenTex(txt,w,h,bg,fg){ const cv=textCanvas(txt,w,h,bg,fg,`600 ${Math.floor(h*0.55)}px "IBM Plex Mono",monospace`); const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace; return t; }
export function setScreen(m,txt,bg,fg){ if(m.userData.txt===txt) return; m.userData.txt=txt; m.material.map?.dispose(); m.material.map=screenTex(txt,256,64,bg,fg); m.material.needsUpdate=true; }

export function buildRail(c){
  const d=DEFS[c.type]; const W=d.w*HS-0.1, H=d.h, Dp=d.d; const g=new THREE.Group();
  const sideM=mat(d.body,{r:0.55});
  const body=new THREE.Mesh(new THREE.BoxGeometry(W,H,Dp),[sideM,sideM,sideM,sideM,new THREE.MeshStandardMaterial({map:faceTexture(c),roughness:0.55}),sideM]);
  body.position.z=Dp/2; g.add(body); regPick(body,{c,body:true}); c.parts.body=body;
  const row=(arr,y)=>arr.forEach((t,i)=>addScrew(g,c,t,-W/2+(i+0.5)*W/arr.length,y,Dp+0.05));
  row(d.top,H/2-0.75); row(d.bottom,-(H/2-0.75));
  if(d.proto==='mcb'||d.proto==='rcd'){ const lv=box(Math.min(W*0.75,4),1.3,0.9,mat(d.proto==='rcd'?'#2d6fd0':'#2b2e31')); lv.position.set(0,0,Dp+0.45); g.add(lv); regPick(lv,{c,act:'toggle'}); c.parts.lever=lv; }
  if(d.proto==='rcd'){ const tb=cyl(0.35,0.4,mat('#e2b72d')); tb.rotation.x=Math.PI/2; tb.position.set(W/2-0.7,-1.7,Dp+0.2); g.add(tb); regPick(tb,{c,act:'test'}); }
  if(c.type==='mpcb'){ const k=cyl(1.2,0.9,mat('#2b2e31')); k.rotation.x=Math.PI/2; k.position.set(0,0.2,Dp+0.45); g.add(k); const p=box(0.35,1.9,0.3,mat('#e8eaec')); p.position.z=0.5; p.rotation.x=-Math.PI/2; k.add(p); regPick(k,{c,act:'toggle'}); c.parts.knob=k; }
  if(c.type==='contactor'){ const ind=box(1.6,0.9,0.3,mat('#30363b')); ind.position.set(0,0,Dp+0.05); g.add(ind); c.parts.ind=ind; }
  if(c.type==='thermal'){ const rb=cyl(0.45,0.5,mat('#2a6fd6')); rb.rotation.x=Math.PI/2; rb.position.set(-W/2+0.9,0.3,Dp+0.25); g.add(rb); regPick(rb,{c,act:'reset'}); c.parts.reset=rb;
    const dial=cyl(0.6,0.3,mat('#f0f0f0')); dial.rotation.x=Math.PI/2; dial.position.set(W/2-1,0.3,Dp+0.15); g.add(dial); }
  if(c.type==='timer'){ const k=cyl(0.6,0.5,mat('#3b4045')); k.rotation.x=Math.PI/2; k.position.set(0,-0.6,Dp+0.25); g.add(k); const l1=cyl(0.2,0.2,mat('#335533')); l1.rotation.x=Math.PI/2; l1.position.set(-0.6,1.0,Dp+0.08); g.add(l1); const l2=l1.clone(); l2.material=mat('#553333'); l2.position.x=0.6; g.add(l2); c.parts.led1=l1; c.parts.led2=l2; }
  if(c.type==='meter'||c.type==='vfd'){ const s=new THREE.Mesh(new THREE.PlaneGeometry(W*0.8,c.type==='vfd'?1.6:1.2),new THREE.MeshBasicMaterial({color:'#ffffff'})); s.position.set(0,c.type==='vfd'?2.2:0.4,Dp+0.06); g.add(s); c.parts.screen=s; s.userData={}; }
  if(c.type==='vfd'){ const kp=box(W*0.6,2.2,0.3,mat('#1d2125')); kp.position.set(0,-0.6,Dp+0.12); g.add(kp); }
  return g;
}
export function buildDoor(c){
  const d=DEFS[c.type]; const g=new THREE.Group();
  const collar=cyl(1.5,0.5,mat('#2a2d31',{m:0.4,r:0.4})); collar.rotation.x=Math.PI/2; collar.position.z=0.85; g.add(collar);
  if(c.type==='plamp'){ const col={g:'#2ccf63',r:'#ff3b2b',y:'#ffc42b',w:'#f6f2e6'}[c.props.color];
    const lens=new THREE.Mesh(new THREE.SphereGeometry(1.15,20,12,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:col,roughness:0.25,transparent:true,opacity:0.9,emissive:col,emissiveIntensity:0})); lens.rotation.x=Math.PI/2; lens.position.z=1.05; g.add(lens); c.parts.lens=lens; regPick(lens,{c,body:true});
    const gl=glow(col,9); gl.position.z=2.2; g.add(gl); c.parts.glow=gl; }
  else if(c.type==='estop'){ const cap=cyl(2.0,1.4,mat('#d0362b',{r:0.35}),28); cap.rotation.x=Math.PI/2; cap.position.z=1.9; g.add(cap); regPick(cap,{c,act:'latch'}); c.parts.cap=cap;
    const ring=cyl(2.4,0.2,mat('#f2c230')); ring.rotation.x=Math.PI/2; ring.position.z=0.7; g.add(ring); }
  else if(c.type==='selector'){ const k=cyl(1.1,0.8,mat('#2b2f33')); k.rotation.x=Math.PI/2; k.position.z=1.4; g.add(k); const h=box(0.5,2.2,0.7,mat('#e6e8ea')); h.position.z=0.5; h.rotation.x=-Math.PI/2; k.add(h); k.rotation.z=0; regPick(k,{c,act:'rotate'}); c.parts.knob=k; }
  else { const cap=cyl(1.1,0.9,mat(d.cap,{r:0.35}),24); cap.rotation.x=Math.PI/2; cap.position.z=1.4; g.add(cap); regPick(cap,{c,act:'push'}); c.parts.cap=cap; }
  const lbl=textPlane((c.props.label||'')+'  '+c.tag,7.5,1.6,'#f4f4f0','#1a1a1a'); lbl.position.set(0,-3,0.62); g.add(lbl);
  const bk=box(3,3,3.2,mat('#3a3f44')); bk.position.z=-2.2; g.add(bk); regPick(bk,{c,body:true});
  d.terms.forEach((t,i)=>{ addScrew(g,c,t,(i?0.75:-0.75),0,-3.85,-1); const lb=textPlane(t,1.4,0.8,'#00000000','#ffffff'); lb.rotation.y=Math.PI; lb.position.set((i?0.75:-0.75),1.0,-3.85); g.add(lb); });
  regPick(collar,{c,body:true});
  return g;
}
export function fieldTermStrip(g,c,terms,y,z){
  const W=terms.length*1.6+0.6; const s=box(W,2.4,1.2,mat('#e5e6e2')); s.position.set(0,y,z); g.add(s); regPick(s,{c,body:true});
  terms.forEach((t,i)=>{ const x=-W/2+0.9+i*1.6; addScrew(g,c,t,x,y+0.25,z+0.6); const l=textPlane(t,1.4,0.7,'#00000000','#222'); l.position.set(x,y-0.75,z+0.61); g.add(l); });
}
export function buildField(c){
  const g=new THREE.Group(); const d=DEFS[c.type];
  const tag=textPlane(c.tag+' · '+d.name.split(' (')[0],15,1.8,'#00000000','#2a1b0c'); tag.position.set(0,7.4,0.05); g.add(tag);
  if(c.type==='motor'){
    const bm=mat('#3d6fa5',{m:0.35,r:0.45});
    const body=cyl(4.2,10,bm,28); body.rotation.z=Math.PI/2; body.position.set(-1,-1,5.5); g.add(body); regPick(body,{c,body:true});
    for(let i=0;i<9;i++){ const f=new THREE.Mesh(new THREE.TorusGeometry(4.25,0.18,6,28),bm); f.rotation.y=Math.PI/2; f.position.set(-5.2+i*1.05,-1,5.5); g.add(f); }
    const fc=cyl(4.3,2.2,mat('#2f3a44'),28); fc.rotation.z=Math.PI/2; fc.position.set(-7.1,-1,5.5); g.add(fc);
    const ft=box(9,1,7,mat('#2f3a44')); ft.position.set(-1,-5.6,5.5); g.add(ft);
    const shaft=new THREE.Group(); shaft.position.set(4,-1,5.5); g.add(shaft); c.parts.shaft=shaft;
    const sh=cyl(0.5,3,mat('#c8ccd0',{m:0.8,r:0.3})); sh.rotation.z=Math.PI/2; sh.position.x=1.5; shaft.add(sh);
    const disc=cyl(2.4,0.6,mat('#e3e6e8',{m:0.3}),24); disc.rotation.z=Math.PI/2; disc.position.x=3; shaft.add(disc);
    const mark=box(0.7,2.2,0.3,mat('#ff4747')); mark.position.set(3.32,1.1,0); mark.rotation.y=Math.PI/2; shaft.add(mark);
    const tb=box(6.6,5.2,2.2,mat('#2f3a44')); tb.position.set(-1,3.6,8.2); g.add(tb); regPick(tb,{c,body:true});
    const tp=box(6.2,4.6,0.2,mat('#ece9e0')); tp.position.set(-1,3.6,9.35); g.add(tp);
    ['W2','U2','V2'].forEach((t,i)=>addScrew(g,c,t,-3+i*2,4.9,9.5));
    ['U1','V1','W1'].forEach((t,i)=>addScrew(g,c,t,-3+i*2,2.5,9.5));
    addScrew(g,c,'PE',2.8,3.7,9.5);
    ['W2','U2','V2','U1','V1','W1','PE'].forEach(t=>{ const l=textPlane(t,1.3,0.6,'#00000000','#111'); l.position.set(c.tpos[t].x,c.tpos[t].y-0.75,9.47); g.add(l); });
    const vib=g; c.parts.vib=vib;
  } else if(c.type==='lamp'){
    const base=box(5,3,2.4,mat('#eceae3')); base.position.set(0,-2,1.2); g.add(base); regPick(base,{c,body:true});
    const sock=cyl(0.9,2.2,mat('#d8d4c6')); sock.position.set(0,1,1.8); g.add(sock);
    const bulb=new THREE.Mesh(new THREE.SphereGeometry(2.1,20,16),new THREE.MeshStandardMaterial({color:'#f5f1e2',roughness:0.2,transparent:true,opacity:0.85,emissive:'#ffcf73',emissiveIntensity:0})); bulb.position.set(0,3.6,1.8); g.add(bulb); c.parts.bulb=bulb; regPick(bulb,{c,body:true});
    const gl=glow('#ffc766',18); gl.position.set(0,3.6,3); g.add(gl); c.parts.glow=gl;
    fieldTermStrip(g,c,['L','N'],-5,1);
  } else if(c.type==='socket'){
    const pl=box(7,7,1.6,mat('#f1f0ea')); pl.position.set(0,1.2,0.8); g.add(pl); regPick(pl,{c,body:true});
    const fc=cyl(2.6,0.4,mat('#e2e1da'),28); fc.rotation.x=Math.PI/2; fc.position.set(0,1.2,1.7); g.add(fc);
    [-1,1].forEach(s=>{ const h=cyl(0.35,0.2,blackMat); h.rotation.x=Math.PI/2; h.position.set(s*1,1.2,1.85); g.add(h); });
    const plug=new THREE.Group(); plug.position.set(0,1.2,2); g.add(plug); c.parts.plug=plug;
    const pb=cyl(2.1,2.4,mat('#2b2e31'),24); pb.rotation.x=Math.PI/2; pb.position.z=1.2; plug.add(pb);
    const pc=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0,-1,2.3),new THREE.Vector3(0,-3,3.5),new THREE.Vector3(3,-6,3)]),12,0.35,6),mat('#2b2e31')); plug.add(pc);
    const ap=box(4.5,3,2.2,mat('#d65a2b')); ap.position.set(4,-7,2); plug.add(ap); c.parts.appl=ap;
    const gl=glow('#ff7a3a',10); gl.position.set(4,-7,3.5); plug.add(gl); c.parts.glow=gl;
    fieldTermStrip(g,c,['L','N','PE'],-5,1);
  } else if(c.type==='switch1'||c.type==='vavien'||c.type==='bellBtn'){
    const pl=box(7,7,1.4,mat('#f1f0ea')); pl.position.set(0,1.2,0.7); g.add(pl); regPick(pl,{c,body:true});
    if(c.type==='bellBtn'){ const b=cyl(1.4,0.8,mat('#e4b337')); b.rotation.x=Math.PI/2; b.position.set(0,1.2,1.8); g.add(b); regPick(b,{c,act:'push'}); c.parts.cap=b; }
    else { const r=box(4.2,4.2,0.8,mat('#e7e6df')); r.position.set(0,1.2,1.8); g.add(r); regPick(r,{c,act:c.type==='vavien'?'rocker2':'rocker'}); c.parts.rocker=r; }
    fieldTermStrip(g,c,DEFS[c.type].terms,-5,1);
  } else if(c.type==='bell'){
    const dm=new THREE.Mesh(new THREE.SphereGeometry(2.8,20,12,0,Math.PI*2,0,Math.PI/2),mat('#c9a43a',{m:0.7,r:0.3})); dm.rotation.x=Math.PI/2; dm.position.set(0,1.5,0.6); g.add(dm); regPick(dm,{c,body:true}); c.parts.dome=dm;
    fieldTermStrip(g,c,['1','2'],-5,1);
  }
  return g;
}
