// Skupiny výhybiek za sebou (bez obsluhovanej zastávky medzi nimi) = jedno okno. node tools/vyhybky-skupiny.js linka od do
const fs=require("fs"),zlib=require("zlib"),path=require("path"),iconv=require("iconv-lite");
const M=require("../js/funkcie/vyhybky-model.js");
const [,, L, od, doo]=process.argv;
const dd=fs.readdirSync("data").filter(x=>/^\d{8}$/.test(x)).sort().pop();
const rd=f=>zlib.gunzipSync(fs.readFileSync(path.join("data",dd,f)));
const zs={};iconv.decode(rd("STANICE.ZS.gz"),"cp1250").split("\n").forEach(l=>{const q=l.trim().split("\t");if(q.length>=4)zs[q[0].trim()]={n:q[1],kod:q[0].trim(),lon:+q[2].replace(",","."),lat:+q[3].replace(",",".")};});
const znam={};Object.values(zs).forEach(z=>znam[M.norm(z.n)]=1);
const cis=JSON.parse(fs.readFileSync("data/vyhybky-cisla.json","utf8"));
const sw=JSON.parse(fs.readFileSync("data/vyhybky.json","utf8")).vyhybky.map((v,i)=>{const q=M.parsuj(v);if(q)q.cislo=cis[i+1]||"";return q;}).filter(Boolean);
let best=null,c=null;const trips=[];
iconv.decode(rd(L+".JR.gz"),"cp1250").split("\n").forEach(l=>{if(/^L\d/.test(l)){c=[];trips.push(c);}else if(c&&/^\s\d{6}/.test(l)){const k=l.trim().split("\t")[0];if(zs[k])c.push(k);}});
for(const t of trips){const n=t.map(k=>M.norm(zs[k].n));const a=n.indexOf(M.norm(od)),b=n.lastIndexOf(M.norm(doo));if(a>=0&&b>a&&(!best||t.length>best.length))best=t.slice(a,b+1);}
const orig=new Set(best);const kody=M.vloz(best),tr=kody.map(k=>zs[k]),nm=tr.map(z=>z.n),virt=kody.map(k=>!orig.has(k));
const ok=[];sw.forEach(s=>{const r=M.zhoda(s,nm,znam,tr);if(r.i!=null)ok.push({s,r,d:M.dm(tr[r.i].lat,tr[r.i].lon,s.lat,s.lon)});});
ok.sort((a,b)=>a.r.i-b.r.i||a.d-b.d);
const grp=[];ok.forEach(o=>{const g=grp[grp.length-1];let spolu=false;
  if(g){const p=g[g.length-1];spolu=o.r.i===p.r.i;if(!spolu){spolu=true;for(let q=p.r.i+1;q<=o.r.i;q++)if(!virt[q])spolu=false;}}
  if(spolu)g.push(o);else grp.push([o]);});
console.log(nm.join(" → ")+"\n");grp.forEach((g,n)=>{console.log("OKNO "+(n+1)+(g.length>1?" ("+g.length+" výhybky)":""));g.forEach(o=>console.log("   "+(o.s.cislo?"výhybka č. "+o.s.cislo+" · ":"")+"za "+(o.r.nepriamy?nm[o.r.i]:o.s.zast.replace(/^obratisko /i,""))+": smer "+M.smerText(o.r.vetva)));});
