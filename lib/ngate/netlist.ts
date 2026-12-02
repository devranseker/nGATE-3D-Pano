// nGATE 3D · NETKON
import { ctx, byId, newProject } from './context';
import { POTS, pot, isPh, phName, sysScale, volt, dcVolt } from './potentials';
import { on, DEFS, D, LIB, libLabel, termsOf, tLabel } from './catalog';

/* ================= netlist ================= */
export function buildNets(opt:any={}){
  const idx=new Map(), par=[];
  for(const c of ctx.P.comps) for(const t of termsOf(c)){ idx.set(c.id+':'+t,par.length); par.push(par.length); }
  const find=i=>{ while(par[i]!==i){ par[i]=par[par[i]]; i=par[i]; } return i; };
  const uni=(a,b)=>{ const ia=idx.get(a), ib=idx.get(b); if(ia==null||ib==null) return; const ra=find(ia), rb=find(ib); if(ra!==rb) par[ra]=rb; };
  for(const w of ctx.P.wires){ if(w.broken||w.id===opt.skipWire) continue; uni(w.a.c+':'+w.a.t, w.b.c+':'+w.b.t); }
  for(const c of ctx.P.comps){ const d=DEFS[c.type]; if(!d.conduct) continue; let pairs=d.conduct(c,opt);
    if(opt.open===c.id){ pairs=d.mainPairs? pairs.filter(p=>!d.mainPairs.some(m=>m[0]===p[0]&&m[1]===p[1])) : []; }
    for(const [a,b] of pairs) uni(c.id+':'+a, c.id+':'+b); }
  const root=(cid,t)=>{ const i=idx.get(cid+':'+t); return i==null?-1:find(i); };
  const src=new Map();
  for(const c of ctx.P.comps){ const d=DEFS[c.type]; if(!d.sources) continue; if(opt.open===c.id&&c.type==='vfd') continue;
    let s; if(opt.force&&c.type==='feed') s={L1:pot('G',0),L2:pot('G',1),L3:pot('G',2),N:pot('G','N'),PE:pot('G','PE')}; else s=d.sources(c); if(!s) continue;
    for(const t in s){ const r=root(c.id,t); if(r<0) continue; if(!src.has(r)) src.set(r,new Map()); src.get(r).set(s[t].k,s[t]); } }
  const loads=[];
  for(const c of ctx.P.comps){ const d=DEFS[c.type]; if(!d.loads) continue; d.loads(c).forEach((l,i)=>loads.push({...l,uid:c.id+':'+i,c,ra:root(c.id,l.a),rb:root(c.id,l.b),grp:l.grp||(c.id+':'+i)})); }
  // potentials
  const pots=new Map();
  for(const [r,m] of src) pots.set(r,[...m.values()][0]);
  const fl=new Map();
  for(const l of loads){ for(const [x,y] of [[l.ra,l.rb],[l.rb,l.ra]]){ if(!pots.has(x)&&pots.has(y)){ if(!fl.has(x)) fl.set(x,[]); fl.get(x).push(pots.get(y)); } } }
  for(const [r,arr] of fl){
    const ph=[...new Set<string>(arr.filter(isPh).map(p=>p.k))].map(k=>POTS[k]);
    const neu=arr.find(p=>p.ph==='N'||p.ph==='PE');
    if(ph.length>=2&&ph.every(p=>p.sys===ph[0].sys)) pots.set(r,pot(ph[0].sys,'STAR'));
    else if(ph.length===1&&neu) pots.set(r,{k:'MID'+r,sys:ph[0].sys,ph:'MID'});
    else if(arr.length) pots.set(r,arr[0]);
  }
  const potOf=(cid,t)=>{ const r=root(cid,t); return r<0?null:pots.get(r)||null; };
  const sourced=(cid,t)=>{ const r=root(cid,t); return r>=0&&src.has(r); };
  return {root,src,loads,pots,potOf,sourced};
}
export function conflicts(N){
  const out=[];
  for(const [r,m] of N.src){ if(m.size<2) continue; const a=[...m.values()];
    for(let i=0;i<a.length;i++) for(let j=i+1;j<a.length;j++){ const x=a[i],y=a[j];
      const npe=x.sys==='G'&&y.sys==='G'&&!isPh(x)&&!isPh(y);
      out.push({a:x,b:y,r,npe}); } }
  return out;
}
export function hasPair(N,a,b){ for(const m of N.src.values()) if(m.has(a.k)&&m.has(b.k)) return true; return false; }
export function loadVolts(N){ const m=new Map(); for(const l of N.loads){ m.set(l.uid,{V:volt(N.pots.get(l.ra),N.pots.get(l.rb)),l}); } return m; }

