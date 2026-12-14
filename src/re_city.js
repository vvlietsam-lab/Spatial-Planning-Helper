/* ===== RE ↔ CityStage mapping: which 3D city scene acts out each lecture, reading and tool page. ===== */
(function(){const c=CT.get("re");if(!c)return;
 c.city={
  lec:{1:"market-clearing",2:"rental-sell-off",3:"retail-agglomeration",4:"capital-qe",5:"q4-demand-down",6:"zoning-inelastic",7:"stalled-sites"},
  read:{l1s:"market-clearing",g07:"q4-demand-up",g14:"market-clearing",l2a:"rental-sell-off",l2s:"stalled-sites",cv26:"rental-sell-off",hr20:"rental-sell-off",l3s:"retail-agglomeration",ki20:"retail-agglomeration",tp22:"retail-agglomeration",l4s:"capital-qe",hw05:"capital-qe",hnz24:"flood-shock",l5s:"q4-demand-down",kj12:"energy-label",be23:"q4-demand-down",l6s:"zoning-inelastic",gg18:"zoning-inelastic",wi16:"capital-qe",mb23:"stalled-sites",klo85:"stalled-sites",bmd21:"stalled-sites"},
  views:{shocks:"market-clearing",calc:"market-clearing",numbers:"tour",exam:"idle",quiz:"tour",open:"tour",cards:"tour",lit:"tour",lectures:"tour",sheets:"market-clearing"},
  rules:[[/interest rates? rise/i,"market-clearing"]]};
})();
