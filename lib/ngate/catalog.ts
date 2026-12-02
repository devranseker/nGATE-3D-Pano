// nGATE 3D · NETKON
import { ctx, byId, newProject } from './context';
import { POTS, pot, isPh, phName, sysScale, volt, dcVolt } from './potentials';

/* ================= component definitions ================= */
export const on=c=>c.props.on!==false;
export const DEFS:any={};
export const D=(t,o)=>{o.type=t;DEFS[t]=o;};
D('feed',{name:'Besleme klemensi',prefix:'X0',place:'rail',w:5,h:6,d:5,body:'#c7cbcf',top:[],bottom:['L1','L2','L3','N','PE'],props:{},
  spec:()=>'3~ 400/230 V 50 Hz, TN-S',
  sources:c=>ctx.P.power?{L1:pot('G',0),L2:pot('G',1),L3:pot('G',2),N:pot('G','N'),PE:pot('G','PE')}:null});
D('mcb1',{name:'Otomat 1P',prefix:'F',place:'rail',w:2,h:8.5,d:7,body:'#f1f1ee',top:['1'],bottom:['2'],props:{In:16,curve:'C',on:true},proto:'mcb',meas:1,
  spec:c=>`${c.props.curve}${c.props.In} 1P 6 kA`,face:c=>c.props.curve+c.props.In,conduct:(c,o)=>(o.force||on(c))?[['1','2']]:[]});
D('mcb2',{name:'Otomat 1P+N',prefix:'F',place:'rail',w:4,h:8.5,d:7,body:'#f1f1ee',top:['1','N1'],bottom:['2','N2'],props:{In:16,curve:'C',on:true},proto:'mcb',meas:1,
  spec:c=>`${c.props.curve}${c.props.In} 1P+N`,face:c=>c.props.curve+c.props.In,conduct:(c,o)=>(o.force||on(c))?[['1','2'],['N1','N2']]:[]});
D('mcb3',{name:'Otomat 3P',prefix:'Q',place:'rail',w:6,h:8.5,d:7,body:'#f1f1ee',top:['1','3','5'],bottom:['2','4','6'],props:{In:16,curve:'C',on:true},proto:'mcb',meas:1,
  spec:c=>`${c.props.curve}${c.props.In} 3P 6 kA`,face:c=>c.props.curve+c.props.In,conduct:(c,o)=>(o.force||on(c))?[['1','2'],['3','4'],['5','6']]:[]});
D('rcd2',{name:'Kaçak akım rölesi 2P',prefix:'F',place:'rail',w:4,h:8.5,d:7,body:'#f1f1ee',top:['1','N1'],bottom:['2','N2'],props:{In:40,Idn:30,on:true},proto:'rcd',meas:1,
  spec:c=>`${c.props.In} A / ${c.props.Idn} mA 2P`,face:c=>`${c.props.Idn}mA`,conduct:(c,o)=>(o.force||on(c))?[['1','2'],['N1','N2']]:[]});
D('rcd4',{name:'Kaçak akım rölesi 4P',prefix:'F',place:'rail',w:8,h:8.5,d:7,body:'#f1f1ee',top:['1','3','5','N1'],bottom:['2','4','6','N2'],props:{In:40,Idn:300,on:true},proto:'rcd',meas:1,
  spec:c=>`${c.props.In} A / ${c.props.Idn} mA 4P`,face:c=>`${c.props.Idn}mA`,conduct:(c,o)=>(o.force||on(c))?[['1','2'],['3','4'],['5','6'],['N1','N2']]:[]});
D('mpcb',{name:'Motor koruma şalteri',prefix:'Q',place:'rail',w:5,h:9,d:8,body:'#dfe2e4',top:['1','3','5'],bottom:['2','4','6'],props:{Ir:4,on:true},proto:'mpcb',meas:1,
  spec:c=>`Ir ${c.props.Ir} A (ayarlı)`,face:c=>`${c.props.Ir}A`,conduct:(c,o)=>(o.force||on(c))?[['1','2'],['3','4'],['5','6']]:[]});
D('meter',{name:'Elektrik sayacı (kWh)',prefix:'P',place:'rail',w:4,h:9,d:6.5,body:'#e9e7e0',top:['1','N1'],bottom:['2','N2'],props:{},meas:1,
  spec:()=>'1~ 230 V 5(60) A',conduct:()=>[['1','2'],['N1','N2']]});
