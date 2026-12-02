// nGATE 3D · NETKON
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { HS, RAILS, DUCTS, RX0, NSLOT, SIDE, RAILZ, FIELD, DOOR, COLORS, SECTIONS, SEC_MAX, COARSE } from './constants';
import { ctx, byId, newProject } from './context';
import { POTS, pot, isPh, phName, sysScale, volt, dcVolt } from './potentials';
import { on, DEFS, D, LIB, libLabel, termsOf, tLabel } from './catalog';
import { buildNets, conflicts, hasPair, loadVolts } from './netlist';
import { MC, mat, box, cyl, textCanvas, textPlane, glowTex, glow } from './scene/util';
import { buildCabinet } from './scene/cabinet';
import { pickables, regPick, pickMat, screwMat, addScrew, faceTexture, screenTex, setScreen, buildRail, buildDoor, fieldTermStrip, buildField } from './scene/parts';
import { makeExamples } from './examples';

export function startApp(): () => void {

const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[m]));
/* ================= project state ================= */
let P:any=null;

/* ================= simulation ================= */
const RT:any={N:null,gen:0,busy:false,flash:[]};
let depth=0;
function closedProto(c){ const d=DEFS[c.type]; if(c.type==='vfd') return c.st.run&&!c.st.fault; return d.proto&&on(c); }
function tripDevice(c,msg){
  if(c.type==='vfd'){ c.st.fault='OC'; c.st.run=false; } else { c.props.on=false; }
  c.st.tripMsg=msg; log(msg,'err'); flashAt(c); sfx('bang');
}
function handleShort(cf){
  const {a,b}=cf; const pe=a.ph==='PE'||b.ph==='PE';
  const ty= (a.sys!==b.sys)?'X':(isPh(a)&&isPh(b))?'LL':pe?'LPE':'LN';
  const desc={LL:'faz-faz kısa devre',LN:'faz-nötr kısa devre',LPE:'faz-toprak kısa devresi',X:'iki farklı kaynak birleşti'}[ty];
  const names=`${phName(a)}-${phName(b)}`;
  let cands=P.comps.filter(closedProto);
  cands.sort((x,y)=>rank(x)-rank(y));
  function rank(c){ if(c.type==='vfd') return ty==='X'?-1:999; const d=DEFS[c.type]; if(d.proto==='rcd') return pe?0:9999; return 10+(c.props.In||c.props.Ir||50); }
  if(ty!=='LPE') cands=cands.filter(c=>DEFS[c.type].proto!=='rcd');
  for(const c of cands){ const M=buildNets({open:c.id}); if(!hasPair(M,a,b)){
      const why= DEFS[c.type]?.proto==='rcd' ? `kaçak akım (${names} teması)` : c.type==='vfd' ? `sürücü çıkışında hata: ${desc} (${names})` : `${desc} (${names})`;
      tripDevice(c,`${c.tag} attı: ${why}`); return; } }
  P.power=false; updatePowerUI();
  log(`Ana besleme sigortası attı: korumasız ${desc} (${names}). Bu hattın önüne otomat koy.`,'err'); const f=P.comps.find(c=>c.type==='feed'); if(f) flashAt(f); sfx('bang');
}
function updateActuators(N){
  let ch=false; const now=performance.now();
  for(const c of P.comps){
    if(c.type==='contactor'){
      const V=volt(N.potOf(c.id,'A1'),N.potOf(c.id,'A2'));
      if(!c.props.fault&&V>c.props.coil*1.3){ c.props.fault='coil'; c.props.faultVisible=true; log(`${c.tag} bobini yandı: ${c.props.coil} V bobine ${Math.round(V)} V uygulandı`,'err'); flashAt(c); ch=true; }
      const e=!c.props.fault&&V>=0.8*c.props.coil;
      if(e!==!!c.st.pulled){ c.st.pulled=e; ch=true; log(`${c.tag} ${e?'çekti':'bıraktı'}`,'info'); sfx(e?'clack':'click'); }
    } else if(c.type==='timer'){
      const V=volt(N.potOf(c.id,'A1'),N.potOf(c.id,'A2')); const e=!c.props.fault&&V>=184;
      if(e){ if(c.st.t0==null){ c.st.t0=now; log(`${c.tag} saymaya başladı (${c.props.t} s)`,'info'); } } else c.st.t0=null;
      c.st.en=e; const done=e&&(now-c.st.t0)/1000>=c.props.t;
      if(done!==!!c.st.done){ c.st.done=done; ch=true; if(done) log(`${c.tag} süre doldu: 15-18 kapandı`,'info'); sfx('click'); }
    } else if(c.type==='vfd'){
      const pw=volt(N.potOf(c.id,'L1'),N.potOf(c.id,'L2'))>300&&volt(N.potOf(c.id,'L2'),N.potOf(c.id,'L3'))>300&&volt(N.potOf(c.id,'L1'),N.potOf(c.id,'L3'))>300;
      const key='D'+c.id+':+'; const f=N.potOf(c.id,'DI1')?.k===key, r=N.potOf(c.id,'DI2')?.k===key;
      if(!pw){ if(c.st.fault){ c.st.fault=null; } }
      const run=pw&&!c.st.fault&&(f!==r); const dir=f?1:-1;
      if(pw!==!!c.st.powered){ c.st.powered=pw; ch=true; if(!pw) c.st.f=0; }
      if(run!==!!c.st.run||(run&&dir!==c.st.dir)){ c.st.run=run; c.st.dir=dir; ch=true; if(run) log(`${c.tag} ${dir>0?'ileri':'geri'} yönde çalışıyor, hedef ${c.props.f} Hz`,'info'); else if(pw) log(`${c.tag} durdu`,'info'); }
      if(f&&r&&!c.st.bothWarned){ c.st.bothWarned=true; log(`${c.tag}: DI1 ve DI2 aynı anda aktif, sürücü çalışmaz`,'warn'); } if(!(f&&r)) c.st.bothWarned=false;
    }
  }
  return ch;
}
function simulate(){
  if(depth>4) return; depth++;
  try{
    let N, ok=false;
    for(let it=0;it<24;it++){
      N=buildNets();
      const cf=conflicts(N).filter(x=>!x.npe);
      if(cf.length){ handleShort(cf[0]); continue; }
      if(!updateActuators(N)){ ok=true; break; }
    }
    if(!ok) log('Devre kararsız: kontaktörler sürekli çekip bırakıyor (vınlama). Mühürleme ve kilitlemeyi kontrol et.','err');
    finalize(N);
  } finally { depth--; }
}
function finalize(N){
  RT.N=N; RT.gen++;
  // N-PE contact behind an RCD
  for(const cf of conflicts(N).filter(x=>x.npe)){
    for(const c of P.comps.filter(c=>DEFS[c.type].proto==='rcd'&&on(c))){ const M=buildNets({open:c.id}); if(!hasPair(M,cf.a,cf.b)){ tripDevice(c,`${c.tag} attı: kaçak akım (nötr ile toprak RCD'den sonra birleşmiş)`); return simulate(); } }
  }
  // motors
  for(const c of P.comps.filter(c=>c.type==='motor')){
    const pr=[['U1','U2'],['V1','V2'],['W1','W2']];
    const pts=pr.map(p=>[N.potOf(c.id,p[0]),N.potOf(c.id,p[1])]);
    const ws=pts.map((p,i)=>c.props.fault==='w'+i?0:volt(p[0],p[1]));
    const sys=pts.map(p=>p[0]).find(isPh)?.sys||'G';
    const vfd=sys[0]==='V'; const vfdC=vfd?byId(+sys.slice(1)):null; const f=vfd?(vfdC.st.f||0):50;
    const okW=ws.map(v=>vfd?v>4:v>=150); let n=okW.filter(Boolean).length;
    const lines=new Set(); ['U1','V1','W1','U2','V2','W2'].forEach(t=>{ if(N.sourced(c.id,t)){ const p=N.potOf(c.id,t); if(isPh(p)) lines.add(p.k); } });
    if(n===3&&lines.size===2) n=2;
    let state='stop',Iph=0,target=0,dir=1,mode='';
    if(n===3){
      const r=ws.reduce((a,b)=>a+b,0)/3/(400*sysScale(sys)||1);
      mode=r>0.75?'Δ':'Y';
      const p0=N.potOf(c.id,'U1'),p1=N.potOf(c.id,'V1'),p2=N.potOf(c.id,'W1');
      if(isPh(p0)&&isPh(p1)&&isPh(p2)) dir=((p1.ph-p0.ph+3)%3===1)?1:-1;
      state='run'; target=(vfd?1450*f/50:(mode==='Δ'?1450:1420))*dir;
      Iph=c.props.In*(mode==='Δ'?1:0.42)*(vfd?Math.max(0.3,f/50):1);
      if(vfd&&f<0.5){ state='stop'; Iph=0; target=0; }
    } else if(n>0){ state='phase'; Iph=c.props.In*1.7; target=c.st.state==='run'||(c.st.state==='phase'&&Math.abs(c.st.target||0)>0)?Math.sign(c.st.speed||1)*1300:0; }
    c.st.Iph=Iph; c.st.target=target; c.st.mode=mode; c.st.ws=ws;
    const desc=state==='run'?`${c.tag} çalışıyor: ${mode==='Δ'?'üçgen':'yıldız'}, ${dir>0?'sağa (ileri)':'sola (geri)'} dönüyor${vfd?`, ${f.toFixed(0)} Hz`:''}`:state==='phase'?`${c.tag} faz kopması: motor iki fazda kaldı, ${target?'zorlanarak dönüyor':'vınlıyor ve kalkamıyor'}, akım yükseldi`:`${c.tag} durdu`;
    const key=state+mode+dir; if(key!==c.st.key){ if(!(state==='stop'&&!c.st.key)) log(desc,state==='phase'?'err':state==='run'?'ok':'info'); c.st.key=key; }
    c.st.state=state;
  }
  for(const c of P.comps.filter(c=>c.type==='vfd')){ let I=0; for(const m of P.comps.filter(m=>m.type==='motor')){ const p=N.potOf(m.id,'U1'); if(p&&p.sys==='V'+c.id) I+=m.st.Iph*((c.st.f||0)/50)*0.8+0.2; } c.st.Iin=I; }
  const N2=buildNets(); RT.N=N2; N=N2; // rebuild so load currents are fresh
  const base=loadVolts(N); RT.base=base;
  // leak loads and loads touching PE
  for(const [uid,{V,l}] of base){
    const pe=N.pots.get(l.ra)?.ph==='PE'||N.pots.get(l.rb)?.ph==='PE';
    if(V>=100&&(l.kind==='leak'||pe)){
      const r=P.comps.find(c=>DEFS[c.type].proto==='rcd'&&on(c)&&(()=>{ const M=buildNets({open:c.id}); const v=volt(M.pots.get(M.root(l.c.id,l.a)),M.pots.get(M.root(l.c.id,l.b))); return v<V*0.5; })());
      if(r){ tripDevice(r,`${r.tag} attı: kaçak akım ${l.kind==='leak'?`(${l.c.tag} cihazı gövdeye kaçırıyor)`:`(${l.c.tag} toprağa bağlanmış)`}`); return simulate(); }
      else if(!l.c.st.leakWarned){ l.c.st.leakWarned=true; log(`${l.c.tag}: toprağa kaçak akım var ama önünde kaçak akım rölesi yok. Gerçekte çarpılma tehlikesi!`,'err'); }
    }
  }
  // lamps & misc
  for(const c of P.comps){ c.st.lit=0; }
  for(const [uid,{V,l}] of base){ if(l.kind==='lamp'||l.kind==='bell'||l.kind==='heater') l.c.st.lit=Math.max(l.c.st.lit||0,Math.min(1.4,V/230)); if(l.kind==='vfdin') l.c.st.inV=V; }
  // currents by attribution
  const grpI=new Map(); for(const [uid,{V,l}] of base) if(V>=20) grpI.set(l.grp,l.I);
  for(const c of P.comps){ if(!DEFS[c.type].meas){ continue; }
    if(!P.power){ c.st.I=0; continue; }
    const M=buildNets({open:c.id}); let I=0, Pw=0; const seen=new Set();
    for(const [uid,{V,l}] of base){ if(V<20||seen.has(l.grp)) continue; const v=volt(M.pots.get(M.root(l.c.id,l.a)),M.pots.get(M.root(l.c.id,l.b))); if(v<V*0.85){ seen.add(l.grp); I+=l.I; Pw+=l.P||l.I*230; } }
    c.st.I=I; c.st.P=Pw; }
  refreshAll();
}
let lastTick=performance.now(), lastVfdSim=0;
function tick(){
  const now=performance.now(), dt=Math.min(0.5,(now-lastTick)/1000); lastTick=now;
  let ch=false;
  for(const c of P.comps){
    const d=DEFS[c.type];
    if(c.type==='thermal'||c.type==='mpcb'||d.proto==='mcb'){
      const lim=c.type==='thermal'||c.type==='mpcb'?c.props.Ir:c.props.In; const I=c.st.I||0; const r=I/lim;
      const k=d.proto==='mcb'?15:6; const th=d.proto==='mcb'?1.13:1.05;
      c.st.h=Math.max(0,(c.st.h||0)+(r>th?dt*(r*r-1)/k:-dt*0.08));
      if(c.st.h>=1){ c.st.h=0;
        if(c.type==='thermal'){ if(!c.st.tripped){ c.st.tripped=true; log(`${c.tag} termik attı: ${I.toFixed(1)} A, ayar ${c.props.Ir} A. 95-96 açtı, 97-98 kapandı`,'err'); sfx('click'); ch=true; } }
        else if(on(c)){ tripDevice(c,`${c.tag} attı: aşırı akım ${I.toFixed(1)} A > ${lim} A`); ch=true; }
      }
    }
    if(c.type==='timer'&&c.st.t0!=null&&!c.st.done&&(now-c.st.t0)/1000>=c.props.t) ch=true;
    if(c.type==='vfd'){ const tgt=c.st.run?c.props.f:0; const step=50/Math.max(0.2,c.props.ramp)*dt; const f0=c.st.f||0; c.st.f=f0<tgt?Math.min(tgt,f0+step):Math.max(tgt,f0-step); if(Math.abs(c.st.f-f0)>1e-3){ c.st.fChanged=true; } }
    if(c.type==='meter'&&P.power){ c.st.kwh=(c.st.kwh||0)+(c.st.P||0)*dt/3.6e6*60; }
  }
  const vfdMoving=P.comps.some(c=>c.type==='vfd'&&c.st.fChanged);
  P.comps.forEach(c=>c.st.fChanged=false);
  if(ch) simulate(); else if(vfdMoving){ if(now-lastVfdSim>400){ lastVfdSim=now; simulate(); } else finalizeLight(); }
  updateLiveUI();
}
function finalizeLight(){ // VFD ramp: motors speed only
  if(!RT.N) return; for(const m of P.comps.filter(c=>c.type==='motor')){ const p=RT.N.potOf(m.id,'U1'); if(p&&p.sys[0]==='V'){ const v=byId(+p.sys.slice(1)); const f=v?.st.f||0; if(m.st.state==='run'||f>0.5){ m.st.target=1450*f/50*Math.sign(m.st.target||1); m.st.Iph=m.props.In*Math.max(0.3,f/50); } } }
  refreshAll(true);
}
const tickId=setInterval(tick,100);

