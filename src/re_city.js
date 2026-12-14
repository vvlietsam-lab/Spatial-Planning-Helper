/* ===== RE ↔ CityStage mapping: which 3D city scene acts out each lecture, reading and tool page. ===== */
(function(){const c=CT.get("re");if(!c)return;
 c.city={
  lec:{1:"market-clearing",2:"rental-sell-off",3:"retail-drivers",4:"capital-qe",5:"valuation",6:"zoning-inelastic",7:"stalled-sites"},
  read:{l1s:"special-good",g07:"kinked-supply",g14:"boom-bust",l2a:"rental-sell-off",l2s:"housing-obstacles",cv26:"rental-sell-off",hr20:"regulated-marketization",l3s:"retail-drivers",ki20:"retail-agglomeration",tp22:"retail-vacancy-owners",l4s:"capital-qe",hw05:"four-asset-markets",hnz24:"flood-shock",l5s:"valuation",kj12:"energy-label",be23:"q4-demand-down",l6s:"zoning-inelastic",gg18:"mppc",wi16:"builders-oversupply",mb23:"vertical-integration",klo85:"stalled-sites",bmd21:"stalled-sites"},
  views:{shocks:"market-clearing",calc:"valuation",numbers:"tour",exam:"idle",quiz:"tour",open:"tour",cards:"tour",lit:"tour",lectures:"tour",sheets:"market-clearing"},
  rules:[],
  hotspots:[
   {id:"hs-l1",at:"church",title:"L1 · Introduction",subtitle:"Special good, three markets, 4Q model",icon:"slides",go:["re-lecture","1"],scene:"market-clearing",text:"Real estate as a special good; space, asset and construction markets; the 4Q model."},
   {id:"hs-l2",at:"newbuild",title:"L2 · Rental housing",subtitle:"Capital Value · Hochstenbach & Ronald",icon:"slides",go:["re-lecture","2"],scene:"rental-sell-off",text:"Rents rise while capital waits: sell-offs, regulation and obstacles to building."},
   {id:"hs-l3",at:"shopping",title:"L3 · Retail",subtitle:"Kickert et al. · Talen & Park",icon:"slides",go:["re-lecture","3"],scene:"retail-drivers",text:"Demographics, consumer behaviour and technology shrink and concentrate retail."},
   {id:"hs-l4",at:"bank",title:"L4 · Investment markets",subtitle:"Hudson-Wilson et al. · Holtermans et al.",icon:"slides",go:["re-lecture","4"],scene:"capital-qe",text:"The search for yield: P = R / Y, why (not) real estate, QE and leverage."},
   {id:"hs-l5",at:"offices",title:"L5 · Offices",subtitle:"Kok & Jennen · Bergeaud et al.",icon:"slides",go:["re-lecture","5"],scene:"valuation",text:"Valuation methods, office supply, energy labels and telework."},
   {id:"hs-l6",at:"edge",title:"L6 · Construction markets",subtitle:"Glaeser & Gyourko · Wissoker · Meijer & Buitelaar",icon:"slides",go:["re-lecture","6"],scene:"zoning-inelastic",text:"Inelastic, asymmetric supply; plan capacity is necessary but not sufficient."},
   {id:"hs-sheets",at:"central-station",title:"Cheat sheets",subtitle:"Exam prep",icon:"quiz",go:["re-sheets","0"],text:"Eleven one-page sheets to write out before the exam."}]};
})();
