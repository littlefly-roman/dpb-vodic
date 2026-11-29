// Test: jazdy zadané kódmi zastávok. node tools/vyhybky-kody.js 039401,013904 013903,013002 ...
const fs=require("fs"),zlib=require("zlib"),iconv=require("iconv-lite");
const M=require("../js/funkcie/vyhybky-model.js");
const dd=fs.readdirSync("data").filter(x=>/^\d{8}$/.test(x)).sort().pop();
const zs={};iconv.decode(zlib.gunzipSync(fs.readFileSync("data/"+dd+"/STANICE.ZS.gz")),"cp1250").split("\n").forEach(l=>{const q=l.trim().split("\t");if(q.length>=4)zs[q[0].trim()]={n:q[1],kod:q[0].trim(),lon:+q[2].replace(",","."),lat:+q[3].replace(",",".")};});
const znam={};Object.values(zs).forEach(z=>znam[M.norm(z.n)]=1);
const sw=JSON.parse(fs.readFileSync("data/vyhybky.json","utf8")).vyhybky.map(M.parsuj).filter(Boolean);
process.argv.slice(2).forEach(a=>{const tr=M.vloz(a.split(",")).map(k=>zs[k]);const nm=tr.map(z=>z.n);
  console.log("\n"+tr.map(z=>z.kod+" "+z.n).join(" → "));
  const out=[];sw.forEach(s=>{const r=M.zhoda(s,nm,znam,tr);if(r.i!=null)out.push({s,r});});
  out.sort((x,y)=>x.r.i-y.r.i||M.dm(tr[x.r.i].lat,tr[x.r.i].lon,x.s.lat,x.s.lon)-M.dm(tr[y.r.i].lat,tr[y.r.i].lon,y.s.lat,y.s.lon));
  out.forEach((o,n)=>console.log(`  ${n+1}. za ${nm[o.r.i]} [${o.s.popis}] → smer ${o.r.vetva}`));
  if(!out.length)console.log("  (žiadne okno)");});
