/* ===== CT games: four quick retrieval games for any CT course (built from the course's own verified content) =====
   1 Who said it?  2 4Q chain  3 Number hunt  4 Speed round */
(function(){
 const {st,bank,perm,save}=CT;
 const pick=a=>a[Math.floor(Math.random()*a.length)];
 const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
 const strip=s=>String(s==null?"":s).replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&nbsp;/g," ").trim();
 let G=null;
 const GS=c=>{const s=st(c.id);s.games=s.games||{};s.games.f=s.games.f||"all";return s.games;};
 const lecOK=(c,lec)=>{const f=GS(c).f;if(f!=="all"&&+f!==+lec)return false;const ex=c.lectures.find(l=>l.n==lec);return !(c.exam&&c.exam.lecs&&!c.exam.lecs.includes(+lec));};
 const examReadings=c=>Object.entries(c.readings).filter(([id,r])=>r.status==="full"&&r.exam!==false&&r.lec&&lecOK(c,r.lec)).map(([id,r])=>Object.assign({id},r));
 const author=r=>(String(r.short||"").match(/^[A-ZÀ-Ž][\wÀ-ž'’-]+/)||[""])[0];
 const mask=(t,r)=>{let x=strip(t);const a=author(r);if(a&&a.length>2&&!/^Lecture$/.test(a))x=x.replace(new RegExp(a,"g"),"▇▇▇");return x;};
 /* ---- round builders ---- */
 function whoRounds(c){const R=examReadings(c).filter(r=>!r.slide);if(R.length<4)return [];const items=[];
  R.forEach(r=>{(r.concepts||[]).forEach(k=>items.push({r,clue:mask(k[1],r),hint:k[0]}));(r.real||[]).forEach(x=>items.push({r,clue:mask(x.title+": "+x.text,r)}));});
  return shuf(items).slice(0,12).map(it=>{const same=R.filter(x=>x.id!==it.r.id&&x.lec===it.r.lec),other=shuf(R.filter(x=>x.id!==it.r.id&&x.lec!==it.r.lec));const opts=shuf([it.r].concat(shuf(same).slice(0,2)).concat(other).slice(0,4));
   return {type:"mc",q:"Which reading is this from?",clue:it.clue,sub:it.hint?"Concept: "+it.hint:"",o:opts.map(x=>x.short+" (L"+x.lec+")"),a:opts.indexOf(it.r),e:"From "+it.r.short+" (lecture "+it.r.lec+").",go:it.r.id};});}
 function chainRounds(c){const W=[];Object.entries(c.readings).forEach(([id,r])=>{if(r.exam===false||!r.lec||!lecOK(c,r.lec))return;(r.worked||[]).forEach(w=>W.push(Object.assign({src:r.short},w)));});
  c.lectures.forEach(l=>{if(!lecOK(c,l.n))return;(l.worked||[]).forEach(w=>W.push(Object.assign({src:"Lecture "+l.n},w)));});
  return shuf(W.filter(w=>(w.steps||[]).length>=3)).slice(0,8).map(w=>({type:"seq",q:w.title,clue:strip(w.shock),steps:w.steps.map(s=>({lab:strip(s[0]),txt:strip(s[1])})),order:null,done:false,e:(w.sr?"Short run: "+strip(w.sr)+" ":"")+(w.lr?"Long run: "+strip(w.lr):""),src:w.src}));}
 function numRounds(c){const R=examReadings(c);const items=[];
  R.forEach(r=>{const pool=[];(r.tables||[]).forEach(t=>(t.rows||[]).forEach(row=>row.forEach((cell,ci)=>{const v=strip(cell);if(/\d/.test(v)&&v.length<=28&&ci>0||(/\d/.test(v)&&ci===0&&v.length<=20))pool.push({t,row,ci,v});})));
   const kind=v=>/%/.test(v)?"pct":/[€$£]/.test(v)?"money":/^\s*(1[89]|20)\d\d(\s*[–-]\s*(1[89]|20)?\d\d)?\s*$/.test(v)?"year":/^[−+-]/.test(v)?"signed":/\d/.test(v)&&v.replace(/[\d.,\s≈~–-]/g,"").length>3?"text":"num";
   pool.forEach(p=>{const k=kind(p.v);const same=pool.filter(x=>x.v!==p.v&&kind(x.v)===k);const others=[...new Set(same.filter(x=>x.t===p.t).map(x=>x.v).concat(same.map(x=>x.v)))];if(others.length<3)return;
    const ctx=p.row.map((cell,i)=>i===p.ci?"▢":strip(cell)).join(" · ");const head=(p.t.head||[]).map(strip).join(" · ");
    items.push({r,q:p.t.title,clue:ctx,sub:head?"Columns: "+head:"",right:p.v,others:shuf(others).slice(0,3)});});});
  return shuf(items).slice(0,12).map(it=>{const o=shuf([it.right].concat(it.others));return {type:"mc",q:"Fill the gap ▢ — "+strip(it.q),clue:it.clue,sub:it.sub,o,a:o.indexOf(it.right),e:"Source: "+it.r.short+".",go:it.r.id};});}
 function speedRounds(c){const f=GS(c).f;const b=bank(c,Object.assign({noGen:true,exam:true},f==="all"?{}:{lec:+f}));return shuf(b).slice(0,60).map(q=>{const P=perm(q);return {type:"mc",q:q.q,o:P.o,a:P.a,e:q.e||"",k:q.k};});}
 const GAMES=[
  {id:"who",title:"Who said it?",ic:"book",hue:"#2dd4bf",desc:"A concept or real-world example from a reading: name the reading. Author names are blanked out.",build:whoRounds},
  {id:"chain",title:"4Q chain",ic:"quiz",hue:"#fbbf24",desc:"A shock hits the market: tap the 4Q steps in the right order, then see which quadrant each one is.",build:chainRounds},
  {id:"num",title:"Number hunt",ic:"grid",hue:"#ff5a6e",desc:"A row from a reading's table with one number blanked: pick the right figure.",build:numRounds},
  {id:"speed",title:"Speed round",ic:"bolt",hue:"#8db0ff",desc:"90 seconds, 3 lives, streak bonus. Every question from the exam bank. Answers count towards your quiz score.",build:speedRounds,timed:90}];
 /* ---- views ---- */
 window.vGamesCT=function(c,sub){const gs=GS(c);
  if(!sub||!G||G.id!==sub||G.course!==c.id){if(sub&&GAMES.find(g=>g.id===sub)){start(c,sub);}else{G=null;return menu(c);}}
  return play(c);};
 function menu(c){const gs=GS(c);const lecs=c.lectures.filter(l=>Object.values(c.readings).some(r=>r.lec===l.n&&r.exam!==false));
  return `<div class="fade"><p class="eyebrow">${esc(c.title)} · games</p><h2 class="serif">Games</h2><p class="lede">Four quick games built from the readings and slides on this site. Pick a lecture or play everything.</p>
  <div class="seg" style="flex-wrap:wrap;margin:10px 0 16px"><button data-cgf="all" aria-pressed="${gs.f==="all"}">All lectures</button>${lecs.map(l=>`<button data-cgf="${l.n}" aria-pressed="${String(gs.f)===String(l.n)}">L${l.n}</button>`).join("")}</div>
  <div class="grid g2">${GAMES.map(g=>{const r=gs[g.id]||{};return `<button class="card cgcard" data-go="${c.id}-games" data-sub="${g.id}" style="text-align:left;border-top:3px solid ${g.hue}"><div class="row between"><b style="font-size:1.1rem">${g.title}</b><span class="small mut">${r.best!=null?"Best "+r.best+(g.timed?" pts":"%"):"New"}</span></div><p class="small" style="margin:6px 0 0">${g.desc}</p>${r.plays?`<p class="small mut" style="margin:6px 0 0">${r.plays} played</p>`:""}</button>`;}).join("")}</div></div>`;}
 function start(c,id){const g=GAMES.find(x=>x.id===id);const rounds=g.build(c);G={id,course:c.id,g,rounds,i:0,score:0,right:0,ans:null,lives:3,streak:0,t0:Date.now(),over:false};
  if(g.timed){clearInterval(window.__cgT);window.__cgT=setInterval(()=>{if(!G||G.id!=="speed"||G.over){clearInterval(window.__cgT);return;}const left=g.timed-Math.floor((Date.now()-G.t0)/1000);const el=document.getElementById("cgclock");if(el)el.textContent=Math.max(0,left)+"s";if(left<=0){finish(c);render();}},500);}}
 function finish(c){if(G.over)return;G.over=true;clearInterval(window.__cgT);const gs=GS(c);const r=gs[G.id]=gs[G.id]||{plays:0};r.plays++;const val=G.g.timed?G.score:Math.round(100*G.right/Math.max(1,G.rounds.length));if(r.best==null||val>r.best)r.best=val;r.last=val;save();}
 function play(c){const g=G.g;if(!G.rounds.length)return `<div class="fade"><button class="btn sm" data-go="${c.id}-games">← Games</button><p class="lede" style="margin-top:14px">Not enough material for this game with the current lecture filter. Pick "All lectures".</p></div>`;
  const head=`<div class="row between" style="margin-bottom:12px"><button class="btn sm" data-go="${c.id}-games">← Games</button><b>${g.title}</b><span class="small">${g.timed?`<b id="cgclock">${Math.max(0,g.timed-Math.floor((Date.now()-G.t0)/1000))}s</b> · ${"♥".repeat(G.lives)}${"♡".repeat(3-G.lives)} · ${G.score} pts${G.streak>1?" · streak "+G.streak:""}`:`${Math.min(G.i+1,G.rounds.length)} / ${G.rounds.length} · ${G.right} right`}</span></div>`;
  if(G.over||G.i>=G.rounds.length){if(!G.over)finish(c);const r=GS(c)[G.id];
   return `<div class="fade">${head}<div class="card" style="text-align:center;padding:28px"><div class="eyebrow">Done</div><div class="serif" style="font-size:2.4rem;margin:8px 0">${g.timed?G.score+" pts":Math.round(100*G.right/G.rounds.length)+"%"}</div><p class="mut">${g.timed?G.right+" right":G.right+" of "+G.rounds.length+" right"} · best ${r.best}${g.timed?" pts":"%"}</p><div class="row" style="justify-content:center;gap:8px;margin-top:14px"><button class="btn primary" data-cgagain="${G.id}">Play again</button><button class="btn" data-go="${c.id}-games">Other games</button></div></div></div>`;}
  const q=G.rounds[G.i];
  if(q.type==="seq"){if(!q.order){q.order=shuf(q.steps.map((_,i)=>i));q.picked=[];}
   const done=q.done;return `<div class="fade">${head}<div class="card"><div class="eyebrow">${esc(q.src||"")}</div><h3 style="margin:4px 0">${esc(q.q)}</h3><p class="lede" style="margin:6px 0 12px"><b>Shock:</b> ${esc(q.clue)}</p>
    <p class="small mut">${done?"Correct order:":"Tap the steps in the order they happen."}</p>
    <div style="display:grid;gap:8px">${done?q.steps.map((s,i)=>`<div class="opt ${q.picked[i]===i?"right":"wrong"}" style="cursor:default"><span class="k">${i+1}</span><span><b>${esc(s.lab)}</b> — ${esc(s.txt)}</span></div>`).join("")
     :q.order.map(i=>{const pos=q.picked.indexOf(i);return `<button class="opt" data-cgseq="${i}" ${pos>=0?"disabled":""}><span class="k">${pos>=0?pos+1:"·"}</span><span>${esc(q.steps[i].txt)}</span></button>`;}).join("")}</div>
    ${done?`<p class="small" style="margin-top:10px">${esc(q.e)}</p><button class="btn primary" id="cgnext" style="margin-top:10px">Next →</button>`:(q.picked.length?`<button class="btn sm" data-cgseqreset="1" style="margin-top:10px">Reset</button>`:"")}</div></div>`;}
  const a=G.ans;return `<div class="fade">${head}<div class="card"><h3 style="margin:0 0 6px">${esc(q.q)}</h3>${q.clue?`<blockquote style="margin:6px 0 10px">${esc(q.clue)}</blockquote>`:""}${q.sub?`<p class="small mut">${esc(q.sub)}</p>`:""}
   <div style="display:grid;gap:8px;margin-top:8px">${q.o.map((o,j)=>`<button class="opt ${a!=null?(j===q.a?"right":j===a?"wrong":""):""}" data-cgo="${j}" ${a!=null?"disabled":""}><span class="k">${"ABCD"[j]}</span><span>${esc(o)}</span></button>`).join("")}</div>
   ${a!=null?`<p class="small" style="margin-top:10px">${a===q.a?"✓ ":"✗ "}${esc(q.e||"")}</p><button class="btn primary" id="cgnext" style="margin-top:6px">Next →</button>`:""}</div></div>`;}
 document.addEventListener("click",e=>{const t=e.target.closest("[data-cgf],[data-cgo],[data-cgseq],[data-cgseqreset],#cgnext,[data-cgagain]");if(!t||!G&&!t.dataset.cgf)return;
  const c=CT.get(String(view).split("-")[0]);if(!c)return;
  if(t.dataset.cgf){GS(c).f=t.dataset.cgf;save();render();return;}
  if(t.dataset.cgagain){start(c,t.dataset.cgagain);render();return;}
  const q=G.rounds[G.i];
  if(t.dataset.cgo!=null&&G.ans==null){G.ans=+t.dataset.cgo;const ok=G.ans===q.a;
   if(ok){G.right++;G.streak++;G.score+=10+(G.g.timed?Math.min(G.streak-1,5)*2:0);}else{G.streak=0;if(G.g.timed){G.lives--;if(G.lives<=0)finish(c);}}
   if(q.k){const s=st(c.id);const r=s.q[q.k]=s.q[q.k]||{n:0,c:0};r.n++;if(ok)r.c++;r.last=ok;save();}
   if(G.g.timed&&!G.over){setTimeout(()=>{if(G&&G.ans!=null&&G.rounds[G.i]===q){G.i++;G.ans=null;if(G.i>=G.rounds.length)finish(c);render();}},ok?650:1600);}
   render();return;}
  if(t.dataset.cgseq!=null){const i=+t.dataset.cgseq;if(!q.picked.includes(i))q.picked.push(i);if(q.picked.length===q.steps.length){q.done=true;const ok=q.picked.every((v,k)=>v===k);if(ok){G.right++;G.score+=10;}}render();return;}
  if(t.dataset.cgseqreset){q.picked=[];render();return;}
  if(t.id==="cgnext"){G.i++;G.ans=null;if(G.i>=G.rounds.length)finish(c);render();return;}});
})();