/* ================= logging ================= */
const LOG=[];
function log(msg,lv='info'){ const t=new Date(); LOG.push({t:t.toLocaleTimeString('tr-TR'),msg,lv}); if(LOG.length>300) LOG.shift(); const s=$('#statmsg'); s.textContent=msg; s.className='lv-'+lv; }

/* ================= audio ================= */
let AC=null;
function sfx(k){ try{ AC=AC||new (window.AudioContext||(window as any).webkitAudioContext)(); const o=AC.createOscillator(), g=AC.createGain(); o.connect(g); g.connect(AC.destination); const t=AC.currentTime;
  if(k==='bang'){ const b=AC.createBuffer(1,AC.sampleRate*0.25,AC.sampleRate); const d=b.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*Math.pow(1-i/d.length,3); const s=AC.createBufferSource(); s.buffer=b; const g2=AC.createGain(); g2.gain.value=0.5; s.connect(g2); g2.connect(AC.destination); s.start(); return; }
  if(k==='beep'){ o.frequency.value=2800; g.gain.value=0.05; o.start(t); o.stop(t+0.12); return; }
  o.type='square'; o.frequency.value=k==='clack'?90:160; g.gain.setValueAtTime(0.06,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.06); o.start(t); o.stop(t+0.07);
 }catch(e){} }

/* ================= three.js scene ================= */
const view=$('#view');
const renderer=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:false});
renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.outputColorSpace=THREE.SRGBColorSpace; renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.05;
view.prepend(renderer.domElement);
const scene=new THREE.Scene(); scene.background=new THREE.Color('#18212b'); scene.fog=new THREE.Fog('#18212b',260,700);
const camera=new THREE.PerspectiveCamera(38,1,1,2000);
const controls=new OrbitControls(camera,renderer.domElement); controls.enableDamping=true; controls.dampingFactor=0.12; controls.minDistance=15; controls.maxDistance=420;
controls.maxPolarAngle=Math.PI*0.62;
scene.add(new THREE.HemisphereLight('#e6eef6','#3b3a36',1.0));
const sun=new THREE.DirectionalLight('#fff6e8',1.7); sun.position.set(50,80,120); scene.add(sun);
const fill=new THREE.DirectionalLight('#bcd2ff',0.5); fill.position.set(-90,20,60); scene.add(fill);
const {doorPivot,doorMat,doorPanel,doorDevs,ductCovers}=buildCabinet(scene);
function resize(){ const r=view.getBoundingClientRect(); renderer.setSize(r.width,r.height,false); camera.aspect=r.width/Math.max(1,r.height); camera.updateProjectionMatrix(); }
const ro=new ResizeObserver(resize); ro.observe(view);

function placeObj(c){
  const d=DEFS[c.type], o=c.obj;
  if(d.place==='rail'){ o.position.set(RX0+(c.loc.slot+d.w/2)*HS,RAILS[c.loc.rail],RAILZ); }
  else if(d.place==='door'){ const [x,y]=DOOR[c.loc.cell]; o.position.set(31+x,y,0); }
  else { const [x,y]=FIELD[c.loc.slot]; o.position.set(x,y,0); }
}
function buildObj(c){
  c.parts={}; c.tpos={}; c.st=c.st||{};
  const d=DEFS[c.type]; const g=d.place==='rail'?buildRail(c):d.place==='door'?buildDoor(c):buildField(c);
  c.obj=g; (d.place==='door'?doorDevs:scene).add(g); placeObj(c); g.updateMatrixWorld(true);
}
function disposeObj(c){ if(!c.obj) return; c.obj.traverse(o=>{ pickables.delete(o); if(o.geometry) o.geometry.dispose(); }); c.obj.parent?.remove(c.obj); c.obj=null; }

/* ================= wires ================= */
const wireGroup=new THREE.Group(); scene.add(wireGroup);
function termWorld(c,t){ c.obj.updateMatrixWorld(true); return c.obj.localToWorld(c.tpos[t].clone()); }
function hash(n){ const x=Math.sin(n*12.9898)*43758.5453; return x-Math.floor(x); }
function trunkOf(c,t,p){ const d=DEFS[c.type];
  if(d.place==='rail'){ const top=d.top.includes(t); return {k:'H',duct:top?c.loc.rail:c.loc.rail+1,x:p.x}; }
  if(d.place==='door') return {k:'V',s:-SIDE,y:Math.max(-33,Math.min(33,p.y))};
  return {k:'H',duct:4,x:24};
}
function leadIn(c,t,p,j){ const d=DEFS[c.type]; const V=(x,y,z)=>new THREE.Vector3(x,y,z);
  if(d.place==='rail'){ const top=d.top.includes(t); const s=top?1:-1; return [p, V(p.x,p.y+s*0.6,p.z+0.6), V(p.x,DUCTS[top?c.loc.rail:c.loc.rail+1]-s*1.2+j.y*0.3,3.2+j.z)]; }
  if(d.place==='door'){ const inward=new THREE.Vector3(0,0,-1).applyQuaternion(doorPivot.quaternion); const a=p.clone().addScaledVector(inward,1.5);
    const hinge=V(-29.5,p.y,17); return [p,a,hinge,V(-SIDE+j.x,Math.max(-33,Math.min(33,p.y)),3.2+j.z)]; }
  const [fx]=FIELD[c.loc.slot]; return [p,V(p.x,p.y,p.z+1.2),V(fx-7.6+j.x,p.y-1,1.5+j.z*0.3),V(fx-7.6+j.x,-44.2,2+j.z*0.3),V(26,-44.2,2.5),V(24+j.x,-38,3),V(24+j.x,DUCTS[4]+j.y*0.3,3.2+j.z)];
}
function trunkPath(A,B,j){
  const V=(x,y)=>new THREE.Vector3(x,y,3.2+j.z); const hy=d=>DUCTS[d]+j.y; const vx=s=>s+(s<0?j.x:-j.x);
  if(A.k==='H'&&B.k==='H'){ if(A.duct===B.duct) return [V(A.x,hy(A.duct)),V(B.x,hy(B.duct))]; const s=((A.x+B.x)/2<0)?-SIDE:SIDE; return [V(A.x,hy(A.duct)),V(vx(s),hy(A.duct)),V(vx(s),hy(B.duct)),V(B.x,hy(B.duct))]; }
  if(A.k==='H'&&B.k==='V') return [V(A.x,hy(A.duct)),V(vx(B.s),hy(A.duct)),V(vx(B.s),B.y)];
  if(A.k==='V'&&B.k==='H') return trunkPath(B,A,j).reverse();
  if(A.s===B.s) return [V(vx(A.s),A.y),V(vx(B.s),B.y)];
  return [V(vx(A.s),A.y),V(vx(A.s),hy(4)),V(vx(B.s),hy(4)),V(vx(B.s),B.y)];
}
function wirePoints(w){
  const ca=byId(w.a.c), cb=byId(w.b.c); const pa=termWorld(ca,w.a.t), pb=termWorld(cb,w.b.t);
  const da=DEFS[ca.type], db=DEFS[cb.type];
  const j={x:(hash(w.id)-0.5)*2.2,y:(hash(w.id*7)-0.5)*2.4,z:(hash(w.id*3)-0.5)*2.4};
  // bridges
  if(da.place==='rail'&&db.place==='rail'&&ca.loc.rail===cb.loc.rail&&Math.abs(pa.x-pb.x)<6.5&&da.top.includes(w.a.t)===db.top.includes(w.b.t)&&Math.abs(pa.y-pb.y)<3){
    const s=da.top.includes(w.a.t)?1:-1; const h=0.9+hash(w.id)*0.6; return [pa,new THREE.Vector3(pa.x,pa.y+s*h,pa.z+0.9),new THREE.Vector3(pb.x,pb.y+s*h,pb.z+0.9),pb]; }
  if(ca===cb&&da.place==='field'){ const m=pa.clone().add(pb).multiplyScalar(0.5); m.z+=1.2; return [pa,m,pb]; }
  if(ca===cb&&da.place==='rail'){ const s=da.top.includes(w.a.t)?1:-1; const m=pa.clone().add(pb).multiplyScalar(0.5); m.y+=s*2.2; m.z+=1.5; return [pa,m,pb]; }
  if(da.place==='door'&&db.place==='door'){ const inward=new THREE.Vector3(0,0,-1).applyQuaternion(doorPivot.quaternion); return [pa,pa.clone().addScaledVector(inward,1.6),pb.clone().addScaledVector(inward,1.6),pb]; }
  const la=leadIn(ca,w.a.t,pa,j), lb=leadIn(cb,w.b.t,pb,j);
  const A=trunkOf(ca,w.a.t,pa), B=trunkOf(cb,w.b.t,pb);
  const mid=trunkPath(A,B,j);
  const pts=[...la,...mid,...lb.reverse()];
  const out=[]; for(const p of pts){ if(!out.length||out[out.length-1].distanceTo(p)>0.3) out.push(p); }
  return out;
}
const syTex=(()=>{ const cv=document.createElement('canvas'); cv.width=64; cv.height=16; const x=cv.getContext('2d'); x.fillStyle='#3aa346'; x.fillRect(0,0,64,16); x.fillStyle='#e8cf2a'; for(let i=-16;i<64;i+=16){ x.beginPath(); x.moveTo(i,16); x.lineTo(i+8,16); x.lineTo(i+16,0); x.lineTo(i+8,0); x.fill(); } const t=new THREE.CanvasTexture(cv); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.colorSpace=THREE.SRGBColorSpace; return t; })();
function buildWire(w){
  if(w.mesh){ pickables.delete(w.mesh); w.mesh.geometry.dispose(); w.mesh.material.dispose(); wireGroup.remove(w.mesh); }
  const pts=wirePoints(w); const curve=new THREE.CatmullRomCurve3(pts,false,'centripetal');
  const len=curve.getLength(); w.len=len;
  const r={0.75:0.1,1:0.11,1.5:0.13,2.5:0.16,4:0.19,6:0.22}[w.cs]||0.13;
  const geo=new THREE.TubeGeometry(curve,Math.max(24,Math.round(len*1.6)),r,7,false);
  const col=COLORS[w.color];
  const m=new THREE.MeshStandardMaterial({color:col.s?'#ffffff':col.h,roughness:0.45,metalness:0.05,emissive:col.s?'#3aa346':col.h,emissiveIntensity:0});
  if(col.s){ m.map=syTex.clone(); m.map.needsUpdate=true; m.map.repeat.set(len/0.9,1); }
  const mesh=new THREE.Mesh(geo,m); wireGroup.add(mesh); w.mesh=mesh; regPick(mesh,{wire:w});
}
function rebuildWires(filter?){ for(const w of P.wires) if(!filter||filter(w)) buildWire(w); }

