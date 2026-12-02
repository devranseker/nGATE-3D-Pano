// nGATE 3D · NETKON


export const ctx:any={P:null};
export const byId=(id:number):any=>ctx.P.comps.find((c:any)=>c.id===id);
export function newProject(name='Yeni pano'):any{ return {v:1,name,comps:[],wires:[],nid:1,power:false,readOnly:false}; }
