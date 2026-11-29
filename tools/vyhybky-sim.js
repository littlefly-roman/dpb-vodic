// Pokrytie: ktoré výhybky sa dajú priradiť k jazdám liniek 1-4 (štandardný grafikon). node tools/vyhybky-sim.js [dátum]
const fs=require("fs"),zlib=require("zlib"),path=require("path"),iconv=require("iconv-lite");
const M=require("../js/funkcie/vyhybky-model.js");
const dd=process.argv[2]||fs.readdirSync("data").filter(x=>/^\d{8}$/.test(x)).sort().pop();
const rd=f=>zlib.gunzipSync(fs.readFileSync(path.join("data",dd,f)));
const zs={};iconv.decode(rd("STANICE.ZS.gz"),"cp1250").split("\n").forEach(l=>{const q=l.trim().split("\t");if(q.length>=4)zs[q[0].trim()]={n:q[1],lon:+q[2].replace(",","."),lat:+q[3].replace(",",".")};});
const znam={};Object.values(zs).forEach(z=>znam[M.norm(z.n)]=1);
const sw=JSON.parse(fs.readFileSync("data/vyhybky.json","utf8")).vyhybky.map(M.parsuj).filter(Boolean);
const res={};sw.forEach(s=>res[s.popis]={ok:{},chyby:{}});
const trasy=new Set();
for(const L of [1,2,3,4]){let t;try{t=iconv.decode(rd(L+".JR.gz"),"cp1250");}catch(e){continue;}
  let cur=null;t.split("\n").forEach(l=>{ if(/^L\d/.test(l)){cur=[];trasy.add(cur);cur.L=L;} else if(cur&&/^\s\d{6}/.test(l)){const k=l.trim().split("\t")[0];if(zs[k])cur.push(zs[k].n);} });}
let n=0;trasy.forEach(tr=>{ if(tr.length<2)return;n++; sw.forEach(s=>{const r=M.zhoda(s,tr,znam);
  if(r.vetva)res[s.popis].ok[r.vetva]=(res[s.popis].ok[r.vetva]||0)+1; else if(r.chyba!=="zastávka nie je v trase")res[s.popis].chyby[r.chyba]=(res[s.popis].chyby[r.chyba]||0)+1;});});
console.log("grafikon",dd,"jazd",n);
for(const s of sw){const r=res[s.popis];console.log((Object.keys(r.ok).length?"OK  ":"--  ")+s.popis+"\n     "+JSON.stringify(r.ok)+(Object.keys(r.chyby).length?"  chyby:"+JSON.stringify(r.chyby):""));}