/* ================= scene sync ================= */
function rebuildAll(){
  for(const c of P.comps) disposeObj(c);
  [...doorDevs.children].forEach(o=>doorDevs.remove(o));
  for(const w of P.wires){ if(w.mesh){ pickables.delete(w.mesh); wireGroup.remove(w.mesh); w.mesh=null; } }
  for(const c of P.comps){ c.st={}; buildObj(c); }
  rebuildWires(); simulate(); renderInsp();
}

/* ================= visuals refresh ================= */
let showLive=false, ductCover=false;
function refreshAll(light?:boolean){
  for(const c of P.comps){ const p=c.parts||{}; const d=DEFS[c.type];
    if(p.lever){ const up=on(c); p.lever.position.y=up?0.9:-0.9; p.lever.material=mat(d.proto==='rcd'?'#2d6fd0':'#2b2e31'); }
    if(p.knob&&c.type==='mpcb') p.knob.rotation.y=on(c)?0:-Math.PI/2;
    if(p.knob&&c.type==='selector') p.knob.rotation.z=c.props.on?-Math.PI/4:Math.PI/4;
    if(p.ind){ p.ind.position.z=d.d+(c.st.pulled?-0.15:0.12); p.ind.material=mat(c.st.pulled?'#ff4747':'#30363b'); }
    if(p.reset){ p.reset.position.z=d.d+(c.st.tripped?0.7:0.25); p.reset.material=mat(c.st.tripped?'#ff5a3c':'#2a6fd6'); }
    if(p.led1){ p.led1.material=mat(c.st.en?'#3cff6a':'#335533',c.st.en?{e:'#22aa44'}:{}); p.led2.material=mat(c.st.done?'#ff4a3a':'#553333',c.st.done?{e:'#aa2222'}:{}); }
    if(p.lens){ const v=c.st.lit||0; p.lens.material.emissiveIntensity=v>0.6?1.6:0; p.glow.material.opacity=v>0.6?0.9:0; }
    if(p.bulb){ const v=c.st.lit||0; const b=v>0.3?Math.min(1.4,v):0; p.bulb.material.emissiveIntensity=b*2.2; p.glow.material.opacity=b*0.8; }
    if(p.plug){ p.plug.visible=c.props.plug!=='none'; const v=c.st.lit||0; p.glow.material.opacity=v>0.6?0.7:0; p.appl.material=mat(c.props.plug==='short'?'#55302a':'#d65a2b'); }
    if(p.rocker){ p.rocker.rotation.x=(c.type==='vavien'?c.props.pos===1:c.props.on)?-0.25:0.25; }
    if(p.cap&&(c.type==='btnStart'||c.type==='btnStop'||c.type==='bellBtn')) p.cap.position.z=(c.type==='bellBtn'?1.8:1.4)-(c.st.pressed?0.5:0);
    if(c.type==='estop') p.cap.position.z=c.props.latched?1.4:1.9;
    if(c.type==='meter'&&p.screen) setScreen(p.screen,`${(c.st.kwh||0).toFixed(4)} kWh`,'#b9c7a6','#1c2616');
    if(c.type==='vfd'&&p.screen){ const t=c.st.fault?'HATA OC':!c.st.powered?'':c.st.run||c.st.f>0.1?`${(c.st.f||0).toFixed(1)} Hz`:'HAZIR'; setScreen(p.screen,t||' ',c.st.powered?'#0f2a3a':'#111','#7fe3ff'); }
    if(p.body&&(c.type==='thermal')){ const h=Math.min(1,c.st.h||0); p.body.material[4].emissive=new THREE.Color('#ff3300'); p.body.material[4].emissiveIntensity=h*0.35; }
    if(p.body&&c.type==='contactor'&&c.props.fault==='coil'&&c.props.faultVisible){ p.body.material[0]=mat('#5a4a42'); }
  }
  if(!light){
    const N=RT.N;
    for(const w of P.wires){ if(!w.mesh) continue; let live=0;
      if(showLive&&N){ const pa=N.potOf(w.a.c,w.a.t); if(pa&&(isPh(pa)||pa.sys[0]==='D')) live=0.55; }
      w.mesh.material.emissiveIntensity=live+(w===SEL.wire?0.6:0); }
  }
  updatePowerUI(); renderInspLive();
}

/* ================= interaction ================= */
let tool='select', placing:any=null, wireStart:any=null, SEL:any={c:null,wire:null};
let wireColor='kahve', wireCs=1.5;
const ray=new THREE.Raycaster(); const mouse=new THREE.Vector2();
function setMouse(e){ const r=renderer.domElement.getBoundingClientRect(); mouse.set(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1); ray.setFromCamera(mouse,camera); }
let doorMode='open';
function pick(e:any,pref?:string):any{ setMouse(e); const arr=[...pickables].filter(o=>{ if(!o.visible) return false; let p=o; while(p){ if(!p.visible) return false; p=p.parent; } return true; });
  if(doorMode!=='glass'){ arr.push(doorPanel); }
  const hits=ray.intersectObjects(arr,false); if(!hits.length) return null;
  if(pref==='term'){ const first=hits[0].distance; const t=hits.find(h=>h.object.userData.t&&h.distance<first+3); if(t) return {...t.object.userData,point:t.point}; }
  if(pref==='wire'){ const t=hits.find(h=>h.object.userData.wire); if(t) return {...t.object.userData,point:t.point}; }
  const h=hits[0]; if(h.object===doorPanel) return {door:true,point:h.point}; return {...h.object.userData,point:h.point};
}
// markers
const hoverRing=new THREE.Mesh(new THREE.TorusGeometry(0.55,0.09,8,20),new THREE.MeshBasicMaterial({color:'#ff4747',depthTest:false})); hoverRing.renderOrder=10; hoverRing.visible=false; scene.add(hoverRing);
const startRing=new THREE.Mesh(new THREE.TorusGeometry(0.62,0.12,8,20),new THREE.MeshBasicMaterial({color:'#4cff9a',depthTest:false})); startRing.renderOrder=10; startRing.visible=false; scene.add(startRing);
function probeMesh(col){ const g=new THREE.Group(); const c=new THREE.Mesh(new THREE.ConeGeometry(0.35,2.2,12),new THREE.MeshStandardMaterial({color:col,depthTest:false})); c.rotation.x=-Math.PI/2; c.position.z=1.1; g.add(c); const h=cyl(0.45,3,new THREE.MeshStandardMaterial({color:col})); h.rotation.x=Math.PI/2; h.position.z=3.6; g.add(h); g.visible=false; g.renderOrder=11; scene.add(g); return g; }
const probeR=probeMesh('#e33'), probeB=probeMesh('#ddd');
const clampMesh=new THREE.Mesh(new THREE.TorusGeometry(0.9,0.25,8,20,Math.PI*1.7),new THREE.MeshStandardMaterial({color:'#e0b028'})); clampMesh.visible=false; scene.add(clampMesh);
// ghost
const ghost=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshBasicMaterial({color:'#4cff9a',transparent:true,opacity:0.35,depthWrite:false})); ghost.visible=false; scene.add(ghost);

function locFromRay(type,e,ignoreId){
  const d=DEFS[type]; setMouse(e);
  if(d.place==='rail'){ const pl=new THREE.Plane(new THREE.Vector3(0,0,1),-(RAILZ+4)); const p=new THREE.Vector3(); if(!ray.ray.intersectPlane(pl,p)) return null; if(p.x<-27||p.x>27) return null;
    let best=-1,bd=9; RAILS.forEach((y,i)=>{ const dd=Math.abs(p.y-y); if(dd<bd){bd=dd;best=i;} }); if(best<0) return null;
    let slot=Math.round((p.x-RX0)/HS-d.w/2); slot=Math.max(0,Math.min(NSLOT-d.w,slot)); return {kind:'rail',rail:best,slot}; }
  if(d.place==='door'){ const hits=ray.intersectObject(doorPanel,false); if(!hits.length) return null; const lp=doorPivot.worldToLocal(hits[0].point.clone()); let best=-1,bd=99; DOOR.forEach(([x,y],i)=>{ const dd=Math.hypot(lp.x-31-x,lp.y-y); if(dd<bd){bd=dd;best=i;} }); return bd<10?{kind:'door',cell:best}:null; }
  const pl=new THREE.Plane(new THREE.Vector3(0,0,1),0); const p=new THREE.Vector3(); if(!ray.ray.intersectPlane(pl,p)) return null; let best=-1,bd=12; FIELD.forEach(([x,y],i)=>{ const dd=Math.hypot(p.x-x,p.y-y); if(dd<bd){bd=dd;best=i;} }); return best<0?null:{kind:'field',slot:best};
}
function locFree(type,loc,ignoreId){
  const d=DEFS[type];
  for(const c of P.comps){ if(c.id===ignoreId) continue; const e=DEFS[c.type]; if(e.place!==d.place) continue;
    if(d.place==='rail'){ if(c.loc.rail!==loc.rail) continue; if(loc.slot<c.loc.slot+e.w&&c.loc.slot<loc.slot+d.w) return false; }
    else if(d.place==='door'){ if(c.loc.cell===loc.cell) return false; } else if(c.loc.slot===loc.slot) return false; }
  if(d.place==='rail'&&(loc.slot<0||loc.slot+d.w>NSLOT)) return false;
  return true;
}
function showGhost(type,loc,ok){
  const d=DEFS[type]; if(!loc){ ghost.visible=false; return; } ghost.visible=true; ghost.material.color.set(ok?'#4cff9a':'#ff5a3c');
  if(d.place==='rail'){ ghost.scale.set(d.w*HS-0.1,d.h,d.d); ghost.position.set(RX0+(loc.slot+d.w/2)*HS,RAILS[loc.rail],RAILZ+d.d/2); ghost.quaternion.identity(); }
  else if(d.place==='door'){ const [x,y]=DOOR[loc.cell]; const v=doorPivot.localToWorld(new THREE.Vector3(31+x,y,1.2)); ghost.position.copy(v); ghost.scale.set(4,4,2); ghost.quaternion.copy(doorPivot.quaternion); }
  else { const [x,y]=FIELD[loc.slot]; ghost.position.set(x,y,3); ghost.scale.set(15,15,6); ghost.quaternion.identity(); }
}

