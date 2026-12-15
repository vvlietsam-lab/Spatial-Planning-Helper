// Quiz bank audit: answer-position bias, length bias, guessing strategies (1000 simulated runs), near-duplicates, distractor quality flags.
// usage: node tools/qaudit.js bank.json [--list]
const fs=require('fs');const D=JSON.parse(fs.readFileSync(process.argv[2]));const B=D.bank||D;const LIST=process.argv.includes('--list');
const len=s=>String(s).length;const words=s=>String(s).toLowerCase().match(/[a-z0-9€%.]+/g)||[];
const stop=new Set("the a an of to in and or is are for on by with as at from that this it be was which what why how does do".split(" "));
const sig=s=>new Set(words(s).filter(w=>!stop.has(w)&&w.length>2));
const jac=(A,Bs)=>{let i=0;A.forEach(x=>{if(Bs.has(x))i++});return i/(A.size+Bs.size-i||1)};
let pos=[0,0,0,0],longest=0,shortest=0,uniqLongest=0,flags=[];const ratio=[];
const absol=/\b(always|never|only|all|none|nothing|exactly|entirely|completely|impossible|guarantee[sd]?)\b/i;
B.forEach(q=>{pos[q.a]=(pos[q.a]||0)+1;const L=q.o.map(len),mx=Math.max(...L),mn=Math.min(...L);
 if(L[q.a]===mx){longest++;if(L.filter(x=>x===mx).length===1)uniqLongest++;}if(L[q.a]===mn)shortest++;
 const others=L.filter((_,i)=>i!==q.a);const avgO=others.reduce((a,b)=>a+b,0)/others.length;ratio.push(L[q.a]/avgO);
 const f=[];if(L[q.a]>1.6*avgO)f.push("correct much longer");
 const absD=q.o.filter((o,i)=>i!==q.a&&absol.test(o)).length;if(absD>=2&&!absol.test(q.o[q.a]))f.push("distractors use absolutes");
 const qs=sig(q.q);const ov=q.o.map(o=>jac(sig(o),qs));if(ov[q.a]>0&&ov[q.a]===Math.max(...ov)&&ov.filter(x=>x===ov[q.a]).length===1&&ov[q.a]>0.15)f.push("correct echoes stem");
 if(q.o.some((o,i)=>i!==q.a&&/^(nothing|no effect|none)/i.test(o)))f.push("throwaway distractor");
 if(f.length)flags.push([q.k,f.join("; ")]);});
// strategy simulation: 1000 runs of 12-question quizzes with shuffled options
function shuffleQ(q){const idx=[0,1,2,3].slice(0,q.o.length).sort(()=>Math.random()-.5);return {o:idx.map(i=>q.o[i]),a:idx.indexOf(q.a),q:q.q};}
const strat={random:q=>Math.floor(Math.random()*q.o.length),shortest:q=>{const L=q.o.map(len);return L.indexOf(Math.min(...L))},longest:q=>{const L=q.o.map(len);return L.indexOf(Math.max(...L))},
 stemOverlap:q=>{const s=sig(q.q);const v=q.o.map(o=>jac(sig(o),s));return v.indexOf(Math.max(...v))},
 mostSpecific:q=>{const v=q.o.map(o=>(o.match(/[0-9%€(),;:]/g)||[]).length+words(o).length/4);return v.indexOf(Math.max(...v))},
 noAbsolutes:q=>{const ok=q.o.map((o,i)=>absol.test(o)?-1:len(o));return ok.indexOf(Math.max(...ok))}};
const R={};for(const [n,f] of Object.entries(strat)){let t=0,c=0;for(let run=0;run<1000;run++){for(let k=0;k<12;k++){const q=shuffleQ(B[Math.floor(Math.random()*B.length)]);t++;if(f(q)===q.a)c++;}}R[n]=(100*c/t).toFixed(1)+"%";}
// near duplicates within the same reading
const dup=[];const byR={};B.forEach(q=>{(byR[q.r||q.lec]=byR[q.r||q.lec]||[]).push(q)});
Object.values(byR).forEach(a=>{for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){const s=jac(sig(a[i].q+" "+a[i].o[a[i].a]),sig(a[j].q+" "+a[j].o[a[j].a]));if(s>0.45)dup.push([a[i].k,a[j].k,s.toFixed(2)]);}});
const per={};B.forEach(q=>{const r=q.r||("L"+q.lec);per[r]=per[r]||{n:0,lv:{}};per[r].n++;per[r].lv[q.lv]=(per[r].lv[q.lv]||0)+1;});
console.log(JSON.stringify({questions:B.length,storedPosition:pos,correctIsLongest:(100*longest/B.length).toFixed(1)+"%",correctUniquelyLongest:(100*uniqLongest/B.length).toFixed(1)+"%",correctIsShortest:(100*shortest/B.length).toFixed(1)+"%",
 medianLengthRatio:ratio.sort((a,b)=>a-b)[Math.floor(ratio.length/2)].toFixed(2),guessing_1000_runs:R,flagged:flags.length,nearDuplicatePairs:dup.length,perReading:Object.fromEntries(Object.entries(per).map(([k,v])=>[k,v.n+" "+JSON.stringify(v.lv)]))},null,1));
if(LIST){console.log("FLAGS");flags.forEach(f=>console.log(f.join(" | ")));console.log("DUPS");dup.forEach(d=>console.log(d.join(" | ")));}