D('contactor',{name:'Kontaktör',prefix:'K',place:'rail',w:5,h:8,d:8,body:'#cfd3d6',top:['1','3','5','13','21','A1'],bottom:['2','4','6','14','22','A2'],props:{coil:230,size:9},meas:1,
  mainPairs:[['1','2'],['3','4'],['5','6']],
  spec:c=>`${c.props.size} A, bobin ${c.props.coil} V AC, 1NA+1NK`,face:c=>`${c.props.coil}V`,
  conduct:(c,o)=>(o.force||c.st.pulled)?[['1','2'],['3','4'],['5','6'],['13','14']]:[['21','22']],
  loads:c=>c.props.fault==='coil'?[]:[{a:'A1',b:'A2',rated:c.props.coil,I:0.06,R:c.props.coil===230?560:2200,kind:'coil'}]});
D('thermal',{name:'Termik röle',prefix:'F',place:'rail',w:5,h:6,d:7,body:'#d5d9dc',top:['1','3','5','97','98'],bottom:['2','4','6','95','96'],props:{Ir:3.5},meas:1,
  mainPairs:[['1','2'],['3','4'],['5','6']],spec:c=>`Ayar ${c.props.Ir} A, 95-96 NK / 97-98 NA`,face:c=>`${c.props.Ir}A`,
  conduct:c=>[['1','2'],['3','4'],['5','6'],c.st.tripped?['97','98']:['95','96']]});
D('timer',{name:'Zaman rölesi (çekmede gecikmeli)',prefix:'KT',place:'rail',w:3,h:8.5,d:7,body:'#e8e9ea',top:['A1','15'],bottom:['16','18','A2'],props:{t:5},
  spec:c=>`${c.props.t} s, 230 V, 1 C/O`,face:c=>`${c.props.t}s`,conduct:c=>c.st.done?[['15','18']]:[['15','16']],
  loads:c=>c.props.fault==='coil'?[]:[{a:'A1',b:'A2',rated:230,I:0.02,R:9000,kind:'coil'}]});
D('term',{name:'Klemens (gri)',prefix:'X',place:'rail',w:1,h:5,d:5,body:'#9aa0a6',top:['1'],bottom:['2'],props:{},spec:()=>'2,5–4 mm² geçiş',conduct:()=>[['1','2']]});
D('termN',{name:'Klemens (mavi, N)',prefix:'X',place:'rail',w:1,h:5,d:5,body:'#2f6fd6',top:['1'],bottom:['2'],props:{},spec:()=>'Nötr geçiş',conduct:()=>[['1','2']]});
D('termPE',{name:'Klemens (toprak)',prefix:'X',place:'rail',w:1,h:5,d:5,body:'#3aa346',top:['1'],bottom:['2'],props:{},spec:()=>'PE, raya bağlı',conduct:()=>[['1','2']]});
D('vfd',{name:'Motor sürücü (hız kontrol)',prefix:'U',place:'rail',w:8,h:14,d:11,body:'#2e3439',top:['L1','L2','L3','PE'],bottom:['U','V','W','+24','DI1','DI2'],props:{f:50,ramp:3},meas:1,
  spec:c=>`3~ 400 V, 2,2 kW, ${c.props.f} Hz, rampa ${c.props.ramp} s`,
  sources:c=>{ const s:any={}; if(c.st.powered){ s['+24']=pot('D'+c.id,'+'); } if(c.st.run&&!c.st.fault){ const sys='V'+c.id; s.U=pot(sys,0); s.V=pot(sys,c.st.dir>0?1:2); s.W=pot(sys,c.st.dir>0?2:1);} return s; },
  loads:c=>[{a:'L1',b:'L2',rated:400,I:c.st.Iin||0,R:1e5,kind:'vfdin',grp:'v'+c.id},{a:'L2',b:'L3',rated:400,I:c.st.Iin||0,R:1e5,kind:'vfdin',grp:'v'+c.id}]});
// door devices
D('btnStart',{name:'Buton (start, NA)',prefix:'S',place:'door',cap:'#2fa35a',terms:['13','14'],props:{label:'START'},spec:()=>'1NA, Ø22',conduct:c=>c.st.pressed?[['13','14']]:[]});
D('btnStop',{name:'Buton (stop, NK)',prefix:'S',place:'door',cap:'#d0362b',terms:['11','12'],props:{label:'STOP'},spec:()=>'1NK, Ø22',conduct:c=>c.st.pressed?[]:[['11','12']]});
D('estop',{name:'Acil stop (mantar)',prefix:'S',place:'door',cap:'#d0362b',terms:['11','12'],props:{label:'ACİL STOP',latched:false},spec:()=>'1NK, kilitli, Ø40',conduct:c=>c.props.latched?[]:[['11','12']]});
D('selector',{name:'Seçici anahtar (0-1)',prefix:'S',place:'door',cap:'#2b2f33',terms:['13','14'],props:{label:'0 - 1',on:false},spec:()=>'2 konum, 1NA',conduct:c=>c.props.on?[['13','14']]:[]});
D('plamp',{name:'Sinyal lambası',prefix:'H',place:'door',terms:['X1','X2'],props:{color:'g',label:'ÇALIŞIYOR'},spec:c=>`${{g:'Yeşil',r:'Kırmızı',y:'Sarı',w:'Beyaz'}[c.props.color]} LED 230 V`,
  loads:c=>c.props.fault==='lamp'?[]:[{a:'X1',b:'X2',rated:230,I:0.02,R:11000,kind:'lamp'}]});