const elC=renderer.domElement; let down=null, pushing=null;
elC.addEventListener('pointerdown',e=>{
  down={x:e.clientX,y:e.clientY};
  if(tool==='select'&&!placing){ const h=pick(e); if(h&&h.act==='push'){ pushing=h.c; h.c.st.pressed=true; controls.enabled=false; sfx('click'); simulate(); } }
});
const onUp=(e:any)=>{
  if(pushing){ pushing.st.pressed=false; pushing=null; controls.enabled=true; simulate(); down=null; return; }
  if(!down) return; const moved=Math.hypot(e.clientX-down.x,e.clientY-down.y); down=null;
  if(moved<7&&e.target===elC) onClick(e);
};
elC.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'&&!placing) return;
  const tip=$('#tip');
  if(placing){ const loc=locFromRay(placing.type,e,placing.moveId); placing.loc=loc; showGhost(placing.type,loc,loc&&locFree(placing.type,loc,placing.moveId)); tip.hidden=true; return; }
  const h=pick(e,tool==='clamp'?'wire':'term');
  hoverRing.visible=false;
  if(h&&h.t){ const p=termWorld(h.c,h.t); hoverRing.position.copy(p); hoverRing.lookAt(camera.position); hoverRing.visible=tool!=='select'; tip.hidden=false; tip.textContent=`${h.c.tag} · ${tLabel(h.t)}${termHint(h.c,h.t)}`; }
  else if(h&&h.c){ tip.hidden=false; tip.textContent=`${h.c.tag} · ${DEFS[h.c.type].name}${h.act?' (tıkla)':''}`; }
  else if(h&&h.wire){ tip.hidden=false; tip.textContent=`Kablo ${COLORS[h.wire.color].n} ${h.wire.cs} mm² · ${endName(h.wire.a)} → ${endName(h.wire.b)}`; }
  else tip.hidden=true;
  const r=view.getBoundingClientRect(); tip.style.left=(e.clientX-r.left)+'px'; tip.style.top=(e.clientY-r.top)+'px';
});
elC.addEventListener('pointerleave',()=>{ $('#tip').hidden=true; hoverRing.visible=false; });
function termHint(c,t){ if(c.type==='contactor'){ if(t==='A1'||t==='A2') return ' (bobin)'; if('13 14'.includes(t)) return ' (NA yardımcı)'; if('21 22'.includes(t)) return ' (NK yardımcı)'; return ' (güç kontağı)'; }
  if(c.type==='thermal'){ if(t==='95'||t==='96') return ' (NK, termik atınca açar)'; if(t==='97'||t==='98') return ' (NA, arıza sinyali)'; }
  if(c.type==='timer'){ return {A1:' (bobin)',A2:' (bobin)','15':' (ortak)','16':' (NK)','18':' (NA, süre sonunda kapanır)'}[t]||''; }
  if(c.type==='vfd'){ return {'+24':' (24 V DC çıkış)',DI1:' (ileri giriş)',DI2:' (geri giriş)'}[t]||''; }
  return ''; }
const endName=e=>{ const c=byId(e.c); return c?`${c.tag}:${tLabel(e.t)}`:'?'; };

function onClick(e){
  if(placing){ const loc=placing.loc; if(loc&&locFree(placing.type,loc,placing.moveId)){ finishPlace(loc); } return; }
  if(tool==='select'){
    const h=pick(e);
    if(h&&h.act&&h.act!=='push'){ doAct(h.c,h.act); select(h.c); return; }
    if(h&&h.c){ select(h.c); return; }
    if(h&&h.wire){ selectWire(h.wire); return; }
    select(null); return;
  }
  if(tool==='wire'){
    if(P.readOnly) return toast('Bu proje salt okunur, kablo eklenemez.','warn');
    const h=pick(e,'term');
    if(!h||!h.t){ wireStart=null; startRing.visible=false; return; }
    if(!wireStart){ wireStart={c:h.c.id,t:h.t}; startRing.position.copy(termWorld(h.c,h.t)); startRing.lookAt(camera.position); startRing.visible=true; log(`Kablo başlangıcı: ${h.c.tag}:${tLabel(h.t)}. Şimdi ikinci vidayı seç.`,'info'); return; }
    if(wireStart.c===h.c.id&&wireStart.t===h.t){ wireStart=null; startRing.visible=false; return; }
    const cnt=k=>P.wires.filter(w=>(w.a.c===k.c&&w.a.t===k.t)||(w.b.c===k.c&&w.b.t===k.t)).length;
    const b={c:h.c.id,t:h.t};
    if(P.wires.some(w=>(w.a.c===wireStart.c&&w.a.t===wireStart.t&&w.b.c===b.c&&w.b.t===b.t)||(w.b.c===wireStart.c&&w.b.t===wireStart.t&&w.a.c===b.c&&w.a.t===b.t))){ toast('Bu iki vida zaten bağlı.','warn'); return; }
    if(cnt(wireStart)>=2||cnt(b)>=2) log('Uyarı: bir vidaya ikiden fazla kablo bağlanıyor. Gerçekte gevşek bağlantı riski.','warn');
    snap(); const w={id:P.nid++,a:wireStart,b,color:wireColor,cs:wireCs}; P.wires.push(w); buildWire(w);
    log(`Kablo çekildi: ${endName(w.a)} → ${endName(w.b)} (${COLORS[w.color].n}, ${w.cs} mm²)`,'ok');
    wireStart=null; startRing.visible=false; changed(); return;
  }
  if(tool==='meter'){ const h=pick(e,'term'); if(!h||!h.t) return; if(!MM.r||MM.b){ MM.r={c:h.c.id,t:h.t}; MM.b=null; } else MM.b={c:h.c.id,t:h.t}; updateMM(); return; }
  if(tool==='clamp'){ const h=pick(e,'wire'); if(!h||!h.wire) return; MM.wire=h.wire; MM.wpt=h.point; updateMM(); }
}
function doAct(c,a){
  if(a==='toggle'){ if(c.type==='mpcb'||DEFS[c.type].proto){ c.props.on=!on(c); c.st.tripMsg=null; log(`${c.tag} ${on(c)?'kapatıldı (devrede)':'açıldı (devre dışı)'}`,'info'); sfx('clack'); } }
  if(a==='test'){ if(on(c)&&P.power&&RT.N&&isPh(RT.N.potOf(c.id,'1'))){ tripDevice(c,`${c.tag} test butonuyla açtırıldı: kaçak akım rölesi çalışıyor`); } else log(`${c.tag} test: enerji yok ya da röle zaten açık`,'warn'); }
  if(a==='reset'){ if(c.st.tripped){ c.st.tripped=false; c.st.h=0; log(`${c.tag} termik resetlendi`,'info'); sfx('click'); } }
  if(a==='latch'){ c.props.latched=!c.props.latched; log(`${c.tag} acil stop ${c.props.latched?'basıldı (kilitli)':'çevrilerek bırakıldı'}`,c.props.latched?'warn':'info'); sfx('clack'); }
  if(a==='rotate'){ c.props.on=!c.props.on; sfx('click'); }
  if(a==='rocker'){ c.props.on=!c.props.on; sfx('click'); }
  if(a==='rocker2'){ c.props.pos=c.props.pos===1?2:1; sfx('click'); }
  simulate(); autosave();
}

/* ================= placement ================= */
function startPlace(type,props?,moveId?){
  if(P.readOnly) return toast('Bu proje salt okunur.','warn');
  placing={type,props:props||{},moveId,loc:null}; renderLib();
  if(DEFS[type].place==='door'&&doorMode==='open'&&!moveId){}
  log(`${DEFS[type].name}: yerleştirmek için ${DEFS[type].place==='rail'?'bir DIN rayına':DEFS[type].place==='door'?'kapağa':'sağdaki saha panosuna'} tıkla. Vazgeçmek için Esc.`,'info');
  if(COARSE) $('#lib').classList.remove('open');
}
function cancelPlace(){ placing=null; ghost.visible=false; renderLib(); }
function finishPlace(loc){
  snap();
  if(placing.moveId){ const c=byId(placing.moveId); c.loc=loc; placeObj(c); c.obj.updateMatrixWorld(true); rebuildWires(w=>w.a.c===c.id||w.b.c===c.id); log(`${c.tag} taşındı`,'ok'); }
  else { const c=addComp(placing.type,loc,placing.props); select(c); log(`${c.tag} (${DEFS[c.type].name}) yerleştirildi`,'ok'); }
  cancelPlace(); changed();
}
function nextTag(prefix){ if(prefix==='X0') return 'X0'; let n=1; while(P.comps.some(c=>c.tag===prefix+n)) n++; return prefix+n; }
function addComp(type,loc,props:any={},tag?){ const d=DEFS[type]; const c={id:P.nid++,type,tag:tag||nextTag(d.prefix),loc,props:{...structuredClone(d.props),...props},st:{}}; P.comps.push(c); buildObj(c); return c; }
function removeComp(c){ snap(); P.wires=P.wires.filter(w=>{ if(w.a.c===c.id||w.b.c===c.id){ if(w.mesh){ pickables.delete(w.mesh); wireGroup.remove(w.mesh);} return false;} return true; }); disposeObj(c); P.comps=P.comps.filter(x=>x!==c); if(SEL.c===c) select(null); log(`${c.tag} kaldırıldı`,'info'); changed(); }
function removeWire(w){ snap(); if(w.mesh){ pickables.delete(w.mesh); wireGroup.remove(w.mesh);} P.wires=P.wires.filter(x=>x!==w); if(SEL.wire===w) select(null); log('Kablo söküldü','info'); changed(); }

/* ================= undo / save ================= */
const UNDO=[];
function serialize(){ return {v:1,name:P.name,nid:P.nid,comps:P.comps.map(c=>({id:c.id,type:c.type,tag:c.tag,loc:c.loc,props:c.props})),wires:P.wires.map(w=>({id:w.id,a:w.a,b:w.b,color:w.color,cs:w.cs,...(w.broken?{broken:true}:{})}))}; }
function snap(){ UNDO.push(JSON.stringify(serialize())); if(UNDO.length>60) UNDO.shift(); }
function load(data,opts:any={}){
  for(const c of P?.comps||[]) disposeObj(c); for(const w of P?.wires||[]) if(w.mesh){ pickables.delete(w.mesh); wireGroup.remove(w.mesh); }
  P=ctx.P=newProject(data.name); P.nid=data.nid||1; P.readOnly=!!opts.readOnly;
  P.comps=data.comps.filter(c=>DEFS[c.type]).map(c=>({...c,props:{...structuredClone(DEFS[c.type].props),...c.props},st:{}}));
  P.wires=data.wires.filter(w=>P.comps.some(c=>c.id===w.a.c)&&P.comps.some(c=>c.id===w.b.c)).map(w=>({...w}));
  P.nid=Math.max(P.nid,...P.comps.map(c=>c.id+1),...P.wires.map(w=>w.id+1),1);
  $('#pname').value=P.name; $('#pname').disabled=P.readOnly;
  SEL={c:null,wire:null}; MM.r=MM.b=MM.wire=null;
  for(const c of P.comps) buildObj(c);
  rebuildWires(); simulate(); renderInsp(); updateMM();
}
function undo(){ const s=UNDO.pop(); if(!s) return toast('Geri alınacak adım yok.','info'); const pw=P.power; load(JSON.parse(s)); P.power=pw; simulate(); log('Geri alındı','info'); }
function changed(){ simulate(); renderInsp(); autosave(); }
function autosave(){ try{ if(!P.readOnly) localStorage.setItem('ngate3d_auto',JSON.stringify(serialize())); }catch(e){} }
function getStore(){ try{ return JSON.parse(localStorage.getItem('ngate3d_projects')||'{}'); }catch(e){ return {}; } }
function setStore(s){ try{ localStorage.setItem('ngate3d_projects',JSON.stringify(s)); return true; }catch(e){ return false; } }

/* ================= multimeter ================= */
const MM:any={mode:'V',r:null,b:null,wire:null};
function resistance(a,b){
  const N=buildNets(); const ra=N.root(a.c,a.t), rb=N.root(b.c,b.t); if(ra===rb) return 0.1;
  const adj=new Map(); for(const l of N.loads){ if(l.ra===l.rb) continue; [[l.ra,l.rb],[l.rb,l.ra]].forEach(([x,y])=>{ if(!adj.has(x)) adj.set(x,[]); adj.get(x).push([y,l.R]); }); }
  const dist=new Map([[ra,0]]); const q=[[0,ra]]; while(q.length){ q.sort((x,y)=>x[0]-y[0]); const [dd,u]=q.shift(); if(u===rb) return dd; if(dd>dist.get(u)) continue; for(const [v,w] of adj.get(u)||[]){ const nd=dd+w; if(nd<(dist.get(v)??Infinity)){ dist.set(v,nd); q.push([nd,v]); } } }
  return Infinity;
}
function wireCurrent(w){ const N=RT.N, base=RT.base; if(!N||!base||!P.power) return 0; const M=buildNets({skipWire:w.id}); let I=0; const seen=new Set();
  for(const [uid,{V,l}] of base){ if(V<20||seen.has(l.grp)) continue; const v=volt(M.pots.get(M.root(l.c.id,l.a)),M.pots.get(M.root(l.c.id,l.b))); if(v<V*0.85){ seen.add(l.grp); I+=l.I; } } return I; }
