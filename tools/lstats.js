const {chromium}=require('playwright');const path=require('path');
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+path.resolve(__dirname,'../index.html'));await p.waitForTimeout(400);
const o=await p.evaluate(()=>{const c=CT.get('re');let s='';for(const l of c.lectures){s+='L'+l.n+'\n';(l.tables||[]).forEach((t,i)=>s+=`  T${i} ${t.title} || ${t.src||''}\n`);(l.charts||[]).forEach((t,i)=>s+=`  C${i} ${t.title} || ${(t.cap||'').replace(/<[^>]+>/g,'').slice(-90)}\n`);(l.figs||[]).forEach((t,i)=>s+=`  F${i} ${t.svg} || ${(t.cap||'').slice(-80)}\n`);(l.real||[]).forEach((t,i)=>s+=`  R${i} ${t.title} || ${t.src||''}\n`);(l.worked||[]).forEach((t,i)=>s+=`  W${i} ${t.title} || ${t.src||''}\n`);}return s;});
console.log(o);await b.close();})();
