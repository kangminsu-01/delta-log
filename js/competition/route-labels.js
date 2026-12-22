// Preserve the original source value in imported results; use A/B route labels in the UI.
(function(){
 function normalize(value){
  const lane=String(value??'').trim().toUpperCase();
  if(lane==='RED')return 'A';
  if(lane==='BLUE')return 'B';
  return lane;
 }
 function label(value,language=document.documentElement.lang){
  const route=normalize(value);
  if(!/^[ABCD]$/.test(route))return route;
  return language==='ko'?route+'루트':'Route '+route;
 }
 window.deltaCompetitionRoute={normalize,label};
})();
