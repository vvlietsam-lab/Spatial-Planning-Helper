/* ===== Small chart helpers for course pages (inline SVG, theme-aware). Used by RE lecture files. ===== */
var CHART=(function(){
 const COLS=["var(--course,#0e7490)","var(--course2,#f59e0b)","var(--good,#16a34a)","var(--info,#2563eb)","var(--warn,#d97706)","var(--muted,#888)"];
 const nice=v=>{if(v<=0)return 1;const e=Math.pow(10,Math.floor(Math.log10(v))),m=v/e;return (m<=1?1:m<=2?2:m<=2.5?2.5:m<=5?5:10)*e;};
 const f=(v,d)=>typeof v==="number"?v.toLocaleString("en-GB",{maximumFractionDigits:d==null?2:d}):v;
 /* line chart: xs = labels, series = [[name, [values], colour?]], opts {unit, ymin, ymax, note} */
 function line(xs,series,o){o=o||{};const W=560,H=250,L=48,R=110,T=16,B=36,iw=W-L-R,ih=H-T-B;
  const all=series.flatMap(s=>s[1]).filter(v=>v!=null);const y0=o.ymin!=null?o.ymin:Math.min(0,...all),y1=o.ymax!=null?o.ymax:nice(Math.max(...all)*1.05);
  const X=i=>L+(xs.length<2?0:i*iw/(xs.length-1)),Y=v=>T+ih-(v-y0)/(y1-y0)*ih;const ticks=4;let g="";
  for(let k=0;k<=ticks;k++){const v=y0+(y1-y0)*k/ticks;g+=`<line x1="${L}" x2="${L+iw}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="var(--line,#ddd)" stroke-width="1"/><text x="${L-6}" y="${(Y(v)+4).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--muted)">${f(v,0)}</text>`;}
  xs.forEach((x,i)=>{g+=`<text x="${X(i).toFixed(1)}" y="${H-B+16}" text-anchor="middle" font-size="10" fill="var(--muted)">${x}</text>`;});
  series.forEach((s,si)=>{const c=s[2]||COLS[si%COLS.length];const pts=s[1].map((v,i)=>v==null?null:[X(i),Y(v)]).filter(Boolean);
   g+=`<g class="wb" style="--i:${si}"><polyline fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round" points="${pts.map(p=>p[0].toFixed(1)+","+p[1].toFixed(1)).join(" ")}"/>${pts.map((p,i)=>`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5" fill="${c}"><title>${s[0]} ${xs[i]}: ${f(s[1][i])}${o.unit||""}</title></circle>`).join("")}`;
   const lp=pts[pts.length-1];g+=`<text x="${(lp[0]+8).toFixed(1)}" y="${(lp[1]+4).toFixed(1)}" font-size="11" font-weight="600" fill="${c}">${s[0]}</text></g>`;});
  return `<svg viewBox="0 0 ${W} ${H+(o.note?16:0)}" class="wbsvg" role="img" aria-label="${o.label||"Line chart"}">${g}${o.yt?`<text x="${L}" y="10" font-size="10" fill="var(--muted)">${o.yt}</text>`:""}${o.note?`<text x="${L}" y="${H+10}" font-size="10" fill="var(--muted)">${o.note}</text>`:""}</svg>`;}
 /* horizontal bar chart: rows = [[label, value, colour?, valueLabel?]], opts {max, unit, note} */
 function bars(rows,o){o=o||{};const W=560,lw=o.lw||210,bh=20,gap=10,T=8;const H=T+rows.length*(bh+gap)+(o.note?22:4);const mx=o.max||Math.max(...rows.map(r=>Math.abs(r[1])))*1.1;const iw=W-lw-70;
  const neg=rows.some(r=>r[1]<0);const x0=neg?lw+iw/2:lw;const sc=neg?iw/2/mx:iw/mx;
  const g=rows.map((r,i)=>{const y=T+i*(bh+gap),c=r[2]||COLS[0],w=Math.abs(r[1])*sc,x=r[1]<0?x0-w:x0;return `<g class="wb" style="--i:${i}"><text x="${lw-8}" y="${y+14}" text-anchor="end" font-size="11" fill="var(--ink)">${r[0]}</text><rect x="${x.toFixed(1)}" y="${y}" width="${Math.max(w,1).toFixed(1)}" height="${bh}" rx="4" fill="${c}" opacity=".85"/><text x="${(r[1]<0?x-6:x+w+6).toFixed(1)}" y="${y+14}" text-anchor="${r[1]<0?"end":"start"}" font-size="11" font-weight="600" fill="var(--ink)">${r[3]!=null?r[3]:f(r[1])+(o.unit||"")}</text></g>`;}).join("");
  return `<svg viewBox="0 0 ${W} ${H}" class="wbsvg" role="img" aria-label="${o.label||"Bar chart"}">${neg?`<line x1="${x0}" x2="${x0}" y1="${T-4}" y2="${H-(o.note?22:4)}" stroke="var(--muted)" stroke-width="1"/>`:""}${g}${o.note?`<text x="8" y="${H-6}" font-size="10" fill="var(--muted)">${o.note}</text>`:""}</svg>`;}
 /* grouped vertical bars: cats = labels, groups = [[name,[values],colour?]] */
 function cols(cats,groups,o){o=o||{};const W=560,H=240,L=44,T=14,B=44,iw=W-L-12,ih=H-T-B;const mx=o.max||nice(Math.max(...groups.flatMap(g=>g[1]))*1.05);const cw=iw/cats.length,bw=Math.min(28,(cw-14)/groups.length);let g="";
  for(let k=0;k<=4;k++){const v=mx*k/4,y=T+ih-ih*k/4;g+=`<line x1="${L}" x2="${L+iw}" y1="${y.toFixed(1)}" y2="${y.toFixed(1)}" stroke="var(--line,#ddd)"/><text x="${L-6}" y="${(y+4).toFixed(1)}" text-anchor="end" font-size="10" fill="var(--muted)">${f(v,o.dec==null?1:o.dec)}${o.unit||""}</text>`;}
  cats.forEach((c,ci)=>{const x0=L+ci*cw+(cw-bw*groups.length)/2;groups.forEach((gr,gi)=>{const v=gr[1][ci];if(v==null)return;const h=v/mx*ih;g+=`<rect class="wb" style="--i:${ci}" x="${(x0+gi*bw).toFixed(1)}" y="${(T+ih-h).toFixed(1)}" width="${(bw-3).toFixed(1)}" height="${h.toFixed(1)}" rx="3" fill="${gr[2]||COLS[gi%COLS.length]}" opacity=".85"><title>${gr[0]} · ${c}: ${f(v)}${o.unit||""}</title></rect>`;});
   g+=`<text x="${(L+ci*cw+cw/2).toFixed(1)}" y="${H-B+15}" text-anchor="middle" font-size="10" fill="var(--muted)">${c}</text>`;});
  const lg=groups.map((gr,gi)=>`<rect x="${L+gi*150}" y="${H-14}" width="10" height="10" rx="2" fill="${gr[2]||COLS[gi%COLS.length]}"/><text x="${L+gi*150+14}" y="${H-5}" font-size="10" fill="var(--ink)">${gr[0]}</text>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" class="wbsvg" role="img" aria-label="${o.label||"Column chart"}">${g}${lg}</svg>`;}
 return {line,bars,cols,COLS};})();