function fmtR(r){ if(!isFinite(r)) return 'OL'; if(r<1) return r.toFixed(1)+' <small>Ω</small>'; if(r<1000) return Math.round(r)+' <small>Ω</small>'; return (r/1000).toFixed(2)+' <small>kΩ</small>'; }
let lastBeep=0;
function updateMM(){
  const box=$('#mm'); box.hidden=!(tool==='meter'||tool==='clamp');
  document.querySelectorAll<HTMLElement>('#mmmodes button').forEach(b=>b.classList.toggle('on',b.dataset.m===(tool==='clamp'?'A':MM.mode)));
  probeR.visible=probeB.visible=clampMesh.visible=false;
  if(box.hidden) return;
  const lcd=$('#mmlcd'), help=$('#mmhelp');
  if(tool==='clamp'){ help.textContent='Pensi bir kabloya tak: kablonun üzerine tıkla. Enerji varken o kablodan geçen akımı gösterir.';
    $('#pr1').textContent='Kablo: '+(MM.wire&&P.wires.includes(MM.wire)?`${endName(MM.wire.a)}→${endName(MM.wire.b)}`:'–'); $('#pr2').textContent='';
    if(MM.wire&&P.wires.includes(MM.wire)){ clampMesh.visible=true; clampMesh.position.copy(MM.wpt); clampMesh.lookAt(camera.position); const I=wireCurrent(MM.wire); lcd.innerHTML=I.toFixed(2)+' <small>A~</small>'; } else lcd.innerHTML='--- <small>A</small>'; return; }
  help.textContent=MM.mode==='V'?'Kırmızı ve siyah probu iki vidaya değdir. Enerji varken AC gerilimi ölçer.':MM.mode==='R'?'Enerjiyi kesip iki nokta arasındaki direnci ölç: bobin, sargı, açık kontak (OL).':'Süreklilik: iki nokta arasında bağlantı varsa öter.';
  const N=RT.N; const pr=(m,k)=>{ if(!k){ m.visible=false; return; } const c=byId(k.c); if(!c){m.visible=false;return;} m.visible=true; const p=termWorld(c,k.t); m.position.copy(p); m.lookAt(p.clone().add(new THREE.Vector3(0,0,1).applyQuaternion(c.obj.getWorldQuaternion(new THREE.Quaternion())))); };
  pr(probeR,MM.r); pr(probeB,MM.b);
  $('#pr1').textContent='Kırmızı: '+(MM.r?endName(MM.r):'–'); $('#pr2').textContent='Siyah: '+(MM.b?endName(MM.b):'–');
  if(!MM.r||!MM.b||!byId(MM.r.c)||!byId(MM.b.c)){ lcd.innerHTML=MM.mode==='V'?'0.0 <small>V~</small>':'OL'; return; }
  if(MM.mode==='V'){ if(!N){lcd.textContent='0';return;} const pa=N.potOf(MM.r.c,MM.r.t), pb=N.potOf(MM.b.c,MM.b.t); const dc=(pa&&pa.sys[0]==='D')||(pb&&pb.sys[0]==='D'); const v=volt(pa,pb); if(dc){ lcd.innerHTML=(pa&&pa.sys[0]==='D'&&!(pb&&pb.k===pa.k)?'24.0':'0.0')+' <small>V⎓</small>'; return; } lcd.innerHTML=(Math.round(v*10)/10).toFixed(1)+' <small>V~</small>'; return; }
  const live=P.power&&N&&(N.sourced(MM.r.c,MM.r.t)||N.sourced(MM.b.c,MM.b.t));
  if(live){ lcd.innerHTML='<small>ENERJİ VAR!</small>'; return; }
  const r=resistance(MM.r,MM.b);
  if(MM.mode==='C'){ lcd.innerHTML=r<50?fmtR(r)+' ·))':'OL'; if(r<50&&performance.now()-lastBeep>600){ lastBeep=performance.now(); sfx('beep'); } }
  else lcd.innerHTML=fmtR(r);
}
document.querySelectorAll<HTMLElement>('#mmmodes button').forEach(b=>b.onclick=()=>{ if(b.dataset.m==='A'){ setTool('clamp'); return; } if(tool==='clamp') setTool('meter'); MM.mode=b.dataset.m; updateMM(); });

/* ================= UI: tools, library, inspector ================= */
function setTool(t){ tool=t; cancelPlace(); wireStart=null; startRing.visible=false; hoverRing.visible=false;
  document.querySelectorAll<HTMLElement>('.tb[data-tool]').forEach(b=>b.classList.toggle('on',b.dataset.tool===t));
  $('#wireopts').hidden=t!=='wire'; updateMM();
  if(t==='wire') log('Kablo modu: önce bir vidaya, sonra ikinci vidaya tıkla. Renk ve kesiti üstten seç.','info');
  if(t==='meter') log('Multimetre: kırmızı ve siyah probu sırayla iki vidaya değdir.','info');
}
document.querySelectorAll<HTMLElement>('.tb[data-tool]').forEach(b=>b.onclick=()=>setTool(b.dataset.tool));
function renderWireOpts(){ const el=$('#wireopts'); el.innerHTML='<span style="color:var(--mute)">Renk</span>'+Object.entries(COLORS as Record<string,any>).map(([k,v])=>`<button class="sw ${k===wireColor?'on':''}" data-c="${k}" title="${v.n}" style="background:${v.s?`repeating-linear-gradient(45deg,${v.h} 0 5px,${v.s} 5px 10px)`:v.h}"></button>`).join('')+'<span class="tsep"></span><span style="color:var(--mute)">Kesit</span><select id="wcs">'+SECTIONS.map(s=>`<option ${s===wireCs?'selected':''} value="${s}">${String(s).replace('.',',')} mm²</option>`).join('')+'</select>';
  el.querySelectorAll('.sw').forEach(b=>b.onclick=()=>{ wireColor=b.dataset.c; renderWireOpts(); }); $('#wcs').onchange=e=>wireCs=+e.target.value; }
