/* ===== CityLink: connects the CityStage 3D city (citystage.js) to the site.
   - A city layer behind the page, acting out the theory of whatever is on screen.
   - "Play in city" buttons on worked 4Q exercises and shock-lab cards.
   - A fullscreen city with step controls.
   Course-agnostic: a course opts in with c.city = {lec:{n:sceneId}, read:{id:sceneId}, views:{view:sceneId}, rules:[[RegExp, sceneId], ...]}.
   ===== */
(function(){
 if(!window.CityStage)return;
 const CS=window.CityStage;
 const LS={get(k){try{return localStorage.getItem(k);}catch(e){return null;}},set(k,v){try{localStorage.setItem(k,v);}catch(e){}}};
 const SCN=(()=>{try{return CS.scenes();}catch(e){return [];}})();const byId={};SCN.forEach(s=>byId[s.id]=s);
 /* default keyword rules (real estate); a course can prepend its own */
 const RULES=[
  [/leverage|loan-to-value|\bLTV\b/i,"leverage"],
  [/interest rates? (rise|up|increase)|cap rates? rise|yield decompression/i,"interest-up"],
  [/quantitative easing|\bQE\b|bond purchas|capital inflow|search for yield|cap rates? (fall|drop|compress)/i,"capital-qe"],
  [/residual land|LV = P|overbid/i,"land-residual"],
  [/MPPC|minimum profitable production cost|price-to-cost/i,"mppc"],
  [/homebuilder|merger|consolidat|finance-driven|builders keep building/i,"builders-oversupply"],
  [/vertical (dis)?integration|make-or-buy|value chain/i,"vertical-integration"],
  [/construction costs?/i,"costs-up"],
  [/energy label|label C|EPBD|energy rules|energy performance|green premium|brown discount/i,"energy-label"],
  [/telework|working from home|office jobs|hybrid work|demand for office/i,"q4-demand-down"],
  [/valuer|valuation method|income approach|comparable|direct capitali|\bDCF\b|market value/i,"valuation"],
  [/four asset markets|asset markets|REIT|diversif|portfolio|Sharpe/i,"four-asset-markets"],
  [/flood|hurricane|climate (risk|shock)/i,"flood-shock"],
  [/dark store|city hub|last.mile|logistic|parcel deliver/i,"logistics-city-hub"],
  [/transformation|convert(ed|ing)? (an )?office|office.{0,20}homes|conversion/i,"transformation"],
  [/hysteresis|after a crisis|asymmetric elasticity/i,"hysteresis"],
  [/grid congestion|nitrogen|noise contour|spray zone|obstacle/i,"housing-obstacles"],
  [/stalled|land bank|landowner|plan capacity/i,"stalled-sites"],
  [/zoning|regulation|permit|elasticit|inelastic/i,"zoning-inelastic"],
  [/regulated marketi|buy-to-let|leasehold|erfpacht|liberali/i,"regulated-marketization"],
  [/sell(s|ing)? (off )?rental|uitpond|rental stock|rental hous/i,"rental-sell-off"],
  [/vacancy tax|absentee|pop-up|vacancy fee|property owner/i,"retail-vacancy-owners"],
  [/kinked|replacement cost rent/i,"kinked-supply"],
  [/feedback loop|boom and bust|bust|myopic|overshoot/i,"boom-bust"],
  [/special good|immobil|longevity|thin market/i,"special-good"],
  [/segment(ed|ation)|submarket/i,"segmentation"],
  [/demand.{0,30}(rise|grow|increase|up)|more households|distribution cent|jobs grow/i,"q4-demand-up"],
  [/ageing|demographic|consumer behaviour|experience|supermarket/i,"retail-drivers"],
  [/e-commerce|online shop|retail|shopping|storefront|shops?\b/i,"retail-agglomeration"],
  [/market clearing|equilibrium|four-quadrant|4Q|cap rate|asset market|space market/i,"market-clearing"]];
 /* quadrant of each step (from the CityStage README), used to match "Quadrant II" etc. in teacher mode */
 const QM={"q4-demand-up":[1,2,3,4,1],"q4-demand-down":[1,2,3,4],"capital-qe":[2,3,4,1],"costs-up":[3,4,1,2],"energy-label":[4,1,2,3],"zoning-inelastic":[1,3,4,2],"stalled-sites":[3,3,2,3],"hysteresis":[2,2,3,1],"transformation":[1,2,3,4],"retail-agglomeration":[1,1,4],"rental-sell-off":[2,4,1],"flood-shock":[4,2,2],"market-clearing":[1,2,3,4],"idle":[0],"special-good":[4,2,2,1],"segmentation":[1,1,2],"kinked-supply":[1,4,1,4],"boom-bust":[2,2,3,4,2],"interest-up":[2,2,3,1],"valuation":[1,2,2,2,2],"four-asset-markets":[2,2,2,2],"leverage":[2,2,2,2,2],"regulated-marketization":[1,2,3,4],"housing-obstacles":[3,3,3,3,0],"retail-vacancy-owners":[1,2,1,1],"mppc":[3,2,3],"builders-oversupply":[3,2,3,2],"vertical-integration":[2,3,3,2,3],"land-residual":[2,3,2,3],"retail-drivers":[1,1,1,1,1]};
 const ROM={I:1,II:2,III:3,IV:4};
 let on=false,mounted=null,full=false,cur={scene:null,step:0},timer=null,ctxKey="",manual=false;
 const layer=document.createElement("div");layer.id="cityLayer";layer.setAttribute("aria-hidden","true");
 const ui=document.createElement("div");ui.id="cityUI";
 const fsui=document.createElement("div");fsui.id="cityFS";fsui.setAttribute("role","dialog");fsui.setAttribute("aria-label","City view");
 document.body.appendChild(layer);document.body.appendChild(ui);document.body.appendChild(fsui);
 const V=()=>{try{return String(view||"");}catch(e){return "";}};
 const course=()=>{try{const v=V();return v&&CT.isCourseView(v)?CT.get(CT.courseOf(v)):null;}catch(e){return null;}};
 const route=()=>{const v=V();const i=v.indexOf("-");let s="";try{s=sub==null?"":String(sub);}catch(e){}return {v:i<0?"":v.slice(i+1),sub:s};};
 function sceneFor(text,c){const rules=((c&&c.city&&c.city.rules)||[]).concat(RULES);for(const [re,id] of rules)if(re.test(text)&&byId[id])return id;return null;}
 /* which scene fits the current page */
 function context(){const c=course();if(!c||!c.city)return null;const C=c.city,{v,sub}=route();const app=document.getElementById("app");
  if(v==="teach"&&sub){const bar=app&&app.querySelector(".pbar");const ix=bar?[...bar.children].findIndex(x=>x.classList.contains("on")):0;
   const box=app&&app.querySelector(".card");const txt=box?box.textContent:"";let s=sceneFor(txt,c)||(C.lec&&C.lec[sub])||"market-clearing";let stp=Math.max(0,ix);
   const qm=/quadrant (IV|III|II|I)\b/i.exec(txt)||/\((IV|III|II|I)\)/.exec(txt);
   if(qm){const q=ROM[qm[1].toUpperCase()];if(!(QM[s]||[]).includes(q))s="market-clearing";stp=Math.max(0,(QM[s]||[]).indexOf(q));}
   else if(byId[s])stp=ix%byId[s].steps.length;
   return {key:"t"+sub+"|"+ix,scene:s,step:stp,auto:false};}
  if(v==="reading"&&sub&&C.read&&C.read[sub])return {key:"r"+sub,scene:C.read[sub],step:0,auto:true};
  if(v==="lecture"&&sub&&C.lec&&C.lec[sub])return {key:"l"+sub,scene:C.lec[sub],step:0,auto:true};
  if(C.views&&C.views[v])return {key:"v"+v,scene:C.views[v],step:0,auto:true};
  return {key:"tour",scene:"tour",step:0,auto:true};}
 function stopAuto(){if(timer){clearInterval(timer);timer=null;}}
 const reduced=()=>matchMedia("(prefers-reduced-motion: reduce)").matches;
 function play(scene,step,auto){stopAuto();
  if(scene==="tour"){const ids=SCN.map(s=>s.id).filter(x=>x!=="idle");let k=Math.floor(Math.random()*ids.length),st=0;
   const go=()=>{const s=byId[ids[k]];CS.play(ids[k],{step:st});cur={scene:ids[k],step:st};st++;if(st>=s.steps.length){st=0;k=(k+1)%ids.length;}};go();if(!reduced())timer=setInterval(go,20000);return;}
  if(!byId[scene])scene="idle";const n=byId[scene].steps.length;step=Math.min(step,n-1);
  CS.play(scene,{step});cur={scene,step};
  if(auto&&!reduced()&&n>1)timer=setInterval(()=>{if(full)return;cur.step=(cur.step+1)%n;CS.play(cur.scene,{step:cur.step});},20000);
  fsSync();}
 async function ensure(){if(mounted)return mounted;mounted=CS.mount(layer,{mode:full?"fullscreen":"background",caption:false,widget:!!full,blur:1.2,narration:false,autoAdvance:true}).then(ok=>{if(!ok){on=false;document.body.classList.remove("city-on");toast("The 3D city needs WebGL, which this browser doesn't offer.");}return ok;});return mounted;}
 function toast(t){const el=document.getElementById("toast");if(el){el.textContent=t;el.classList.add("on");setTimeout(()=>el.classList.remove("on"),2600);}}
 async function sync(force){const c=course();const has=!!(c&&c.city);ui.style.display=has?"":"none";
  document.body.classList.toggle("city-on",on&&has);
  if(!has){if(mounted&&!full){CS.idle();}return;}
  btns();if(!on&&!full)return;const x=context();if(!x)return;if(!force&&x.key===ctxKey&&!manual)return;
  ctxKey=x.key;manual=false;if(!(await ensure()))return;play(x.scene,x.step,x.auto);}
 function setOn(v){on=v;LS.set("cityOn",v?"1":"0");if(!v&&!full){stopAuto();if(mounted){CS.destroy();mounted=null;}ctxKey="";}sync(true);drawUI();}
 function drawUI(){ui.innerHTML=`<button class="cbtn" id="cityToggle" aria-pressed="${on}" title="Show the 3D city behind the page">${on?"City on":"City off"}</button><button class="cbtn" id="cityFull" title="Open the city fullscreen">⛶ Fullscreen city</button>`;}
 /* fullscreen */
 function fsSync(){if(!full)return;const s=byId[cur.scene];if(!s)return;const st=s.steps[cur.step]||s.steps[0];
  fsui.querySelector(".fsT").textContent=s.title;fsui.querySelector(".fsN").textContent=`Step ${cur.step+1} of ${s.steps.length} · ${st.label}`;if(!bt.text)fsui.querySelector(".fsL").textContent=st.label;
  fsui.querySelector("select").value=cur.scene;
  fsui.querySelector(".fsDots").innerHTML=s.steps.map((x,i)=>`<button class="${i===cur.step?"on":""}" data-cs="${i}" aria-label="Step ${i+1}: ${x.label.replace(/"/g,"")}"></button>`).join("");}
 let roaming=false,hsOff=null,selOff=null,bt={i:0,n:0,text:"",paused:false,speed:1},beatOff=null;
 function beatSync(){if(!full)return;const L=fsui.querySelector(".fsL"),B=fsui.querySelector(".fsBeat");if(!L||!B)return;if(bt.text)L.textContent=bt.text;
  B.innerHTML=bt.n?`<button class="cbtn sm" id="fsBPrev" aria-label="Previous beat">‹</button><span class="small mut">${bt.i+1} / ${bt.n}</span><button class="cbtn sm" id="fsBNext" aria-label="Next beat">›</button><button class="cbtn sm" id="fsPlay" aria-label="${bt.paused?"Play":"Pause"}">${bt.paused?"▶":"❚❚"}</button><button class="cbtn sm" id="fsSpeed" aria-label="Playback speed">${bt.speed}×</button>`:"";}
 const ATTR=t=>String(t==null?"":t).replace(/[&<>"]/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[m]));
 function card(html){const el=fsui.querySelector(".fsCard");if(!el)return;el.innerHTML=html?`<button class="cbtn sm" id="fsCardX" aria-label="Close">✕</button>${html}`:"";el.style.display=html?"":"none";}
 function wireMap(){const c=course();const H=(c&&c.city&&c.city.hotspots)||[];
  try{CS.hotspots([]);}catch(e){}
  if(hsOff)hsOff();if(selOff)selOff();
  hsOff=CS.onHotspot(({id})=>{const h=H.find(x=>x.id===id);if(!h)return;try{CS.flyTo(id,{duration:1.2});}catch(e){}
   card(`<div class="eyebrow">${ATTR(h.subtitle||"")}</div><div class="fsT">${ATTR(h.title)}</div>${h.text?`<p class="fsL">${ATTR(h.text)}</p>`:""}<div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px">${h.go?`<button class="cbtn pri" data-fsgo="${ATTR(h.go[0])}" data-fssub="${ATTR(h.go[1]||"")}">Open on the site</button>`:""}${h.scene&&byId[h.scene]?`<button class="cbtn" data-fsplay="${ATTR(h.scene)}">▶ Play its scene</button>`:""}</div>`);});
  selOff=CS.onSelect(info=>{if(!info){card("");return;}const nm={office:"Office",apartment:"Apartments",house:"Terraced houses",housing:"Homes",shop:"Shop",new:"New-build",site:"Construction site",bank:"Central bank",council:"City hall"};
   card(`<div class="eyebrow">${ATTR(info.district||"")}</div><div class="fsT">${ATTR(nm[info.type]||info.type||"Building")}</div><p class="fsL">${info.occupied!=null?`Occupied: ${Math.round(info.occupied*100)}%`:""}${info.energyLabel?` · Energy label ${ATTR(info.energyLabel)}`:""}</p>${(info.tags||[]).length?`<p class="fsL">${info.tags.map(ATTR).join(" · ")}</p>`:""}`);});}
 async function setRoam(v){if(!full)return;const ok=await CS.roam(v,{minimap:true,districtLabels:true}).catch(()=>false);roaming=v&&ok!==false;document.body.classList.toggle("city-roam",roaming);{const c=course();const H=(c&&c.city&&c.city.hotspots)||[];try{CS.hotspots(roaming?H.map(h=>({id:h.id,at:h.at,title:h.title,subtitle:h.subtitle||"",icon:h.icon||"book",colour:"course"})):[]);}catch(e){}}
  const b=fsui.querySelector("#fsRoam");if(b){b.setAttribute("aria-pressed",roaming);b.textContent=roaming?"← Back to the lesson":"🧭 Free roam";}if(!roaming){try{CS.select(null);}catch(e){}card("");}}
 async function openFull(scene,step){const prev=cur&&byId[cur.scene]&&cur.scene!=="idle"?{scene:cur.scene,step:cur.step}:null;full=true;roaming=false;stopAuto();document.body.classList.add("city-full");
  fsui.innerHTML=`<div class="fsTop"><button class="cbtn" id="fsClose">✕ Close</button><select aria-label="Choose a scene">${SCN.map(s=>`<option value="${s.id}">${s.title}</option>`).join("")}</select><button class="cbtn" id="fsRoam" aria-pressed="false" title="Explore the city yourself: drag, scroll, WASD, F to walk">🧭 Free roam</button></div>
   <div class="fsCard" style="display:none"></div>
   <div class="fsBot"><div style="flex:1;min-width:240px"><div class="fsN eyebrow"></div><div class="fsT"></div><div class="fsL" aria-live="polite"></div><div class="fsBeat row" style="gap:6px;margin-top:8px;align-items:center"></div></div><div class="fsNav"><button class="cbtn" id="fsPrev" aria-label="Previous step">←</button><div class="fsDots"></div><button class="cbtn pri" id="fsNext" aria-label="Next step">→</button></div></div>`;
  if(!(await ensure())){closeFull();return;}CS.setMode("fullscreen",{caption:false,widget:true,blur:false,narration:false,autoAdvance:true});wireMap();
  bt={i:0,n:0,text:"",paused:false,speed:1};if(beatOff)beatOff();try{beatOff=CS.onBeat(x=>{if(!full)return;bt.i=x.beatIndex;bt.n=x.beatCount;bt.text=x.text||"";if(byId[x.sceneId]){const si=byId[x.sceneId].steps.findIndex(y=>y.id===x.stepId);if(si>=0&&(si!==cur.step||x.sceneId!==cur.scene)){cur={scene:x.sceneId,step:si};}}fsSync();beatSync();});}catch(e){beatOff=null;}
  let x=scene?{scene,step:step||0}:(prev||context()||{scene:"market-clearing",step:0});if(x.scene==="tour"){x={scene:"market-clearing",step:0};}
  play(x.scene,x.step,false);fsSync();try{fsui.querySelector("#fsNext").focus();}catch(e){}}
 function closeFull(){full=false;roaming=false;document.body.classList.remove("city-full","city-roam");fsui.innerHTML="";
  try{CS.hotspots([]);}catch(e){}if(hsOff){hsOff();hsOff=null;}if(selOff){selOff();selOff=null;}
  if(beatOff){beatOff();beatOff=null;}bt.text="";
  if(mounted){if(on){try{CS.resume();CS.setSpeed(1);}catch(e){}CS.setMode("background",{widget:false,blur:1.2,narration:false,autoAdvance:true});ctxKey="";sync(true);}else{CS.destroy();mounted=null;}}}
 function step(d){const s=byId[cur.scene];if(!s)return;const n=Math.max(0,Math.min(s.steps.length-1,cur.step+d));if(n===cur.step)return;cur.step=n;bt.text="";CS.play(cur.scene,{step:n});fsSync();}
 /* buttons on worked exercises and shock cards */
 function btns(){const c=course();if(!c||!c.city)return;const app=document.getElementById("app");if(!app)return;
  app.querySelectorAll(".card h4, .card h3").forEach(h=>{if(h.dataset.cityb)return;const card=h.closest(".card");if(!card)return;
   const isWorked=/Shock/i.test((card.querySelector(".eyebrow")||{}).textContent||"")||card.querySelector("[data-shkb]");if(!isWorked)return;
   const nx=h.parentElement.querySelector("p");const s=sceneFor(h.textContent+" "+(nx?nx.textContent:""),c)||sceneFor(card.textContent,c);if(!s)return;h.dataset.cityb="1";const b=document.createElement("button");b.className="cbtn sm cityplay noprint";b.dataset.cityplay=s;b.textContent="▶ Play in city";b.title=byId[s].title;h.insertAdjacentElement("afterend",b);});}
 document.addEventListener("click",e=>{const t=e.target.closest("button");if(!t)return;
  if(t.id==="cityToggle"){setOn(!on);return;}
  if(t.id==="cityFull"){openFull();return;}
  if(t.id==="fsClose"){closeFull();return;}
  if(t.id==="fsRoam"){setRoam(!roaming);return;}
  if(t.id==="fsBPrev"){try{CS.beat(Math.max(0,bt.i-1));}catch(e){}return;}
  if(t.id==="fsBNext"){try{if(bt.i+1<bt.n)CS.beat(bt.i+1);else step(1);}catch(e){}return;}
  if(t.id==="fsPlay"){try{if(bt.paused)CS.resume();else CS.pause();bt.paused=!bt.paused;}catch(e){}beatSync();return;}
  if(t.id==="fsSpeed"){const v=[0.5,1,1.5];bt.speed=v[(v.indexOf(bt.speed)+1)%3];try{CS.setSpeed(bt.speed);}catch(e){}beatSync();return;}
  if(t.id==="fsCardX"){card("");try{CS.select(null);}catch(e){}return;}
  if(t.dataset.fsgo){const v=t.dataset.fsgo,sb=t.dataset.fssub||null;closeFull();go(v,sb);return;}
  if(t.dataset.fsplay){card("");setRoam(false).then(()=>{cur={scene:t.dataset.fsplay,step:0};CS.play(cur.scene,{step:0});fsSync();});return;}
  if(t.id==="fsPrev"){step(-1);return;}if(t.id==="fsNext"){step(1);return;}
  if(t.dataset.cs!=null&&full){cur.step=+t.dataset.cs;CS.play(cur.scene,{step:cur.step});fsSync();return;}
  if(t.dataset.cityplay){openFull(t.dataset.cityplay,0);return;}});
 document.addEventListener("change",e=>{if(e.target.closest&&e.target.closest("#cityFS select")){cur={scene:e.target.value,step:0};CS.play(cur.scene,{step:0});fsSync();}});
 document.addEventListener("keydown",e=>{if(!full)return;if(e.key==="Escape"){if(roaming)setRoam(false);else closeFull();}else if(roaming){return;}else if(e.key==="ArrowRight"){if(bt.n&&bt.i+1<bt.n){try{CS.beat(bt.i+1);}catch(x){}}else step(1);}else if(e.key==="ArrowLeft"){if(bt.n&&bt.i>0){try{CS.beat(bt.i-1);}catch(x){}}else step(-1);}else if(e.key===" "&&!/INPUT|SELECT|TEXTAREA|BUTTON/.test((document.activeElement||{}).tagName||"")){e.preventDefault();try{if(bt.paused)CS.resume();else CS.pause();bt.paused=!bt.paused;beatSync();}catch(x){}}});
 try{CS.onStep(x=>{if(!full||!byId[x.sceneId])return;const i=byId[x.sceneId].steps.findIndex(y=>y.id===x.stepId);if(i>=0&&(x.sceneId!==cur.scene||i!==cur.step)){cur={scene:x.sceneId,step:i};fsSync();}});}catch(e){}
 /* hook into the site's render */
 if(typeof render==="function"){const r0=render;render=function(){const out=r0.apply(this,arguments);try{sync(false);}catch(e){}return out;};}
 addEventListener("hashchange",()=>{setTimeout(()=>sync(false),0);});
 const pref=LS.get("cityOn");on=pref==null?(innerWidth>=900):pref==="1";drawUI();setTimeout(()=>sync(true),300);
 window.CityLink={open:openFull,close:closeFull,setOn,sceneFor};
})();
