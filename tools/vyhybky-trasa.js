// Simulácia jazdy: node tools/vyhybky-trasa.js <linka> <zastávka od> <zastávka do>  – kde sa ukážu okná výhybiek
const fs=require("fs"),zlib=require("zlib"),path=require("path"),iconv=require("iconv-lite");
const M=require("../js/funkcie/vyhybky-model.js");
const [,, L, od, doo]=process.argv;
const dd=fs.readdirSync("data").filter(x=>/^\d{8}$/.test(x)).sort().pop();
const rd=f=>zlib.gunzipSync(fs.readFileSync(path.join("data",dd,f)));
const zs={};iconv.decode(rd("STANICE.ZS.gz"),"cp1250").split("\n").forEach(l=>{const q=l.trim().split("\t");if(q.length>=4)zs[q[0].trim()]={n:q[1],lon:+q[2].replace(",","."),lat:+q[3].replace(",",".")};});
const znam={};Object.values(zs).forEach(z=>znam[M.norm(z.n)]=1);
const sw=JSON.parse(fs.readFileSync("data/vyhybky.json","utf8")).vyhybky.map(M.parsuj).filter(Boolean);
let best=null,cur=null,trips=[];
iconv.decode(rd(L+".JR.gz"),"cp1250").split("\n").forEach(l=>{if(/^L\d/.test(l)){cur=[];trips.push(cur);}else if(cur&&/^\s\d{6}/.test(l)){const k=l.trim().split("\t")[0];if(zs[k])cur.push(k);}});
for(const t of trips){const n=t.map(k=>M.norm(zs[k].n));const a=n.indexOf(M.norm(od)),b=n.lastIndexOf(M.norm(doo));if(a>=0&&b>a&&(!best||t.length>best.length))best=t.slice(a,b+1);}
if(process.env.KODY)best=M.vloz(process.env.KODY.split(","));
if(!best){console.log("jazda nenájdená");process.exit();}
const names=best.map(k=>zs[k].n);console.log("Trasa:",names.join(" → "));
// okná, ktoré by jazda dostala
const okna=[];sw.forEach(s=>{const r=M.zhoda(s,names,znam,best.map(k=>zs[k]),process.env.KOLAJ||null);if(r.i!=null)okna.push({s,r});});
okna.sort((a,b)=>a.r.i-b.r.i||M.dm(zs[best[a.r.i]].lat,zs[best[a.r.i]].lon,a.s.lat,a.s.lon)-M.dm(zs[best[b.r.i]].lat,zs[best[b.r.i]].lon,b.s.lat,b.s.lon));
okna.forEach((o,k)=>{o.pozadu=null;if(k>0&&M.dm(okna[k-1].s.lat,okna[k-1].s.lon,o.s.lat,o.s.lon)<=150)o.pozadu=k-1;});
// GPS stopa: po zastávkach, medzi nimi odbočka cez výhybky v poradí (podľa vzdialenosti od zastávky S)
const pts=[];best.forEach((k,i)=>{pts.push({lat:zs[k].lat,lon:zs[k].lon,zast:i});
  okna.filter(o=>o.r.i===i).sort((a,b)=>M.dm(zs[k].lat,zs[k].lon,a.s.lat,a.s.lon)-M.dm(zs[k].lat,zs[k].lon,b.s.lat,b.s.lon)).forEach(o=>pts.push({lat:o.s.lat,lon:o.s.lon,vyh:o}));});
const st=okna.map(()=>({})),shown=[];let ujdene=0;
for(let i=0;i<pts.length-1;i++){const A=pts[i],B=pts[i+1],d=M.dm(A.lat,A.lon,B.lat,B.lon),n=Math.max(1,Math.ceil(d/8));
  for(let j=0;j<=n;j++){const la=A.lat+(B.lat-A.lat)*j/n,lo=A.lon+(B.lon-A.lon)*j/n;
    okna.forEach((o,k)=>{if(shown.includes(k))return;const S=zs[best[o.r.i]];
      if((o.pozadu!=null&&shown.includes(o.pozadu))||(o.pozadu==null||true)&&M.krok(st[k],{lat:S.lat,lon:S.lon,p1:o.r.i>0?{lat:zs[best[o.r.i-1]].lat,lon:zs[best[o.r.i-1]].lon}:null},o.s,la,lo)){shown.push(k);
        const last=pts.slice(0,i+1).reverse().find(p=>p.zast!=null);
        console.log(`\nOKNO ${shown.length}: Výhybka za zastávkou ${o.r.nepriamy?names[o.r.i]:o.s.zast.replace(/^obratisko /i,"")} — Nastav cestu: smer ${o.r.vetva}.\n   ukáže sa ${Math.round(M.dm(la,lo,o.s.lat,o.s.lon))} m pred výhybkou, ${Math.round(M.dm(la,lo,S.lat,S.lon))} m od zastávky ${S.n}; práve medzi zastávkami ${names[last.zast]} → ${names[Math.min(last.zast+1,names.length-1)]}`);}});}}
console.log("\nVýhybky na trase spolu:",okna.length,"| okien ukázaných:",shown.length);
