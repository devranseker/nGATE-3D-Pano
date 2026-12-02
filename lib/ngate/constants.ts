// nGATE 3D · NETKON


export const HS=0.9, RAILS=[24,8,-8,-24], DUCTS=[33,16,0,-16,-33], RX0=-23.4, NSLOT=52, SIDE=27, RAILZ=1.2;
export const FIELD=[[44,22],[62,22],[44,4],[62,4],[44,-14],[62,-14],[44,-32],[62,-32]];
export const DOOR=[]; for(let r=0;r<5;r++) for(let k=0;k<4;k++) DOOR.push([-21+k*14, 27-r*13]);
export const COLORS:any={kahve:{n:'Kahverengi',h:'#7b4a25'},siyah:{n:'Siyah',h:'#2a2c30'},gri:{n:'Gri',h:'#8d9298'},mavi:{n:'Mavi',h:'#2563c9'},sy:{n:'Sarı-yeşil',h:'#3aa346',s:'#e8cf2a'},kirmizi:{n:'Kırmızı',h:'#c93a32'},beyaz:{n:'Beyaz',h:'#e9e9e4'},lacivert:{n:'Lacivert (DC)',h:'#24357f'}};
export const SECTIONS=[0.75,1,1.5,2.5,4,6];
export const SEC_MAX={0.75:6,1:10,1.5:16,2.5:20,4:25,6:32};
export const COARSE=typeof window!=='undefined'&&window.matchMedia('(pointer:coarse)').matches;

