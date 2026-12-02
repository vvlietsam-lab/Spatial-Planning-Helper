const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto('file://'+path.resolve(__dirname,'../index.html'));await p.waitForTimeout(400);
const o=await p.evaluate(()=>{const c=CT.get('re');const strip=x=>String(x==null?'':x).replace(/<[^>]+>/g,' ');const items=[];
 const push=(owner,kind,text,src)=>items.push({owner,kind,text:strip(text),src:strip(src||'')});
 for(const [rid,r] of Object.entries(c.readings)){if(r.status!=="full")continue;const o=rid;
  (r.summary||[]).forEach(t=>push(o,'summary',t));(r.ext||[]).forEach(s=>s.p.forEach(t=>push(o,'ext:'+s.h,t)));
  (r.concepts||[]).forEach(x=>push(o,'concept',x[0]+': '+x[1],x[2]));(r.quotes||[]).forEach(x=>push(o,'quote',x[0],x[1]));
  (r.tables||[]).forEach(t=>push(o,'table:'+t.title,(t.head||[]).join(' | ')+' || '+(t.rows||[]).map(x=>x.join(' | ')).join(' || '),t.src));
  (r.charts||[]).forEach(t=>push(o,'chart:'+t.title,t.cap));(r.figures||[]).forEach(t=>push(o,'fig',t.cap));
  (r.real||[]).forEach(t=>push(o,'real:'+t.title,t.text,t.src));(r.worked||[]).forEach(t=>push(o,'worked:'+t.title,t.shock+' '+t.steps.map(x=>x.join(': ')).join(' ')+' '+(t.sr||'')+' '+(t.lr||''),t.src));
  (r.exam_angle||[]).forEach(t=>push(o,'exam',t));if(r.one)push(o,'one',r.one);}
 for(const l of c.lectures){const o='L'+l.n;if(l.intro)push(o,'intro',l.intro);(l.tables||[]).forEach(t=>push(o,'table:'+t.title,(t.rows||[]).map(x=>x.join(' | ')).join(' || '),t.src));(l.charts||[]).forEach(t=>push(o,'chart:'+t.title,t.cap));(l.figs||[]).forEach(t=>push(o,'fig',t.cap));(l.real||[]).forEach(t=>push(o,'real:'+t.title,t.text,t.src));(l.worked||[]).forEach(t=>push(o,'worked:'+t.title,t.shock+' '+t.steps.map(x=>x.join(': ')).join(' '),t.src));if(l.exam)push(o,'exam',l.exam);}
 CT.bank(c,{noGen:true}).forEach(q=>push(q.r||('L'+(q.lec||'?')),'Q '+q.k,q.q+' || ANSWER: '+q.o[q.a]+' || '+q.e,q.src));
 c.open.forEach(x=>push(x.r||'?','OPEN '+x.id,x.q+' || '+(x.points||[]).join(' | ')+' || '+(x.model||''),x.src));
 const lec={};c.lectures.forEach(l=>lec['L'+l.n]=l.readings||[]);const rl={};Object.entries(c.readings).forEach(([k,r])=>rl[k]=r.lec);
 return {items,lec,rl,lectures:c.lectures.map(l=>({n:l.n,d:l.d,title:l.title,who:l.who,tag:l.tag})),exam:c.exam};});
fs.writeFileSync(process.argv[2],JSON.stringify(o));console.log(o.items.length);await b.close();})();
