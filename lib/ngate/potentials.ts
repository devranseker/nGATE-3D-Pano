// nGATE 3D · NETKON
import { ctx, byId, newProject } from './context';

/* ================= potentials ================= */
export const POTS:any={};
export function pot(sys,ph){const k=sys+':'+ph;return POTS[k]||(POTS[k]={k,sys,ph});}
export const isPh=p=>p&&typeof p.ph==='number';
export function phName(p){ if(!p) return '—'; if(p.sys==='G') return isPh(p)?'L'+(p.ph+1):p.ph; if(p.sys[0]==='D') return '+24V'; if(isPh(p)) return ['U','V','W'][p.ph]; return p.ph==='STAR'?'yıldız noktası':p.ph; }
export function sysScale(sys){ if(sys==='G') return 1; if(sys[0]==='V'){ const c=byId(+sys.slice(1)); return c?Math.max(0,(c.st.f||0)/50):0;} return 0; }
export function volt(a,b){
  if(!a||!b||a.k===b.k) return 0;
  if(a.sys!==b.sys||a.sys[0]==='D') return 0;
  const s=sysScale(a.sys), A=isPh(a), B=isPh(b);
  const neu=p=>p.ph==='N'||p.ph==='PE'||p.ph==='STAR';
  if(A&&B) return 400*s;
  if((A&&neu(b))||(B&&neu(a))) return 230*s;
  if(a.ph==='MID'||b.ph==='MID') return 115*s;
  return 0;
}
export function dcVolt(a,b){ // +24 to its own 0 V is not modelled as a separate net; report 24 if one side is +24 and other is COM
  if(!a||!b) return 0; if(a.sys[0]==='D'&&b.k===a.sys+':0') return 24; if(b.sys[0]==='D'&&a.k===b.sys+':0') return 24; return 0;
}

