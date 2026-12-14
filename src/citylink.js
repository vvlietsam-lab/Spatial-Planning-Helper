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
   const go=()=>{const s=byId[ids[k]];CS.play(ids[k],{step:st});cur={scene:ids[k],step:st};st++;if(st>=s.steps.length){st=0;k=(k+1)%ids.length;}};go();if(!reduced())timer=setInterval(go,7000);return;}
  if(!byId[scene])scene="idle";const n=byId[scene].steps.length;step=Math.min(step,n-1);
  CS.play(scene,{step});cur={scene,step};
  if(auto&&!reduced()&&n>1)timer=setInterval(()=>{if(full)return;cur.step=(cur.step+1)%n;CS.play(cur.scene,{step:cur.step});},7000);
  fsSync();}
 async function ensure(){if(mounted)return mounted;mounted=CS.mount(layer,{mode:full?"fullscreen":"background",caption:false,widget:!!full,blur:1.2}).then(ok=>{if(!ok){on=false;document.body.classList.remove("city-on");toast("The 3D city needs WebGL, which this browser doesn't offer.");}return ok;});return mounted;}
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
  fsui.querySelector(".fsT").textContent=s.title;fsui.querySelector(".fsL").textContent=st.label;fsui.querySelector(".fsN").textContent=`Step ${cur.step+1} of ${s.steps.length}`;
  fsui.querySelector("select").value=cur.scene;
  fsui.querySelector(".fsDots").innerHTML=s.steps.map((x,i)=>`<button class="${i===cur.step?"on":""}" data-cs="${i}" aria-label="Step ${i+1}: ${x.label.replace(/"/g,"")}"></button>`).join("");}
 async function openFull(scene,step){full=true;stopAuto();document.body.classList.add("city-full");
  fsui.innerHTML=`<div class="fsTop"><button class="cbtn" id="fsClose">✕ Close</button><select aria-label="Choose a scene">${SCN.map(s=>`<option value="${s.id}">${s.title}</option>`).join("")}</select></div>
   <div class="fsBot"><div><div class="fsN eyebrow"></div><div class="fsT"></div><div class="fsL"></div></div><div class="fsNav"><button class="cbtn" id="fsPrev" aria-label="Previous step">←</button><div class="fsDots"></div><button class="cbtn pri" id="fsNext" aria-label="Next step">→</button></div></div>`;
  if(!(await ensure())){closeFull();return;}CS.setMode("fullscreen",{caption:false,widget:true,blur:false});
  const x=scene?{scene,step:step||0}:(context()||{scene:"market-clearing",step:0});if(x.scene==="tour"){x.scene="market-clearing";x.step=0;}
  play(x.scene,x.step,false);fsSync();try{fsui.querySelector("#fsNext").focus();}catch(e){}}
 function closeFull(){full=false;document.body.classList.remove("city-full");fsui.innerHTML="";
  if(mounted){if(on){CS.setMode("background",{widget:false,blur:1.2});ctxKey="";sync(true);}else{CS.destroy();mounted=null;}}}
 function step(d){const s=byId[cur.scene];if(!s)return;const n=Math.max(0,Math.min(s.steps.length-1,cur.step+d));if(n===cur.step)return;cur.step=n;CS.play(cur.scene,{step:n});fsSync();}
 /* buttons on worked exercises and shock cards */
 function btns(){const c=course();if(!c||!c.city)return;const app=document.getElementById("app");if(!app)return;
  app.querySelectorAll(".card h4, .card h3").forEach(h=>{if(h.dataset.cityb)return;const card=h.closest(".card");if(!card)return;
   const isWorked=/Shock/i.test((card.querySelector(".eyebrow")||{}).textContent||"")||card.querySelector("[data-shkb]");if(!isWorked)return;
   const nx=h.parentElement.querySelector("p");const s=sceneFor(h.textContent+" "+(nx?nx.textContent:""),c)||sceneFor(card.textContent,c);if(!s)return;h.dataset.cityb="1";const b=document.createElement("button");b.className="cbtn sm cityplay noprint";b.dataset.cityplay=s;b.textContent="▶ Play in city";b.title=byId[s].title;h.insertAdjacentElement("afterend",b);});}
 document.addEventListener("click",e=>{const t=e.target.closest("button");if(!t)return;
  if(t.id==="cityToggle"){setOn(!on);return;}
  if(t.id==="cityFull"){openFull();return;}
  if(t.id==="fsClose"){closeFull();return;}
  if(t.id==="fsPrev"){step(-1);return;}if(t.id==="fsNext"){step(1);return;}
  if(t.dataset.cs!=null&&full){cur.step=+t.dataset.cs;CS.play(cur.scene,{step:cur.step});fsSync();return;}
  if(t.dataset.cityplay){openFull(t.dataset.cityplay,0);return;}});
 document.addEventListener("change",e=>{if(e.target.closest&&e.target.closest("#cityFS select")){cur={scene:e.target.value,step:0};CS.play(cur.scene,{step:0});fsSync();}});
 document.addEventListener("keydown",e=>{if(!full)return;if(e.key==="Escape"){closeFull();}else if(e.key==="ArrowRight"){step(1);}else if(e.key==="ArrowLeft"){step(-1);}});
 try{CS.onStep(x=>{if(!full||!byId[x.sceneId])return;const i=byId[x.sceneId].steps.findIndex(y=>y.id===x.stepId);if(i>=0&&(x.sceneId!==cur.scene||i!==cur.step)){cur={scene:x.sceneId,step:i};fsSync();}});}catch(e){}
 /* hook into the site's render */
 if(typeof render==="function"){const r0=render;render=function(){const out=r0.apply(this,arguments);try{sync(false);}catch(e){}return out;};}
 addEventListener("hashchange",()=>{setTimeout(()=>sync(false),0);});
 const pref=LS.get("cityOn");on=pref==null?(innerWidth>=900):pref==="1";drawUI();setTimeout(()=>sync(true),300);
 window.CityLink={open:openFull,close:closeFull,setOn,sceneFor};
})();
