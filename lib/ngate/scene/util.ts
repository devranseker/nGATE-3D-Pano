// nGATE 3D · NETKON
import * as THREE from 'three';

export const MC={};
export function mat(color,o:any={}){ const k=color+JSON.stringify(o); return MC[k]||(MC[k]=new THREE.MeshStandardMaterial({color,roughness:o.r??0.6,metalness:o.m??0.05,...(o.e?{emissive:o.e}:{}),...(o.t?{transparent:true,opacity:o.t}:{})})); }
export function box(w,h,d,m){ return new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m); }
export function cyl(r,h,m,seg=20){ return new THREE.Mesh(new THREE.CylinderGeometry(r,r,h,seg),m); }

export function textCanvas(txt,wpx,hpx,bg,fg,font?){ const cv=document.createElement('canvas'); cv.width=wpx; cv.height=hpx; const x=cv.getContext('2d'); if(bg){x.fillStyle=bg;x.fillRect(0,0,wpx,hpx);} x.fillStyle=fg; x.font=font||`700 ${Math.floor(hpx*0.62)}px Arial`; x.textAlign='center'; x.textBaseline='middle'; x.fillText(txt,wpx/2,hpx/2+1); return cv; }
export function textPlane(txt,w,h,bg,fg){ const cv=textCanvas(txt,Math.round(w*40),Math.round(h*40),bg,fg); const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace; const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,transparent:true})); return m; }

/* ---- glow sprite ---- */
export const glowTex=(()=>{ const cv=document.createElement('canvas'); cv.width=cv.height=64; const x=cv.getContext('2d'); const g=x.createRadialGradient(32,32,0,32,32,32); g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(0.3,'rgba(255,255,255,.5)'); g.addColorStop(1,'rgba(255,255,255,0)'); x.fillStyle=g; x.fillRect(0,0,64,64); return new THREE.CanvasTexture(cv); })();
export function glow(color,size){ const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex,color,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,opacity:0})); s.scale.set(size,size,1); return s; }

