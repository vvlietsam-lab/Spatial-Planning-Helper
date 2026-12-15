// Dump all RE questions (bank incl. generated), teacher checks and open questions to JSON
const fs=require('fs');const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+process.cwd()+'/index.html');await p.waitForTimeout(400);
const d=await p.evaluate(()=>{const c=CT.get('re');const all=CT.bank?CT.bank(c,{}):c.questions;
 const T=[];Object.entries(c.teach||{}).forEach(([n,t])=>(t.scenes||[]).forEach((s,i)=>{if(s.type==='check')T.push({lec:n,i,q:s.q,o:s.o,a:s.a,e:s.e,src:s.src})}));
 return {bank:all.map(q=>({k:q.k,r:q.r,lec:q.lec,lv:q.lv,q:q.q,o:q.o,a:q.a,e:q.e,src:q.src,gen:!!q.gen})),raw:c.questions.length,teach:T,open:c.open.length};});
fs.writeFileSync(process.argv[2],JSON.stringify(d,null,1));console.log(d.bank.length,d.raw,d.teach.length,d.open);await b.close();})();