// field devices
D('motor',{name:'Asenkron motor 3~',prefix:'M',place:'field',terms:['W2','U2','V2','U1','V1','W1','PE'],props:{kW:1.5,In:3.4},
  spec:c=>`${c.props.kW} kW, 400 V Δ, ${c.props.In} A, 1450 d/dk`,
  loads:c=>[['U1','U2'],['V1','V2'],['W1','W2']].map((p,i)=>c.props.fault==='w'+i?null:{a:p[0],b:p[1],rated:400,R:12,kind:'wind',grp:'m'+c.id,I:c.st.Iph||0}).filter(Boolean)});
D('lamp',{name:'Ampul (aydınlatma)',prefix:'E',place:'field',terms:['L','N'],props:{W:100},spec:c=>`${c.props.W} W, E27`,
  loads:c=>c.props.fault==='lamp'?[]:[{a:'L',b:'N',rated:230,I:c.props.W/230,R:230*230/c.props.W,P:c.props.W,kind:'lamp'}]});
D('socket',{name:'Topraklı priz',prefix:'XS',place:'field',terms:['L','N','PE'],props:{plug:'none'},spec:()=>'16 A, 230 V, topraklı',
  conduct:c=>c.props.plug==='short'?[['L','N']]:[],
  loads:c=>{const a=[]; if(c.props.plug==='heater'||c.props.plug==='leaky') a.push({a:'L',b:'N',rated:230,I:2000/230,R:26.5,P:2000,kind:'heater'}); if(c.props.plug==='leaky') a.push({a:'L',b:'PE',rated:230,I:0.06,R:3800,kind:'leak'}); return a;}});
D('switch1',{name:'Anahtar (adi)',prefix:'S',place:'field',terms:['L','L1'],props:{on:false},spec:()=>'10 A, sıva altı',conduct:c=>c.props.on?[['L','L1']]:[]});
D('vavien',{name:'Vavien anahtar',prefix:'S',place:'field',terms:['C','L1','L2'],props:{pos:1},spec:()=>'10 A, komütatör',conduct:c=>c.props.pos===1?[['C','L1']]:[['C','L2']]});
D('bell',{name:'Zil',prefix:'HA',place:'field',terms:['1','2'],props:{},spec:()=>'230 V',loads:c=>[{a:'1',b:'2',rated:230,I:0.08,R:2900,kind:'bell'}]});
D('bellBtn',{name:'Zil butonu',prefix:'S',place:'field',terms:['1','2'],props:{},spec:()=>'10 A, NA',conduct:c=>c.st.pressed?[['1','2']]:[]});

export const LIB:any=[
  ['Besleme ve koruma',[['feed'],['mcb1',{In:10}],['mcb1',{In:16}],['mcb2',{In:16}],['mcb3',{In:16}],['mcb3',{In:25}],['rcd2'],['rcd4'],['mpcb'],['meter']]],
  ['Kumanda',[['contactor'],['contactor',{coil:400}],['thermal'],['timer']]],
  ['Klemens',[['term'],['termN'],['termPE']]],
  ['Kapak: buton ve lamba',[['btnStart'],['btnStop'],['estop'],['selector'],['plamp',{color:'g',label:'ÇALIŞIYOR'}],['plamp',{color:'r',label:'ARIZA'}],['plamp',{color:'y',label:'UYARI'}],['plamp',{color:'w',label:'ENERJİ'}]]],
  ['Saha ve yükler',[['motor'],['motor',{kW:5.5,In:11}],['lamp'],['socket'],['switch1'],['vavien'],['bell'],['bellBtn']]],
  ['Sürücü',[['vfd']]],
];
export function libLabel(t,p:any={}){ const d=DEFS[t];
  if(t==='mcb1'||t==='mcb2'||t==='mcb3') return [d.name, 'C'+(p.In||d.props.In)];
  if(t==='contactor') return [d.name, (p.coil||230)+' V'];
  if(t==='plamp') return [d.name, {g:'yeşil',r:'kırmızı',y:'sarı',w:'beyaz'}[p.color]];
  if(t==='motor') return [d.name, (p.kW||1.5)+' kW'];
  return [d.name,''];
}
export function termsOf(c){ const d=DEFS[c.type]; return d.terms||[...d.top,...d.bottom]; }
export const tLabel=t=>t==='N1'||t==='N2'?'N':t;

