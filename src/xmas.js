/* ===== December decorations: lights along the top, snow, Christmas trees (only while isWinter()) ===== */
(function(){
 const tree=cls=>{const L=[[50,40,"#ef4444"],[40,58,"#facc15"],[60,62,"#38bdf8"],[33,80,"#22c55e"],[52,84,"#ef4444"],[68,88,"#facc15"],[28,104,"#38bdf8"],[46,108,"#facc15"],[64,110,"#ef4444"],[76,104,"#22c55e"]];
  return `<svg class="xmTree ${cls}" viewBox="0 0 100 140" aria-hidden="true"><rect x="44" y="118" width="12" height="16" rx="2" fill="#7c4a24"/><path d="M50 18 22 58h14L16 90h16L8 122h84L68 90h16L64 58h14Z" fill="#166534"/><path d="M50 18 36 40l14-4 14 4Z" fill="#15803d"/><path d="M30 62c14 6 28 6 40-2M24 94c18 8 36 8 52-2" stroke="#fde68a" stroke-width="1.6" fill="none" opacity=".7"/><g>${L.map(([x,y,c])=>`<circle class="lt" cx="${x}" cy="${y}" r="3" fill="${c}"/>`).join("")}</g><path class="star" d="m50 4 3.5 7.5 8 .8-6 5.4 1.8 7.8L50 21.5l-7.3 4 1.8-7.8-6-5.4 8-.8Z" fill="#fbbf24"/></svg>`;};
 function lights(){const n=Math.max(14,Math.round(innerWidth/48)),w=1000,step=w/n;let d="M0 4",b="";
  for(let i=0;i<n;i++){const x0=i*step,x1=x0+step;d+=` Q${(x0+x1)/2} 16 ${x1} 4`;b+=`<ellipse class="b" cx="${x0+step/2}" cy="12" rx="2.6" ry="4"/>`;}
  return `<svg viewBox="0 0 1000 26" preserveAspectRatio="none"><path class="w" d="${d}"/>${b}</svg>`;}
 function decorate(){let on=false;try{on=typeof isWinter==="function"&&isWinter();}catch(e){}if(!on)return;
  if(!document.querySelector(".xmLights")){const el=document.createElement("div");el.className="xmLights";el.setAttribute("aria-hidden","true");el.innerHTML=lights();document.body.appendChild(el);
   addEventListener("resize",()=>{el.innerHTML=lights();});}
  if(!document.querySelector(".xmSnow")){const s=document.createElement("div");s.className="snow xmSnow";s.setAttribute("aria-hidden","true");s.innerHTML="<i></i><i></i><i></i>";document.body.appendChild(s);}
  if(!document.querySelector(".xmCorner")){const t=document.createElement("div");t.innerHTML=tree("xmCorner");document.body.appendChild(t.firstChild);}
  const side=document.getElementById("side");if(side&&!side.querySelector(".xmTree")){const f=side.querySelector(".sidefoot");const t=document.createElement("div");t.innerHTML=tree("");const svg=t.firstChild;if(f)side.insertBefore(svg,f);else side.appendChild(svg);}
  const tb=document.querySelector(".topbar");if(tb&&!tb.querySelector(".xmMini")){const t=document.createElement("div");t.innerHTML=tree("xmMini");const k=tb.querySelector("#kbm");tb.insertBefore(t.firstChild,k||null);}}
 if(typeof render==="function"){const r0=render;render=function(){const out=r0.apply(this,arguments);try{decorate();}catch(e){}return out;};}
 try{decorate();}catch(e){}
})();
