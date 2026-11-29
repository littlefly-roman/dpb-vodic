// Všetky jazdy liniek (podľa kódov zastávok, unikátne trasy): okná výhybiek. node tools/vyhybky-vsetko.js [linky]
const fs=require("fs"),zlib=require("zlib"),path=require("path"),iconv=require("iconv-lite");
const M=require("../js/funkcie/vyhybky-model.js");
const dd=fs.readdirSync("data").filter(x=>/^\d{8}$/.test(x)).sort().pop();
const rd=f=>zlib.gunzipSync(fs.readFileSync(path.join("data",dd,f)));
const zs={};iconv.decode(rd("STANICE.ZS.gz"),"cp1250").split("\n").forEach(l=>{const q=l.trim().split("\t");if(q.length>=4)zs[q[0].trim()]={n:q[1],kod:q[0].trim(),lon:+q[2].replace(",","."),lat:+q[3].replace(",",".")};});
const znam={};Object.values(zs).forEach(z=>znam[M.norm(z.n)]=1);
const sw=JSON.parse(fs.readFileSync("data/vyhybky.json","utf8")).vyhybky.map(M.parsuj).filter(Boolean);
const linky=(process.argv[2]||"1,3,4,9").split(",");
const pouzite={};const vys=[];
for(const L of linky){let t;try{t=iconv.decode(rd(L+".JR.gz"),"cp1250");}catch(e){continue;}
  const trasy={};let c=null;const fin=()=>{if(c&&c.length>1){const k=M.vloz(c).join(",");trasy[k]=(trasy[k]||0)+1;}};
  t.split("\n").forEach(l=>{if(/^L\d/.test(l)){fin();c=[];}else if(c&&/^\s\d{6}/.test(l)){const k=l.trim().split("\t")[0];if(zs[k])c.push(k);}});fin();
  for(const [k,n] of Object.entries(trasy)){const kody=k.split(","),tr=kody.map(x=>zs[x]),nm=tr.map(z=>z.n);
    const okna=[];sw.forEach(s=>{const r=M.zhoda(s,nm,znam,tr,null);if(r.i!=null){okna.push({s,r,d:M.dm(tr[r.i].lat,tr[r.i].lon,s.lat,s.lon)});pouzite[s.popis]=1;}});
    okna.sort((a,b)=>a.r.i-b.r.i||a.d-b.d);
    vys.push({L,n,od:nm[0],do:nm[nm.length-1],kody,okna:okna.map(o=>`za ${o.r.nepriamy?nm[o.r.i]:o.s.zast.replace(/^obratisko /i,"")} → ${o.r.vetva}  [${Math.round(o.d)} m od zastávky]`)});}}
vys.sort((a,b)=>a.L.localeCompare(b.L)||b.n-a.n);
for(const v of vys)console.log(`L${v.L} ${v.od} → ${v.do} (${v.n}x, ${v.kody.length} zast.)\n   ${v.okna.length?v.okna.join("\n   "):"(bez okien)"}`);
console.log("\nVýhybky, ktoré nepasujú na žiadnu jazdu:");sw.forEach(s=>{if(!pouzite[s.popis])console.log("  -",s.popis);});