renderWireOpts();
function renderLib(){ const q=($('#libsearch').value||'').toLocaleLowerCase('tr');
  $('#liblist').innerHTML=LIB.map(([cat,items],ci)=>{ const its=items.map((it,ii)=>{ const [n,s]=libLabel(it[0],it[1]||{}); if(q&&!(n+' '+s+' '+cat).toLocaleLowerCase('tr').includes(q)) return ''; const d=DEFS[it[0]];
    const col=d.place==='door'?(it[0]==='plamp'?{g:'#2ccf63',r:'#ff3b2b',y:'#ffc42b',w:'#f6f2e6'}[it[1].color]:d.cap):d.place==='field'?'#a7835a':d.body;
    const onP=placing&&!placing.moveId&&placing.type===it[0]&&JSON.stringify(placing.props)===JSON.stringify(it[1]||{});
    return `<button class="li ${onP?'on':''}" data-ci="${ci}" data-ii="${ii}"><i style="background:${col}"></i>${esc(n)}<small>${esc(s)}</small></button>`; }).join(''); return its?`<h3>${cat}</h3>${its}`:''; }).join('')||'<p class="empty">Eşleşen malzeme yok.</p>';
  $('#liblist').querySelectorAll('.li').forEach(b=>b.onclick=()=>{ const it=LIB[b.dataset.ci][1][b.dataset.ii]; setTool('select'); startPlace(it[0],it[1]||{}); });
}
$('#libsearch').oninput=renderLib;
function select(c){ SEL={c,wire:null}; renderInsp(); refreshAll(); if(c&&COARSE) $('#insp').classList.add('open'); }
function selectWire(w){ SEL={c:null,wire:w}; renderInsp(); refreshAll(); if(COARSE) $('#insp').classList.add('open'); }
const opt=(arr,v,f=x=>x)=>arr.map(x=>`<option value="${x}" ${x==v?'selected':''}>${f(x)}</option>`).join('');
function propRows(c){
  const p=c.props, r=[]; const ro=P.readOnly?'disabled':'';
  const sel=(k,lab,arr,f?)=>r.push(`<div class="row"><label for="p_${k}">${lab}</label><select id="p_${k}" data-k="${k}" ${ro}>${opt(arr,p[k],f)}</select></div>`);
  const num=(k,lab,step,min,max)=>r.push(`<div class="row"><label for="p_${k}">${lab}</label><input id="p_${k}" type="number" data-k="${k}" step="${step}" min="${min}" max="${max}" value="${p[k]}" ${ro}></div>`);
  const txt=(k,lab)=>r.push(`<div class="row"><label for="p_${k}">${lab}</label><input id="p_${k}" data-k="${k}" value="${esc(p[k]||'')}" ${ro}></div>`);
  switch(c.type){
    case 'mcb1':case 'mcb2':case 'mcb3': sel('In','Anma akımı (A)',[2,4,6,10,16,20,25,32,40,63]); sel('curve','Eğri',['B','C','D']); break;
    case 'rcd2':case 'rcd4': sel('In','Anma akımı (A)',[25,40,63]); sel('Idn','Kaçak akım (mA)',[30,300]); break;
    case 'mpcb': num('Ir','Termik ayarı (A)',0.1,0.1,32); break;
    case 'thermal': num('Ir','Akım ayarı (A)',0.1,0.1,32); break;
    case 'contactor': sel('coil','Bobin gerilimi',[230,400],x=>x+' V AC'); sel('size','Güç (AC-3)',[9,12,18,25,32],x=>x+' A'); break;
    case 'timer': num('t','Süre (s)',0.5,0.5,120); break;
    case 'vfd': num('f','Frekans ayarı (Hz)',1,0,60); num('ramp','Rampa süresi (s)',0.5,0.2,30); break;
    case 'plamp': sel('color','Renk',['g','r','y','w'],x=>({g:'Yeşil',r:'Kırmızı',y:'Sarı',w:'Beyaz'}[x])); txt('label','Etiket'); break;
    case 'btnStart':case 'btnStop':case 'estop':case 'selector': txt('label','Etiket'); break;
    case 'motor': num('kW','Güç (kW)',0.25,0.18,75); num('In','Anma akımı (A)',0.1,0.3,150); break;
    case 'lamp': sel('W','Güç',[15,40,60,100,200],x=>x+' W'); break;
    case 'socket': sel('plug','Prize takılı',['none','heater','leaky','short'],x=>({none:'Boş',heater:'Isıtıcı 2000 W',leaky:'Kaçaklı ısıtıcı (gövdeye kaçak)',short:'İçi kısa devre cihaz'}[x])); break;
  }
  return r.join('');
}
function renderInsp(){
  const el=$('#insp');
  if(SEL.wire&&P.wires.includes(SEL.wire)){ const w=SEL.wire; const ro=P.readOnly?'disabled':'';
    el.innerHTML=`<h2>Kablo</h2><div class="sub">${esc(endName(w.a))} → ${esc(endName(w.b))}</div>
    <div class="row"><label for="w_c">Renk</label><select id="w_c" ${ro}>${Object.entries(COLORS as Record<string,any>).map(([k,v])=>`<option value="${k}" ${k===w.color?'selected':''}>${v.n}</option>`).join('')}</select></div>
    <div class="row"><label for="w_s">Kesit</label><select id="w_s" ${ro}>${opt(SECTIONS,w.cs,x=>String(x).replace('.',',')+' mm²')}</select></div>
    <div class="live" id="ilive"></div>
    <div class="acts">${P.readOnly?'':'<button class="btn danger" id="wdel">Kabloyu sök</button>'}<button class="btn" id="winsp">Pensle ölç</button></div>`;
    $('#w_c').onchange=e=>{ snap(); w.color=e.target.value; buildWire(w); changed(); }; $('#w_s').onchange=e=>{ snap(); w.cs=+e.target.value; buildWire(w); changed(); };
    $('#wdel')&&($('#wdel').onclick=()=>removeWire(w)); $('#winsp').onclick=()=>{ setTool('clamp'); MM.wire=w; MM.wpt=w.mesh.geometry.parameters.path.getPoint(0.5); updateMM(); };
    renderInspLive(); return; }
  const c=SEL.c;
  if(!c||!P.comps.includes(c)){ el.innerHTML=`<div class="empty"><h4>Nasıl kullanılır?</h4><ol><li><b>Panoyu kur:</b> soldan malzeme seç, DIN rayına, kapağa ya da saha panosuna tıkla.</li><li><b>Kablola:</b> “Kablo çek” ile vidadan vidaya bağla. Renk ve kesiti üstten seç.</li><li><b>Enerji ver:</b> sağ alttaki anahtarı aç. Butonlara bas, otomatları kaldır, motoru izle.</li></ol>
    <p>Bir malzemeye tıklayınca özellikleri ve canlı değerleri burada görünür. Yanlış bağlantıda otomat atar ve alttaki satır nedenini yazar.</p>
    <p><b>Kısayollar:</b> V seç, W kablo, M multimetre, A pens, D kapak, E enerji, Del sil, Esc vazgeç, Ctrl+Z geri al.</p>
    ${P.readOnly?'<p class="pill warn">Salt okunur proje: inceleyip çalıştırabilirsin, değiştiremezsin.</p>':''}</div>`; return; }
  const d=DEFS[c.type];
  el.innerHTML=`<h2>${esc(c.tag)}</h2><div class="sub">${esc(d.name)} · ${esc(d.spec(c))}</div>
   <div class="row"><label for="p_tag">Etiket</label><input id="p_tag" value="${esc(c.tag)}" ${P.readOnly?'disabled':''}></div>${propRows(c)}
   <div class="live" id="ilive"></div><div class="acts" id="iacts"></div>`;
  $('#p_tag').onchange=e=>{ snap(); c.tag=e.target.value.trim().slice(0,8)||c.tag; disposeObj(c); buildObj(c); rebuildWires(w=>w.a.c===c.id||w.b.c===c.id); changed(); };
  el.querySelectorAll('[data-k]').forEach(inp=>inp.onchange=e=>{ snap(); const k=inp.dataset.k; let v=inp.value; if(inp.type==='number'||['In','Idn','coil','size','W'].includes(k)) v=+v; c.props[k]=v; const keep=c.st; disposeObj(c); buildObj(c); c.st=keep; rebuildWires(w=>w.a.c===c.id||w.b.c===c.id); changed(); });
  const acts=[];
  if(d.proto||c.type==='mpcb') acts.push(`<button class="btn" data-a="toggle">${on(c)?'Aç (kapat)':'Kaldır (devreye al)'}</button>`);
  if(d.proto==='rcd') acts.push('<button class="btn" data-a="test">Test butonu</button>');
  if(c.type==='thermal') acts.push('<button class="btn" data-a="reset">Reset</button>');
  if(c.type==='estop') acts.push(`<button class="btn" data-a="latch">${c.props.latched?'Çevirerek bırak':'Bas'}</button>`);
  if(c.type==='selector'||c.type==='switch1') acts.push('<button class="btn" data-a="rotate">Konum değiştir</button>');
  if(c.type==='vavien') acts.push('<button class="btn" data-a="rocker2">Konum değiştir</button>');
  if(c.type==='vfd'&&c.st.fault) acts.push('<button class="btn" data-a="vreset">Hatayı sıfırla</button>');
  if(c.props.fault&&c.props.faultVisible) acts.push('<button class="btn" data-a="fix">Arızalı parçayı değiştir</button>');
  if(!P.readOnly){ acts.push('<button class="btn" data-a="move">Taşı</button>'); acts.push('<button class="btn danger" data-a="del">Sil</button>'); }
  const ia=$('#iacts'); ia.innerHTML=acts.join('');
  ia.querySelectorAll('[data-a]').forEach(b=>b.onclick=()=>{ const a=b.dataset.a;
    if(a==='del') return removeComp(c); if(a==='move'){ setTool('select'); return startPlace(c.type,{},c.id); }
    if(a==='vreset'){ c.st.fault=null; log(`${c.tag} hatası sıfırlandı`,'info'); simulate(); return renderInsp(); }
    if(a==='fix'){ c.props.fault=null; c.props.faultVisible=false; disposeObj(c); buildObj(c); rebuildWires(w=>w.a.c===c.id||w.b.c===c.id); log(`${c.tag} yenisiyle değiştirildi`,'ok'); changed(); return; }
    doAct(c,a==='rotate'&&c.type==='switch1'?'rocker':a); renderInsp(); });
  renderInspLive();
}
function renderInspLive(){
  const el=$('#ilive'); if(!el) return; const N=RT.N;
  if(SEL.wire){ const w=SEL.wire; const p=N?.potOf(w.a.c,w.a.t); el.innerHTML=`Hat: ${p?phName(p):'gerilimsiz'}<br>Uzunluk ≈ ${(w.len/100*1.1).toFixed(2)} m${w.broken&&w.faultVisible?'<br><span class="pill bad">Kopuk</span>':''}`; return; }
  const c=SEL.c; if(!c) return; const s=c.st; const L=[];
  const pill=(t,k)=>`<span class="pill ${k}">${t}</span>`;
  if(DEFS[c.type].proto||c.type==='mpcb') L.push(on(c)?pill('Devrede','on'):pill(s.tripMsg?'Attı':'Açık',s.tripMsg?'bad':'off'));
  if(c.type==='contactor') L.push((s.pulled?pill('Çekili','on'):pill('Bırakmış','off'))+(c.props.fault&&c.props.faultVisible?' '+pill('Bobin yanık','bad'):'')+`<br>Bobin: ${N?Math.round(volt(N.potOf(c.id,'A1'),N.potOf(c.id,'A2'))):0} V`);
  if(c.type==='thermal') L.push((s.tripped?pill('Attı','bad'):pill('Normal','on'))+`<br>Isınma: ${Math.round(Math.min(1,s.h||0)*100)}%`);
  if(c.type==='timer') L.push(s.en?(s.done?pill('Süre doldu','warn'):pill(`Sayıyor ${((performance.now()-s.t0)/1000).toFixed(1)} s`,'on')):pill('Enerjisiz','off'));
  if(c.type==='motor') L.push(s.state==='run'?pill(`Çalışıyor ${s.mode}`,'on'):s.state==='phase'?pill('Faz kopması','bad'):pill('Duruyor','off'),`Devir: ${Math.round(Math.abs(s.speed||0))} d/dk ${s.speed>1?'↻ ileri':s.speed<-1?'↺ geri':''}`,`Faz akımı: ${(s.Iph||0).toFixed(1)} A`,`Sargılar: ${(s.ws||[0,0,0]).map(v=>Math.round(v)+' V').join(' / ')}`);
  if(c.type==='vfd') L.push(s.fault?pill('Hata OC','bad'):s.run?pill('Çalışıyor','on'):s.powered?pill('Hazır','warn'):pill('Enerjisiz','off'),`Çıkış: ${(s.f||0).toFixed(1)} Hz / ${Math.round(400*(s.f||0)/50)} V`);
  if(c.type==='meter') L.push(`Güç: ${Math.round(s.P||0)} W`,`Sayaç: ${(s.kwh||0).toFixed(4)} kWh`);
  if(['plamp','lamp','bell'].includes(c.type)) L.push((s.lit||0)>0.6?pill(c.type==='bell'?'Çalıyor':'Yanıyor','on'):pill('Sönük','off'));
  if(c.type==='socket'&&c.props.plug!=='none') L.push((s.lit||0)>0.6?pill('Cihaz çalışıyor','on'):pill('Cihaz enerjisiz','off'));
  if(DEFS[c.type].meas&&c.type!=='motor') L.push(`Akım: ${(s.I||0).toFixed(2)} A`);
  if(s.tripMsg&&!on(c)) L.push(`<span class="lv-err">${esc(s.tripMsg)}</span>`);
  el.innerHTML=L.join('<br>')||'<span style="color:var(--mute)">Canlı değer yok</span>';
}
let liveT=0; function updateLiveUI(){ const n=performance.now(); if(n-liveT<300) return; liveT=n; renderInspLive(); if(tool==='meter'||tool==='clamp') updateMM(); }

function updatePowerUI(){ $('#pbtn').classList.toggle('on',P.power); $('#psub').textContent=P.power?'400/230 V verildi':'Kesik'; }
$('#pbtn').onclick=()=>togglePower();
function togglePower(){ if(!P.comps.some(c=>c.type==='feed')){ toast('Önce panoya bir besleme klemensi koy.','warn'); return; } P.power=!P.power; log(P.power?'Enerji verildi: 3~ 400/230 V':'Enerji kesildi','warn'); if(!P.power) P.comps.forEach(c=>{ if(c.type==='vfd'){ c.st.f=0; } }); sfx('clack'); simulate(); }
// door, ducts, live
function setDoor(m){ doorMode=m; $('#bDoor').innerHTML='Kapak: '+({open:'açık',closed:'kapalı',glass:'şeffaf'}[m])+' <kbd>D</kbd>'; doorMat.opacity=m==='glass'?0.16:1; doorMat.depthWrite=m!=='glass'; doorMat.needsUpdate=true; }
$('#bDoor').onclick=()=>setDoor({open:'glass',glass:'closed',closed:'open'}[doorMode]);
$('#bDuct').onclick=()=>{ ductCover=!ductCover; ductCovers.forEach(m=>m.visible=ductCover); $('#bDuct').classList.toggle('on',ductCover); };
$('#bLive').onclick=()=>{ showLive=!showLive; $('#bLive').classList.toggle('on',showLive); refreshAll(); };
// cameras
const CAMS:any={front:[[16,0,195],[16,-2,8]],iso:[[-62,33,165],[16,-3,6]],door:[[-120,12,105],[-28,0,30]],field:[[62,0,130],[53,-4,2]]};
function camFit(k){ const [p,t]=CAMS[k]; const s=Math.max(1,0.9/Math.max(0.3,camera.aspect)); const P0=new THREE.Vector3(...t), off=new THREE.Vector3(...p).sub(P0).multiplyScalar(s); return [P0.clone().add(off),P0]; }
let camAnim=null; function camTo(k){ const [p,t]=camFit(k); camAnim={p0:camera.position.clone(),t0:controls.target.clone(),p,t,s:performance.now()}; }
document.querySelectorAll<HTMLElement>('[data-cam]').forEach(b=>b.onclick=()=>camTo(b.dataset.cam));
$('#libtoggle').onclick=()=>$('#lib').classList.toggle('open');
$('#insptoggle').onclick=()=>$('#insp').classList.toggle('open');

