import {writeFileSync,mkdirSync} from 'node:fs';
import {LEVEL_DATA as d} from '../src/level-data.js';
import {FURNITURE_MEASUREMENTS_CM,measurementFor} from '../src/furniture-measurements.js';
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;');
const r=(s,fill,stroke='none',extra='')=>`<rect x="${s.x}" y="${s.y}" width="${s.width}" height="${s.height}" fill="${fill}" stroke="${stroke}" ${extra}/>`;
const text=(x,y,s,size=12)=>`<text x="${x}" y="${y}" font-family="Arial,sans-serif" font-size="${size}" text-anchor="middle" fill="#243343">${esc(s)}</text>`;
function shape(e,fill){
 if(e.rect){
  const a=e.rect;
  if(e.outline==='triangle')return `<polygon points="${a.x},${a.y} ${a.x+a.width},${a.y} ${a.x+a.width/2},${a.y+a.height}" fill="${fill}" stroke="#516273"/>`;
  const mounted=['coat-hooks','towel-rail','drying-rack'].includes(e.kind);
  return (mounted?'':r(a,fill,'#516273',e.rotationDegrees?`transform="rotate(${e.rotationDegrees} ${a.x+a.width/2} ${a.y+a.height/2})"`:''))+fixtureDetail(e);
 }
 const a=e.circle||e.ellipse;
 const body=`<ellipse cx="${a.x}" cy="${a.y}" rx="${a.radius||a.radiusX}" ry="${a.radius||a.radiusY}" fill="${fill}" stroke="#516273"/>`;
 return body+(a.neckRadius?`<circle cx="${a.x}" cy="${a.y}" r="${a.neckRadius}" fill="none" stroke="#516273"/>`:'');
}
function fixtureDetail(e){
 const a=e.rect,w=a.width,h=a.height;
 const line=(x,y,xx,yy)=>`<path d="M${x},${y}L${xx},${yy}" fill="none"/>`;
 const box=(x,y,width,height,fill='none')=>r({x,y,width,height},fill,'#536879');
 const oval=(x,y,rx,ry)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#f1f6f8"/>`;
 let s='';
 if(e.kind==='toilet'){
  if(e.cistern==='north')s=box(w*.08,0,w*.84,h*.25,'#f1f6f8')+oval(w/2,h*.62,w*.4,h*.33)+oval(w/2,h*.62,w*.23,h*.18);
  else {const east=/^(lucy|master|bathroom)/.test(e.id);s=box(east?w*.76:0,h*.08,w*.24,h*.84,'#f1f6f8')+oval(east?w*.39:w*.61,h/2,w*.33,h*.4)+oval(east?w*.39:w*.61,h/2,w*.18,h*.23);}
 } else if(e.kind==='sink')s=oval(w/2,h/2,w*.34,h*.32)+line(w*.78,h*.35,w*.78,h*.65)+line(w*.78,h/2,w*.65,h/2);
 else if(e.kind==='shower')s=box(3,3,w-6,h-6)+line(3,3,w-3,h-3)+line(w-3,3,3,h-3)+oval(w/2,h/2,3,3);
 else if(e.kind==='bath')s=`<rect x="${w*.07}" y="${h*.12}" width="${w*.86}" height="${h*.76}" rx="${Math.min(w,h)*.28}" fill="#f1f6f8"/>`;
 else if(e.kind==='drying-rack'){s=box(2,2,w-4,h-4);for(let x=7;x<w-3;x+=7)s+=line(x,3,x,h-3);}
 else if(e.kind==='coat-hooks'){s=line(0,3,w,3);for(let x=6;x<w;x+=12)s+=line(x,3,x,h*.55)+`<path d="M${x},${h*.55}a3,3 0 0,0 6,0" fill="none"/>`;}
 else if(e.kind==='towel-rail'){s=line(2,0,2,h)+line(w-2,0,w-2,h);for(let y=5;y<h;y+=9)s+=line(2,y,w-2,y);}
 else if(e.kind==='counter'||e.kind==='cupboard'||e.builtIn){
  if(w>h){for(let x=38;x<w;x+=38)s+=line(x,2,x,h-2);}
  else {for(let y=38;y<h;y+=38)s+=line(2,y,w-2,y);}
  if(e.worktopFeature==='sink')s+=oval(w/2,h/2,Math.min(w*.22,14),Math.min(h*.22,14))+line(w*.5,h*.25,w*.5,h*.4);
  else if(e.worktopFeature==='hob'){
   const hw=Math.min(w-8,40),hh=Math.min(h-8,42),hx=(w-hw)/2,hy=(h-hh)/2;
   s+=box(hx,hy,hw,hh,'#2b343d');
   for(const x of [.27,.73])for(const y of [.27,.73])s+=`<circle cx="${hx+hw*x}" cy="${hy+hh*y}" r="${Math.min(hw,hh)*.16}" fill="none" stroke="#cad3da"/>`;
  }
 }
 return s?`<g transform="translate(${a.x} ${a.y})" stroke="#536879" stroke-width="1.5">${s}</g>`:'';
}
export function renderLayout({furniture=true,labels=true,architectureOnly=false}={}){
 const a=d.layers.architecture;let out=`<svg xmlns="http://www.w3.org/2000/svg" width="${d.world.width}" height="${d.world.height}" viewBox="0 0 ${d.world.width} ${d.world.height}"><rect width="100%" height="100%" fill="white"/>`;
 out+=`<title>House layout from floor_plan.pdf L(2-)003, with James's bedroom-door corrections; F01-F73 furniture</title>`;
 for(const f of [...a.floorZones,...a.floorTransitions])out+=r(f.rect,/bath|slate/.test(f.material)?'#d8e7e8':f.material==='carpet'?'#f1e9dc':'#f6f2e9');
 for(const w of a.wallSegments)out+=r(w.rect,'#343e49');
 for(const w of a.windows)out+=r(w.rect,'#9fd6eb','#246c8c');
 for(const door of a.doors){out+=r(door.portal,'white','#337fa3');out+=`<circle cx="${door.hinge.x}" cy="${door.hinge.y}" r="3" fill="#337fa3"/>`;}
 const layer=e=>e.kind==='rug'?-2:e.kind==='shower'?-1:0;
 const entities=[...d.layers.fixedFixtures,...d.layers.furniture].filter(e=>e.visible!==false&&(!architectureOnly||!e.planId)).sort((a,b)=>layer(a)-layer(b));
 for(const e of entities){if(!furniture&&e.planId)continue;out+=shape(e,e.areaOnly?'#f3eddf':e.kind==='rug'?'#ddd1c9':e.planId?'#d5b98b':e.kind==='stairs'?'#c6ced5':'#eef3f5');
 if(e.kind==='stairs'){const depth=e.flightDepthCm*.75,inset=(e.rect.height-depth)/2;for(let i=1;i<12;i++)out+=`<path d="M${e.rect.x+i*e.rect.width/12},${e.rect.y+inset}v${depth}" stroke="#6b7988"/>`;}
 if(labels&&e.planId){const b=e.rect||e.circle||e.ellipse,c={x:b.x+(e.rect?b.width/2:0),y:b.y+(e.rect?b.height/2:0)};out+=`<circle cx="${c.x}" cy="${c.y}" r="12" fill="white" stroke="#263b50"/>`+text(c.x,c.y+3.5,e.planId,10);}}
 if(labels){for(const f of a.floorZones)out+=text(f.rect.x+f.rect.width/2,f.rect.y+17,f.label,10);}
 return (out+'</svg>').replaceAll('><','>\n<');
}
mkdirSync('output/architecture',{recursive:true});
writeFileSync('level_layout_draft.svg',renderLayout());
writeFileSync('output/architecture/architecture.svg',renderLayout({architectureOnly:true}));
writeFileSync('output/architecture/furniture-no-labels.svg',renderLayout({labels:false}));
writeFileSync('output/architecture/current-layout.json',JSON.stringify(d,null,2));
writeFileSync('output/architecture/measurements.json',JSON.stringify(Object.fromEntries(Object.keys(FURNITURE_MEASUREMENTS_CM).map(id=>[FURNITURE_MEASUREMENTS_CM[id].planId,measurementFor(id)])),null,2));
console.log('Rendered source-backed architecture and furniture plans.');
