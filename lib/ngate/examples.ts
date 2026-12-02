// nGATE 3D · NETKON
import { ctx, byId, newProject } from './context';

export function makeExamples(addComp:any){
/* ================= examples ================= */
function W(a,ta,b,tb,color,cs){ ctx.P.wires.push({id:ctx.P.nid++,a:{c:a.id,t:ta},b:{c:b.id,t:tb},color,cs}); }
const R=(rail,slot)=>({kind:'rail',rail,slot}), Dc=cell=>({kind:'door',cell}), Fs=slot=>({kind:'field',slot});
function motorDelta(M){ W(M,'W2',M,'U1','siyah',2.5); W(M,'U2',M,'V1','siyah',2.5); W(M,'V2',M,'W1','siyah',2.5); }
function motorPower(X0,Q1,K1,F1,M1,cs=2.5){ W(X0,'L1',Q1,'1','kahve',cs); W(X0,'L2',Q1,'3','siyah',cs); W(X0,'L3',Q1,'5','gri',cs);
  W(Q1,'2',K1,'1','kahve',cs); W(Q1,'4',K1,'3','siyah',cs); W(Q1,'6',K1,'5','gri',cs);
  W(K1,'2',F1,'1','kahve',cs); W(K1,'4',F1,'3','siyah',cs); W(K1,'6',F1,'5','gri',cs);
  W(F1,'2',M1,'U1','kahve',cs); W(F1,'4',M1,'V1','siyah',cs); W(F1,'6',M1,'W1','gri',cs); }
const EXAMPLES=[
 {name:'Motor start-stop',desc:'Direkt yol verme: otomat, kontaktör, termik, mühürleme ve sinyal lambaları.',build(){
   const X0=addComp('feed',R(0,0),{},'X0'), Q1=addComp('mcb3',R(0,7),{In:16},'Q1'), F2=addComp('mcb1',R(0,15),{In:6},'F2'), X1=addComp('termN',R(0,19),{},'X1'), X2=addComp('termPE',R(0,20),{},'X2');
   const K1=addComp('contactor',R(1,7),{},'K1'), F1=addComp('thermal',R(2,7),{Ir:3.5},'F1');
   const S0=addComp('btnStop',Dc(9),{},'S0'), S1=addComp('btnStart',Dc(10),{},'S1'), H1=addComp('plamp',Dc(5),{color:'g',label:'ÇALIŞIYOR'},'H1'), H2=addComp('plamp',Dc(6),{color:'r',label:'TERMİK'},'H2');
   const M1=addComp('motor',Fs(0),{kW:1.5,In:3.4},'M1');
   motorPower(X0,Q1,K1,F1,M1); motorDelta(M1);
   W(X0,'PE',X2,'1','sy',2.5); W(X2,'2',M1,'PE','sy',2.5); W(X0,'N',X1,'1','mavi',1.5);
   W(Q1,'2',F2,'1','kahve',1.5); W(F2,'2',F1,'95','kirmizi',1); W(F1,'96',S0,'11','kirmizi',1); W(S0,'12',S1,'13','kirmizi',1);
   W(S1,'14',K1,'A1','kirmizi',1); W(S1,'13',K1,'13','kirmizi',1); W(K1,'14',K1,'A1','kirmizi',1);
   W(K1,'A2',X1,'2','mavi',1); W(S1,'14',H1,'X1','kirmizi',1); W(H1,'X2',X1,'2','mavi',1);
   W(F2,'2',F1,'97','kirmizi',1); W(F1,'98',H2,'X1','kirmizi',1); W(H2,'X2',K1,'A2','mavi',1);
 }},
 {name:'İleri-geri (yön değiştirme)',desc:'İki kontaktör, elektriksel kilitleme, faz sırası değişimi.',build(){
   const X0=addComp('feed',R(0,0),{},'X0'), F2=addComp('mcb1',R(0,6),{In:6},'F2'), Q1=addComp('mcb3',R(0,9),{In:16},'Q1'), X1=addComp('termN',R(0,17),{},'X1'), X2=addComp('termPE',R(0,18),{},'X2');
   const K1=addComp('contactor',R(1,4),{},'K1'), K2=addComp('contactor',R(1,12),{},'K2'), F1=addComp('thermal',R(2,8),{Ir:3.5},'F1');
   const S0=addComp('btnStop',Dc(8),{},'S0'), S1=addComp('btnStart',Dc(9),{label:'İLERİ'},'S1'), S2=addComp('btnStart',Dc(10),{label:'GERİ'},'S2'), H1=addComp('plamp',Dc(5),{color:'g',label:'İLERİ'},'H1'), H2=addComp('plamp',Dc(6),{color:'y',label:'GERİ'},'H2');
   const M1=addComp('motor',Fs(0),{},'M1');
   W(X0,'L1',Q1,'1','kahve',2.5); W(X0,'L2',Q1,'3','siyah',2.5); W(X0,'L3',Q1,'5','gri',2.5); W(X0,'L1',F2,'1','kahve',1);
   W(Q1,'2',K1,'1','kahve',2.5); W(Q1,'4',K1,'3','siyah',2.5); W(Q1,'6',K1,'5','gri',2.5);
   W(K1,'1',K2,'1','kahve',2.5); W(K1,'3',K2,'3','siyah',2.5); W(K1,'5',K2,'5','gri',2.5);
   W(K1,'2',F1,'1','kahve',2.5); W(K1,'4',F1,'3','siyah',2.5); W(K1,'6',F1,'5','gri',2.5);
   W(K2,'2',F1,'5','gri',2.5); W(K2,'4',F1,'3','siyah',2.5); W(K2,'6',F1,'1','kahve',2.5);
   W(F1,'2',M1,'U1','kahve',2.5); W(F1,'4',M1,'V1','siyah',2.5); W(F1,'6',M1,'W1','gri',2.5); motorDelta(M1);
   W(X0,'PE',X2,'1','sy',2.5); W(X2,'2',M1,'PE','sy',2.5); W(X0,'N',X1,'1','mavi',1.5);
   W(F2,'2',F1,'95','kirmizi',1); W(F1,'96',S0,'11','kirmizi',1); W(S0,'12',S1,'13','kirmizi',1); W(S0,'12',S2,'13','kirmizi',1);
   W(S1,'14',K2,'21','kirmizi',1); W(K2,'22',K1,'A1','kirmizi',1); W(S1,'13',K1,'13','kirmizi',1); W(K1,'14',S1,'14','kirmizi',1);
   W(S2,'14',K1,'21','kirmizi',1); W(K1,'22',K2,'A1','kirmizi',1); W(S2,'13',K2,'13','kirmizi',1); W(K2,'14',S2,'14','kirmizi',1);
   W(K1,'A2',X1,'2','mavi',1); W(K2,'A2',K1,'A2','mavi',1);
   W(K1,'A1',H1,'X1','kirmizi',1); W(H1,'X2',X1,'2','mavi',1); W(K2,'A1',H2,'X1','kirmizi',1); W(H2,'X2',K2,'A2','mavi',1);
 }},
 {name:'Yıldız-üçgen yol verme',desc:'K1 ana, K2 yıldız, K3 üçgen kontaktör ve zaman rölesi ile otomatik geçiş.',build(){
   const X0=addComp('feed',R(0,0),{},'X0'), Q1=addComp('mcb3',R(0,6),{In:25},'Q1'), F2=addComp('mcb1',R(0,13),{In:6},'F2'), X1=addComp('termN',R(0,17),{},'X1'), X2=addComp('termPE',R(0,18),{},'X2');
   const K1=addComp('contactor',R(1,1),{},'K1'), K3=addComp('contactor',R(1,8),{},'K3'), K2=addComp('contactor',R(1,15),{},'K2'), KT=addComp('timer',R(1,22),{t:5},'KT1'), F1=addComp('thermal',R(2,1),{Ir:11},'F1');
   const S0=addComp('btnStop',Dc(9),{},'S0'), S1=addComp('btnStart',Dc(10),{},'S1'), H1=addComp('plamp',Dc(5),{color:'g',label:'ÇALIŞIYOR'},'H1'), H2=addComp('plamp',Dc(6),{color:'r',label:'TERMİK'},'H2');
   const M1=addComp('motor',Fs(0),{kW:5.5,In:11},'M1');
   motorPower(X0,Q1,K1,F1,M1,4);
   W(F1,'2',K3,'1','kahve',4); W(F1,'4',K3,'3','siyah',4); W(F1,'6',K3,'5','gri',4);
   W(K3,'2',M1,'W2','kahve',4); W(K3,'4',M1,'U2','siyah',4); W(K3,'6',M1,'V2','gri',4);
   W(K3,'2',K2,'1','kahve',4); W(K3,'4',K2,'3','siyah',4); W(K3,'6',K2,'5','gri',4);
   W(K2,'2',K2,'4','siyah',4); W(K2,'4',K2,'6','siyah',4);
   W(X0,'PE',X2,'1','sy',4); W(X2,'2',M1,'PE','sy',4); W(X0,'N',X1,'1','mavi',1.5);
   W(X0,'L1',F2,'1','kahve',1); W(F2,'2',F1,'95','kirmizi',1); W(F1,'96',S0,'11','kirmizi',1); W(S0,'12',S1,'13','kirmizi',1);
   W(S1,'14',K1,'A1','kirmizi',1); W(S1,'13',K1,'13','kirmizi',1); W(K1,'14',S1,'14','kirmizi',1);
   W(K1,'A1',KT,'A1','kirmizi',1); W(KT,'A1',KT,'15','kirmizi',1);
   W(KT,'16',K3,'21','kirmizi',1); W(K3,'22',K2,'A1','kirmizi',1);
   W(KT,'18',K2,'21','kirmizi',1); W(K2,'22',K3,'A1','kirmizi',1);
   W(K1,'A2',X1,'2','mavi',1); W(K2,'A2',K1,'A2','mavi',1); W(K3,'A2',K2,'A2','mavi',1); W(KT,'A2',K3,'A2','mavi',1);
   W(KT,'15',H1,'X1','kirmizi',1); W(H1,'X2',X1,'2','mavi',1);
   W(F2,'2',F1,'97','kirmizi',1); W(F1,'98',H2,'X1','kirmizi',1); W(H2,'X2',X1,'1','mavi',1);
 }},
 {name:'Daire tesisatı',desc:'Sayaç, kaçak akım rölesi, aydınlatma, priz, vavien ve zil devreleri.',build(){
   const X0=addComp('feed',R(0,0),{},'X0'), P1=addComp('meter',R(0,6),{},'P1'), F0=addComp('rcd2',R(0,11),{In:40,Idn:30},'F0');
   const F1=addComp('mcb1',R(0,16),{In:10},'F1'), F2=addComp('mcb1',R(0,18),{In:16},'F2'), F3=addComp('mcb1',R(0,20),{In:10},'F3'), F4=addComp('mcb1',R(0,22),{In:6},'F4');
   const X1=addComp('termN',R(1,2),{},'X1'), X2=addComp('termN',R(1,3),{},'X2'), X3=addComp('termPE',R(1,5),{},'X3');
   const E1=addComp('lamp',Fs(0),{},'E1'), S1=addComp('switch1',Fs(1),{},'S1'), XS1=addComp('socket',Fs(2),{plug:'heater'},'XS1'), E2=addComp('lamp',Fs(3),{W:60},'E2'), S2=addComp('vavien',Fs(4),{},'S2'), S3=addComp('vavien',Fs(5),{},'S3'), HA=addComp('bell',Fs(6),{},'HA1'), S4=addComp('bellBtn',Fs(7),{},'S4');
   W(X0,'L1',P1,'1','kahve',4); W(X0,'N',P1,'N1','mavi',4); W(P1,'2',F0,'1','kahve',4); W(P1,'N2',F0,'N1','mavi',4);
   W(F0,'2',F1,'1','kahve',2.5); W(F1,'1',F2,'1','kahve',2.5); W(F2,'1',F3,'1','kahve',2.5); W(F3,'1',F4,'1','kahve',2.5);
   W(F0,'N2',X1,'1','mavi',2.5); W(X1,'1',X2,'1','mavi',2.5); W(X1,'2',E1,'N','mavi',1.5); W(X1,'2',XS1,'N','mavi',2.5); W(X2,'2',E2,'N','mavi',1.5); W(X2,'2',HA,'2','mavi',1.5);
   W(X0,'PE',X3,'1','sy',2.5); W(X3,'2',XS1,'PE','sy',2.5);
   W(F1,'2',S1,'L','kahve',1.5); W(S1,'L1',E1,'L','siyah',1.5);
   W(F2,'2',XS1,'L','kahve',2.5);
   W(F3,'2',S2,'C','kahve',1.5); W(S2,'L1',S3,'L1','siyah',1.5); W(S2,'L2',S3,'L2','gri',1.5); W(S3,'C',E2,'L','siyah',1.5);
   W(F4,'2',S4,'1','kahve',1.5); W(S4,'2',HA,'1','siyah',1.5);
 }},
 {name:'Sürücü ile hız kontrol',desc:'Motor sürücüsü, kapakta ileri/geri seçici, frekans ve rampa ayarı.',build(){
   const X0=addComp('feed',R(0,0),{},'X0'), Q1=addComp('mcb3',R(0,7),{In:16},'Q1'), X2=addComp('termPE',R(0,15),{},'X2'); const U1=addComp('vfd',R(1,8),{f:50,ramp:3},'U1');
   const S1=addComp('selector',Dc(9),{label:'İLERİ'},'S1'), S2=addComp('selector',Dc(10),{label:'GERİ'},'S2'); const M1=addComp('motor',Fs(0),{},'M1');
   W(X0,'L1',Q1,'1','kahve',2.5); W(X0,'L2',Q1,'3','siyah',2.5); W(X0,'L3',Q1,'5','gri',2.5);
   W(Q1,'2',U1,'L1','kahve',2.5); W(Q1,'4',U1,'L2','siyah',2.5); W(Q1,'6',U1,'L3','gri',2.5);
   W(X0,'PE',X2,'1','sy',2.5); W(X2,'2',U1,'PE','sy',2.5); W(X2,'2',M1,'PE','sy',2.5);
   W(U1,'U',M1,'U1','kahve',2.5); W(U1,'V',M1,'V1','siyah',2.5); W(U1,'W',M1,'W1','gri',2.5); motorDelta(M1);
   W(U1,'+24',S1,'13','lacivert',0.75); W(S1,'14',U1,'DI1','lacivert',0.75); W(U1,'+24',S2,'13','lacivert',0.75); W(S2,'14',U1,'DI2','lacivert',0.75);
 }},
];
return EXAMPLES;
}