/* ================= modal & actions ================= */
function modal(title,html){ $('#mt').textContent=title; $('#mbody').innerHTML=html; $('#modal').hidden=false; }
$('#mclose').onclick=()=>$('#modal').hidden=true; $('#modal').onclick=e=>{ if(e.target.id==='modal') $('#modal').hidden=true; };
function toast(m,lv='info'){ log(m,lv); }
$('#pname').onchange=e=>{ P.name=e.target.value.trim()||'Pano'; autosave(); };
$('#bNew').onclick=()=>{ modal('Yeni proje',`<p>Mevcut proje kapanacak. Kaydetmediysen önce “Kaydet / Aç” ile kaydet.</p><div class="acts"><button class="btn pri" id="newok">Boş pano aç</button></div>`); ($('#newok').onclick=()=>{ snap(); const d={name:'Yeni pano',comps:[],wires:[],nid:1}; load(d); addComp('feed',{kind:'rail',rail:0,slot:0}); changed(); $('#modal').hidden=true; log('Yeni pano açıldı. Besleme klemensi hazır, soldan malzeme ekle.','ok'); }); };
$('#bUndo').onclick=undo;
$('#bLog').onclick=()=>modal('Olay günlüğü',`<div id="logl">${LOG.slice().reverse().map(l=>`<div class="lv-${l.lv}">${l.t} · ${esc(l.msg)}</div>`).join('')||'Henüz olay yok.'}</div>`);
$('#bHelp').onclick=()=>modal('nGATE 3D nasıl kullanılır?',`
<p><b>1. Panoyu kur.</b> Soldaki kütüphaneden malzeme seç. Otomat, kontaktör, termik ve klemensler DIN rayına; buton ve sinyal lambaları kapağa; motor, ampul, priz ve anahtarlar sağdaki saha panosuna yerleşir.</p>
<p><b>2. Kablola.</b> “Kablo çek” modunda bir vidaya, sonra diğer vidaya tıkla. Kablo kanaldan geçerek kendiliğinden döşenir. Yakın iki vida arasında köprü olur. Renk ve kesiti üstteki çubuktan seç.</p>
<p><b>3. Enerji ver.</b> Sağ alttaki anahtarla 3~ 400/230 V ver. Seç modunda butonlara basılı tut, otomat kollarına tıkla, termiğin mavi reset düğmesine bas.</p>
<p><b>Arıza ve ölçüm.</b> Kısa devre, aşırı akım, faz kopması, kaçak akım ve yanlış bobin gerilimi gerçek kurallarla oluşur; alttaki satır nedenini yazar. Multimetreyle V~, Ω ve süreklilik, pens ampermetreyle kablo akımı ölçülür.</p>
<p><b>Kapak.</b> “Kapak” düğmesi açık, şeffaf ve kapalı arasında geçer. Şeffaf modda kapaktaki butonlara önden basabilir, içini görebilirsin.</p>
<p><b>Eğitmen.</b> “Arıza koy” gizli bir arıza ekler (kopuk kablo, yanık bobin, açık sargı, patlak ampul). Öğrenci ölçü aletiyle bulur.</p>
<p style="color:var(--mute)">nGATE 3D, NETKON tarafından geliştirilen bir eğitim simülatörüdür. Gerçek elektrik tesisatında çalışmak yetkili ve eğitimli kişilerin işidir; her zaman yönetmeliklere ve iş güvenliği kurallarına uy.</p>`);

$('#bAbout').onclick=()=>modal('NETKON',`<div class="about">
<p><b>NETKON Endüstriyel Çözümler</b> 2002'de endüstriyel kontrol projeleri yapmak üzere kuruldu. PLC programlama, SCADA mühendisliği ve veri tabanı üzerinde bilgisayar kontrollü çözümler geliştirir; anahtar teslim proje, danışmanlık ve üst sistem entegrasyonu yapar.</p>
<p style="color:var(--mute)">“Ölçülemeyen bir şey ıslah edilemez.” Otomasyonda doğru kontrolün yanında, yöneticilerin doğru değerlendirme yapmasını sağlayacak verileri üreten sistemler kurar.</p>
<h4>Ürünler</h4><div class="prods">
<div><b>nGATE</b>Satış, üretim ve sevkiyat koordinasyonu. RFID ile araç geçişi, kantar tartımı ve ERP entegrasyonu.</div>
<div><b>PharmaCode</b>İlaç ambalaj unsurlarının farmakod takibi. FDA 21 CFR Part 11 uyumlu.</div>
<div><b>nLED</b>Seri haberleşme ve ethernet üzerinden endüstriyel bilgi izleme panelleri.</div>
<div><b>nGATE 3D</b>Elektrik panosu ve kumanda devreleri için 3D eğitim ve test simülatörü.</div></div>
<h4>Hizmet alanları</h4><p>İlaç, çimento, otomotiv, gıda, beyaz eşya, kiremit ve tuğla, su arıtma ve atık yönetimi, depo otomasyonu.</p>
<h4>Destek</h4><p>Kurulum öncesi hizmetler, kullanıcı eğitimi, garanti, online destek, yedek parça, arıza tespit ve giderme, bakım anlaşmaları, yükseltmeler.</p>
<p><a href="https://netkon.com.tr/" target="_blank" rel="noopener" style="color:var(--nk-blue)">netkon.com.tr</a> · İletişim formu web sitesinde.</p></div>`);
$('#bEx').onclick=()=>{ modal('Hazır örnekler',`<div class="exgrid">${EXAMPLES.map((x,i)=>`<button class="ex" data-i="${i}"><b>${x.name}</b><span>${x.desc}</span></button>`).join('')}</div>`); document.querySelectorAll<HTMLElement>('.ex').forEach(b=>b.onclick=()=>{ snap(); loadExample(+b.dataset.i); $('#modal').hidden=true; }); };
$('#bSave').onclick=()=>{ const st=getStore(); const names=Object.keys(st);
  modal('Kaydet / Aç',`<div class="row"><label for="svname">Proje adı</label><input id="svname" value="${esc(P.name)}" style="width:200px"></div><div class="acts"><button class="btn pri" id="svok" ${P.readOnly?'disabled':''}>Bu cihaza kaydet</button><label class="btn" for="fimp">Dosyadan aç (.json)</label><input type="file" id="fimp" accept=".json,application/json" hidden></div>
  <h4>Kayıtlı projeler</h4>${names.length?`<table>${names.map(n=>`<tr><td>${esc(n)}</td><td class="n">${new Date(st[n].t).toLocaleString('tr-TR')}</td><td><button class="btn sm" data-o="${esc(n)}">Aç</button> <button class="btn sm danger" data-d="${esc(n)}">Sil</button></td></tr>`).join('')}</table>`:'<p class="empty">Henüz kayıtlı proje yok.</p>'}
  <p style="color:var(--mute);font-size:12px">Projeler bu tarayıcıda saklanır. Başka cihaza taşımak için “Paylaş” kodunu kullan.</p>`);
  $('#svok').onclick=()=>{ const n=$('#svname').value.trim()||'Pano'; P.name=n; $('#pname').value=n; const s=getStore(); s[n]={t:Date.now(),d:serialize()}; if(setStore(s)){ log(`“${n}” kaydedildi`,'ok'); $('#bSave').onclick(); } else log('Kaydedilemedi: tarayıcı depolamaya izin vermiyor','err'); };
  document.querySelectorAll<HTMLElement>('[data-o]').forEach(b=>b.onclick=()=>{ snap(); load(getStore()[b.dataset.o].d); $('#modal').hidden=true; log(`“${b.dataset.o}” açıldı`,'ok'); });
  document.querySelectorAll<HTMLElement>('[data-d]').forEach(b=>b.onclick=()=>{ if(b.dataset.sure){ const s=getStore(); delete s[b.dataset.d]; setStore(s); $('#bSave').onclick(); } else { b.dataset.sure='1'; b.textContent='Emin misin?'; } });
  $('#fimp').onchange=e=>{ const f=e.target.files[0]; if(!f) return; const r=new FileReader(); r.onload=()=>{ try{ snap(); load(JSON.parse(r.result as string)); $('#modal').hidden=true; log('Dosyadan açıldı','ok'); }catch(err){ log('Dosya okunamadı: geçerli bir nGATE 3D projesi değil','err'); } }; r.readAsText(f); };
};
function encodeProj(ro){ const s=JSON.stringify(serialize()); return (ro?'NGR1:':'NG1:')+btoa(unescape(encodeURIComponent(s))); }
$('#bShare').onclick=()=>{ modal('Paylaş',`<p>Projeni bir kodla paylaş. Karşı taraf “Kodla aç” kısmına yapıştırıp açar.</p>
  <div class="acts"><button class="btn pri" id="shro">İnceleme kodu (değiştiremez)</button><button class="btn" id="shrw">Düzenlenebilir kod</button></div>
  <textarea id="shcode" readonly placeholder="Kod burada görünecek"></textarea><div class="acts"><button class="btn" id="shcopy">Kopyala</button></div>
  <h4>Kodla aç</h4><textarea id="shin" placeholder="NG1:… ya da NGR1:… ile başlayan kodu yapıştır"></textarea><div class="acts"><button class="btn" id="shopen">Aç</button></div>`);
  const put=ro=>{ $('#shcode').value=encodeProj(ro); }; $('#shro').onclick=()=>put(true); $('#shrw').onclick=()=>put(false); put(true);
  $('#shcopy').onclick=()=>{ const t=$('#shcode'); navigator.clipboard?.writeText(t.value).then(()=>log('Kod kopyalandı','ok')).catch(()=>{ t.select(); log('Kodu seçtim, Ctrl+C ile kopyala','info'); }); };
  $('#shopen').onclick=()=>{ const v=$('#shin').value.trim(); const m=v.match(/^((?:NG|VK)R?1):(.+)$/s); if(!m) return log('Kod tanınmadı','err'); try{ const d=JSON.parse(decodeURIComponent(escape(atob(m[2].replace(/\s/g,''))))); snap(); load(d,{readOnly:/R1$/.test(m[1])}); $('#modal').hidden=true; log(/R1$/.test(m[1])?'Salt okunur proje açıldı: inceleyip çalıştırabilirsin':'Proje açıldı','ok'); }catch(e){ log('Kod bozuk','err'); } };
};
$('#bBom').onclick=()=>{
  const g=new Map(); for(const c of P.comps){ const d=DEFS[c.type]; const k=d.name+'|'+d.spec(c); if(!g.has(k)) g.set(k,{n:d.name,s:d.spec(c),tags:[]}); g.get(k).tags.push(c.tag); }
  const wg=new Map(); for(const w of P.wires){ const k=COLORS[w.color].n+' '+w.cs; if(!wg.has(k)) wg.set(k,{c:COLORS[w.color].n,cs:w.cs,len:0,n:0}); const o=wg.get(k); o.len+=(w.len||30)/100*1.1; o.n++; }
  const rows=[...g.values()].sort((a,b)=>a.n.localeCompare(b.n,'tr'));
  const wrows=[...wg.values()];
  const tsv=['Adet\tMalzeme\tÖzellik\tEtiketler',...rows.map(r=>`${r.tags.length}\t${r.n}\t${r.s}\t${r.tags.join(', ')}`),'',`Kablo\tKesit\tAdet\tUzunluk (m)`,...wrows.map(w=>`${w.c}\t${w.cs} mm²\t${w.n}\t${w.len.toFixed(2).replace('.',',')}`)].join('\n');
  modal('Malzeme listesi',`<div class="tw"><table><tr><th>Adet</th><th>Malzeme</th><th>Özellik</th><th>Etiketler</th></tr>${rows.map(r=>`<tr><td class="n">${r.tags.length}</td><td>${esc(r.n)}</td><td>${esc(r.s)}</td><td>${esc(r.tags.join(', '))}</td></tr>`).join('')}</table></div>
   <h4>Kablolar</h4><div class="tw"><table><tr><th>Renk</th><th>Kesit</th><th>Adet</th><th>Uzunluk</th></tr>${wrows.map(w=>`<tr><td>${w.c}</td><td>${String(w.cs).replace('.',',')} mm²</td><td class="n">${w.n}</td><td class="n">${w.len.toFixed(2).replace('.',',')} m</td></tr>`).join('')}</table></div>
   <div class="acts"><button class="btn pri" id="bomcp">Excel için kopyala</button></div><p style="color:var(--mute);font-size:12px">Kopyaladıktan sonra Excel ya da Google E-Tablolar'da bir hücreye yapıştır; sütunlar ayrı gelir.</p><textarea id="bomtx" hidden>${esc(tsv)}</textarea>`);
  $('#bomcp').onclick=()=>{ navigator.clipboard?.writeText(tsv).then(()=>log('Malzeme listesi kopyalandı, Excel\'e yapıştırabilirsin','ok')).catch(()=>{ const t=$('#bomtx'); t.hidden=false; t.select(); log('Listeyi seçtim, Ctrl+C ile kopyala','info'); }); };
};
function runChecks(){
  const out=[]; const add=(lv,m)=>out.push({lv,m});
  const F=buildNets({force:true});
  if(!P.comps.some(c=>c.type==='feed')) add('err','Panoda besleme klemensi yok.');
  let colorErr=0;
  for(const w of P.wires){ const r=F.root(w.a.c,w.a.t); const m=F.src.get(r); if(m&&m.size>1) continue; if(!F.sourced(w.a.c,w.a.t)) continue; const p=F.potOf(w.a.c,w.a.t); if(!p) continue; const nm=`${endName(w.a)}→${endName(w.b)}`;
    if(p.ph==='PE'&&w.color!=='sy'){ add('err',`Toprak hattında ${COLORS[w.color].n.toLowerCase()} kablo: ${nm}. PE sarı-yeşil olmalı.`); colorErr++; }
    else if(p.ph!=='PE'&&w.color==='sy'){ add('err',`Sarı-yeşil kablo toprak dışı bir hatta kullanılmış: ${nm}.`); colorErr++; }
    else if(p.ph==='N'&&w.color!=='mavi'){ add('warn',`Nötr hattında ${COLORS[w.color].n.toLowerCase()} kablo: ${nm}. Nötr mavi olmalı.`); colorErr++; }
    else if(isPh(p)&&p.sys==='G'&&w.color==='mavi'){ add('err',`Faz hattında (${phName(p)}) mavi kablo: ${nm}. Mavi yalnız nötr içindir.`); colorErr++; } }
  if(!colorErr&&P.wires.length) add('ok','Kablo renkleri kurala uygun (faz, nötr, toprak).');
  for(const c of P.comps.filter(c=>DEFS[c.type].proto==='mcb')){ const outs=DEFS[c.type].bottom; const bad=P.wires.filter(w=>[w.a,w.b].some(e=>e.c===c.id&&outs.includes(e.t))&&SEC_MAX[w.cs]<c.props.In);
    bad.forEach(w=>add('warn',`${c.tag} ${c.props.In} A, ama çıkışında ${String(w.cs).replace('.',',')} mm² kablo var (en fazla ${SEC_MAX[w.cs]} A).`)); }
  for(const m of P.comps.filter(c=>c.type==='motor')){
    if(!P.wires.some(w=>(w.a.c===m.id&&w.a.t==='PE')||(w.b.c===m.id&&w.b.t==='PE'))) add('err',`${m.tag} topraklanmamış: PE vidası boş.`);
    P.wires.filter(w=>[w.a,w.b].some(e=>e.c===m.id&&e.t!=='PE')&&w.cs<1.5).forEach(w=>add('warn',`${m.tag} güç kablosu ince: ${String(w.cs).replace('.',',')} mm² (en az 1,5 mm²).`));
    if(!P.comps.some(c=>c.type==='thermal'||c.type==='mpcb'||c.type==='vfd')) add('warn',`${m.tag} için termik ya da motor koruma şalteri yok.`); }
  for(const s of P.comps.filter(c=>c.type==='socket')){
    if(!P.wires.some(w=>(w.a.c===s.id&&w.a.t==='PE')||(w.b.c===s.id&&w.b.t==='PE'))) add('err',`${s.tag} prizin toprağı bağlı değil.`);
    if(!P.comps.some(c=>DEFS[c.type].proto==='rcd')) add('warn',`${s.tag} priz devresinde kaçak akım rölesi (30 mA) yok.`); }
  for(const c of P.comps.filter(c=>c.type==='contactor')){ const a=F.potOf(c.id,'A1'), b=F.potOf(c.id,'A2'); const v=volt(a,b); if(v>c.props.coil*1.3) add('err',`${c.tag} bobini ${c.props.coil} V ama ${Math.round(v)} V'a bağlanmış.`);
    const has=t=>P.wires.some(w=>(w.a.c===c.id&&w.a.t===t)||(w.b.c===c.id&&w.b.t===t)); if(!has('A1')||!has('A2')) add('warn',`${c.tag} bobin uçlarından biri boşta (A1/A2).`); }
  const cnt=new Map(); P.wires.forEach(w=>[w.a,w.b].forEach(e=>{ const k=e.c+':'+e.t; cnt.set(k,(cnt.get(k)||0)+1); }));
  for(const [k,n] of cnt) if(n>2){ const [cid,t]=k.split(':'); add('warn',`${byId(+cid)?.tag}:${tLabel(t)} vidasında ${n} kablo var (en fazla 2).`); }
  const loose=P.comps.filter(c=>['lamp','plamp','bell'].includes(c.type)&&termsOf(c).some(t=>!cnt.has(c.id+':'+t))); loose.forEach(c=>add('warn',`${c.tag} uçlarından biri boşta.`));
  if(!out.some(o=>o.lv!=='ok')) add('ok','Sorun bulunmadı.');
  return out;
}
$('#bChk').onclick=()=>{ const r=runChecks(); const e=r.filter(x=>x.lv==='err').length, w=r.filter(x=>x.lv==='warn').length;
  modal('Kontrol listesi',`<p>${e} hata, ${w} uyarı.</p>${r.sort((a,b)=>({err:0,warn:1,ok:2}[a.lv]-{err:0,warn:1,ok:2}[b.lv])).map(x=>`<div class="chk"><b class="lv-${x.lv}">${x.lv==='err'?'✕':x.lv==='warn'?'!':'✓'}</b><span>${esc(x.m)}</span></div>`).join('')}`); };
