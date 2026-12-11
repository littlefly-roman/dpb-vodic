const fs=require("fs"),zl=require("zlib");global.window={};
const vm=require("vm");vm.createContext(global);for(const f of ["js/data/kolaje_cp.js","js/data/kolaj_data.js"]) vm.runInContext(fs.readFileSync(f,"utf8"),global);
const iconv=require("iconv-lite");
const g=(p)=>zl.gunzipSync(fs.readFileSync("data/20261213/"+p)).toString("latin1");
const stanice={};iconv.decode(zl.gunzipSync(fs.readFileSync("data/20261213/STANICE.ZS.gz")),"windows-1250").split("\n").forEach(l=>{const p=l.trim().split("\t");if(p.length>1)stanice[p[0].trim()]=p[1].trim()});
const P=require("fs").readFileSync("js/data/grafikon-parsery.js","utf8");
const ex=new Function("window",P+";return window.GrafikonParsery||null")(global.window)||{};
const typ={1:1,2:2,3:3,4:4}, kod={1:"PD",2:"SN",3:"SN",4:"PDL"};
const res={};let tot=0,hit=0,nohit=0;
const cp=window.KOLAJE_CP["20261213"];
const poctyOcak={},poctyNaj={};
for(const linka of [1,3,4,9]){
  const jr=g(linka+".JR.gz");
  const kody=[...new Set(jr.split("\n").filter(l=>l.startsWith("#")).map(l=>l.trim()))];
  for(const oc of kody){ // #LLLKKT
    const m=/^#(\d{3})(\d{2})(\d)$/.exec(oc); if(!m||+m[1]!==linka) continue;
    const poradie=+m[2], t=+m[3]; const rez=kod[t]; if(!rez||t===2) continue;
    const sp=ex.parseSpoje(ex.extractObeh(jr,oc));
    for(const s of sp){ if(s.zastavky.length<2) continue;
      const nazov=stanice[s.zastavky[s.zastavky.length-1].kod]||"?";
      const prva=s.zastavky[0]; const cas=prva.time.substring(0,5);
      const r=window.getKolajInfo(linka,poradie,t,nazov,cas,stanice[prva.kod]||"","2026-12-14",s.zastavky.slice(0,-1).map(q=>String(q.time).substring(0,5)));
      const k=rez+"|"+linka+"|"+nazov; res[k]=res[k]||{};res[k][r]=(res[k][r]||0)+1;
    }
  }
}
// pokrytie: koľko odchodov z PDF sa našlo
let ocak=0;for(const rez in cp)for(const l in cp[rez])for(const t in cp[rez][l])for(const p in cp[rez][l][t])ocak+=cp[rez][l][t][p].length;
let naj=0;for(const k in res)for(const r in res[k])if(r!=="null"&&r!=="undefined")naj+=res[k][r];
console.log("v PDF odchodov s koľajou:",ocak,"| nájdených v JR spojoch:",naj);
for(const k of Object.keys(res).sort())console.log(k,JSON.stringify(res[k]));
// zhoda opačne: odchody z PDF bez JR spoja
const trips={};
for(const linka of [1,3,4,9]){const jr=g(linka+".JR.gz");
 for(const oc of [...new Set(jr.split("\n").filter(l=>l.startsWith("#")).map(l=>l.trim()))]){
  const m=/^#(\d{3})(\d{2})(\d)$/.exec(oc); if(!m||+m[1]!==linka||+m[3]===2) continue; const rez=kod[+m[3]];
  for(const s of ex.parseSpoje(ex.extractObeh(jr,oc))){ if(s.zastavky.length<2)continue;
   const nz=stanice[s.zastavky[s.zastavky.length-1].kod]||"?";
   const kk=rez+"|"+linka+"|"+(+m[2]);trips[kk]=trips[kk]||[];s.zastavky.slice(0,-1).forEach(q=>trips[kk].push([String(q.time).substring(0,5),nz]));}}}
const sec=t=>{const p=t.split(":");return +p[0]*3600+ +p[1]*60};
const miss={};let nm=0;
for(const rez in cp)for(const l in cp[rez])for(const kon in cp[rez][l])for(const p in cp[rez][l][kon])for(const [t,k] of cp[rez][l][kon][p]){
  const ok=(trips[rez+"|"+l+"|"+p]||[]).some(([c,n])=>n.toLowerCase().includes(kon.toLowerCase())&&Math.abs(sec(c)-sec(t))<=90);
  if(!ok){nm++;const key=rez+"|"+l+"|"+kon;(miss[key]=miss[key]||[]).push(p+"@"+t);}}
console.log("bez JR spoja:",nm);for(const k in miss)console.log(k,miss[k].length,miss[k].slice(0,6).join(" "));