$('#bFault').onclick=()=>{
  const faults=[]; P.wires.forEach(w=>{ if(!w.broken&&w.color!=='sy') faults.push({k:'wire',w}); });
  P.comps.forEach(c=>{ if(c.type==='contactor'||c.type==='timer') faults.push({k:'coil',c}); if(c.type==='plamp'||c.type==='lamp') faults.push({k:'lamp',c}); if(c.type==='motor') faults.push({k:'wind',c}); });
  const hidden=[...P.wires.filter(w=>w.broken&&!w.faultVisible).map(w=>'Kopuk kablo: '+endName(w.a)+'→'+endName(w.b)),...P.comps.filter(c=>c.props.fault&&!c.props.faultVisible).map(c=>`${c.tag}: ${{coil:'bobin kopuk',lamp:'lamba patlak',w0:'U sargısı kopuk',w1:'V sargısı kopuk',w2:'W sargısı kopuk'}[c.props.fault]}`)];
  modal('Eğitmen: arıza koy',`<p>Rastgele ve gizli bir arıza ekler. Görünüşte her şey normaldir; öğrenci devreyi çalıştırıp multimetreyle bulur.</p>
   <div class="acts"><button class="btn pri" id="fadd" ${faults.length?'':'disabled'}>Gizli arıza ekle</button><button class="btn" id="fshow" ${hidden.length?'':'disabled'}>Arızaları göster (${hidden.length})</button><button class="btn" id="ffix">Tüm arızaları gider</button></div><div id="flist"></div>`);
  $('#fadd').onclick=()=>{ snap(); const f=faults[Math.floor(Math.random()*faults.length)]; if(f.k==='wire') f.w.broken=true; else if(f.k==='coil') f.c.props.fault='coil'; else if(f.k==='lamp') f.c.props.fault='lamp'; else f.c.props.fault='w'+Math.floor(Math.random()*3); changed(); log('Gizli bir arıza eklendi. Ölçü aletiyle bul!','warn'); $('#modal').hidden=true; };
  $('#fshow').onclick=()=>{ $('#flist').innerHTML='<ul>'+hidden.map(h=>`<li>${esc(h)}</li>`).join('')+'</ul>'; P.wires.forEach(w=>{ if(w.broken) w.faultVisible=true; }); P.comps.forEach(c=>{ if(c.props.fault) c.props.faultVisible=true; }); };
  $('#ffix').onclick=()=>{ P.wires.forEach(w=>{ delete w.broken; delete w.faultVisible; }); P.comps.forEach(c=>{ c.props.fault=null; c.props.faultVisible=false; }); changed(); log('Tüm arızalar giderildi','ok'); $('#modal').hidden=true; };
};
const onKey=(e:any)=>{
  if(e.target.matches('input,select,textarea')) return;
  const k=e.key.toLowerCase();
  if((e.ctrlKey||e.metaKey)&&k==='z'){ e.preventDefault(); undo(); return; }
  if(k==='escape'){ cancelPlace(); wireStart=null; startRing.visible=false; $('#modal').hidden=true; return; }
  if(k==='v') setTool('select'); if(k==='w') setTool('wire'); if(k==='m') setTool('meter'); if(k==='a') setTool('clamp');
  if(k==='d') $('#bDoor').onclick(); if(k==='e') togglePower();
  if((k==='delete'||k==='backspace')&&!P.readOnly){ if(SEL.wire) removeWire(SEL.wire); else if(SEL.c) removeComp(SEL.c); }
};

function loadExample(i){ const ex=EXAMPLES[i]; load({name:ex.name,comps:[],wires:[],nid:1}); ex.build(); rebuildWires(); P.power=false; simulate(); renderInsp(); autosave();
  log(`“${ex.name}” açıldı. Enerji vermek için sağ alttaki anahtarı aç.`,'ok'); }

const EXAMPLES=makeExamples(addComp);
/* ================= render loop ================= */
let flashes=[];
function flashAt(c){ if(!c.obj) return; const p=new THREE.Vector3(); c.obj.getWorldPosition(p); p.z+=8; const s=glow('#ffd08a',26); s.material.opacity=1; s.position.copy(p); scene.add(s); const l=new THREE.PointLight('#ffb050',60,60); l.position.copy(p); scene.add(l); flashes.push({s,l,t:performance.now()}); }
let doorAng=-1.75, prevT=performance.now(), rafId=0;
function frame(){
  rafId=requestAnimationFrame(frame); const now=performance.now(); const dt=Math.min(0.05,(now-prevT)/1000); prevT=now;
  if(camAnim){ const k=Math.min(1,(now-camAnim.s)/700), e=1-Math.pow(1-k,3); camera.position.lerpVectors(camAnim.p0,camAnim.p,e); controls.target.lerpVectors(camAnim.t0,camAnim.t,e); if(k>=1) camAnim=null; }
  controls.update();
  const tgt=doorMode==='open'?-1.75:0; if(Math.abs(doorAng-tgt)>0.002){ doorAng+=(tgt-doorAng)*Math.min(1,dt*6); if(Math.abs(doorAng-tgt)<0.003) doorAng=tgt; doorPivot.rotation.y=doorAng; doorPivot.updateMatrixWorld(true); rebuildWires(w=>DEFS[byId(w.a.c)?.type]?.place==='door'||DEFS[byId(w.b.c)?.type]?.place==='door'); if(MM.r||MM.b) updateMM(); }
  for(const c of P.comps){
    if(c.type==='motor'&&c.parts.shaft){ const s=c.st; s.speed=s.speed||0; const tg=s.target||0; const acc=(s.state==='run'?900:400)*dt; s.speed+=Math.max(-acc,Math.min(acc,tg-s.speed)); c.parts.shaft.rotation.x-=s.speed/60*2*Math.PI*dt*0.12; if(s.state==='phase'){ c.obj.position.x=FIELD[c.loc.slot][0]+Math.sin(now*0.09)*0.08; } else c.obj.position.x=FIELD[c.loc.slot][0]; }
    if(c.type==='bell'&&c.parts.dome){ c.parts.dome.rotation.z=(c.st.lit||0)>0.6?Math.sin(now*0.08)*0.12:0; }
  }
  flashes=flashes.filter(f=>{ const k=(now-f.t)/500; if(k>=1){ scene.remove(f.s); scene.remove(f.l); return false; } f.s.material.opacity=1-k; f.l.intensity=60*(1-k); return true; });
  renderer.render(scene,camera);
}

/* ================= boot ================= */
renderLib(); setDoor('open'); doorPivot.rotation.y=doorAng; doorPivot.updateMatrixWorld(true);

P=ctx.P=newProject();
let restored=false; try{ const a=(localStorage.getItem('ngate3d_auto')||localStorage.getItem('voltkur_auto')); if(a){ const d=JSON.parse(a); if(d.comps?.length){ load(d); restored=true; log('Son çalıştığın pano açıldı.','info'); } } }catch(e){}
if(!restored) loadExample(0);
const fitNow=()=>{ resize(); const [p,t]=camFit('iso'); camera.position.copy(p); controls.target.copy(t); }; fitNow(); setTimeout(fitNow,300); frame();
(window as any).__vk={get P(){return P},simulate,doAct,byTag:t=>P.comps.find(c=>c.tag===t),loadExample,togglePower,runChecks,buildNets,volt};

window.addEventListener('pointerup',onUp);
window.addEventListener('keydown',onKey);
return ()=>{ clearInterval(tickId); cancelAnimationFrame(rafId); ro.disconnect(); window.removeEventListener('pointerup',onUp); window.removeEventListener('keydown',onKey); controls.dispose(); renderer.dispose(); renderer.domElement.remove(); try{ (window as any).__vk=undefined; }catch(e){} };

}
