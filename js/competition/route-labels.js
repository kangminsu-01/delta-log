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
 // One tournament view for LOG and HUB. Link only athletes present in adjacent rounds.
 function bracket(columns,podium,t){
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const bronze=columns.find(c=>c.bronze),final=columns.find(c=>c.final);
  const parts=columns.filter(c=>!final||!c.bronze);
  const html=parts.map((column,i)=>{
   const cards=(c)=>c.cards.map(card=>{
    const rows=card.entries.map(r=>{
     const win=r.place===1||r.advanced===true;
     const meta=[normalize(r.lane),r.country,card.entries.length>2&&r.place?'#'+r.place:''].filter(Boolean).join(' · ');
     return '<div class="race315-row" data-person="'+esc(r.id)+'"><span><small>'+esc(meta)+'</small>'+esc(r.name)+'</span><b class="'+(win?'race315-win':'')+'">'+esc(r.time||'—')+'</b></div>';
    });
    if(card.unpaired&&rows.length===1)rows.push('<div class="race315-row race315-unknown"><span>'+t('상대 미확인','Unknown opponent')+'</span><b>—</b></div>');
    return '<div class="race315-match"'+(c.bronze?' data-bronze="true"':'')+'>'+rows.join('')+'</div>';
   }).join('');
   return '<section class="race315-col"><h3>'+esc(column.title)+'</h3><div class="race315-stack">'+cards(column)+(column.final&&bronze?'<div><h3>'+esc(bronze.title)+'</h3>'+cards(bronze)+'</div>':'')+'</div></section>';
  }).join('');
  const medals=podium.filter(r=>r.rank>0&&r.rank<=3).sort((a,b)=>a.rank-b.rank).map(r=>'<div><b>#'+esc(r.rank)+'</b><span>'+esc(r.name)+'</span><b>'+esc(r.time||'')+'</b></div>').join('');
  return '<div class="race315-scroll" tabindex="0" role="region" aria-label="'+t('토너먼트 대진표','Tournament bracket')+'"><div class="race315-grid"><svg aria-hidden="true"></svg>'+html+'</div></div>'+(medals?'<section class="race315-podium"><h3>'+t('최종 순위','Final standings')+'</h3>'+medals+'</section>':'');
 }
 function connect(root){
  for(const grid of root.querySelectorAll('.race315-grid')){
   if(grid.dataset.bound)continue;
   grid.dataset.bound='1';
   const svg=grid.querySelector('svg');
   function draw(){
    if(!grid.isConnected||!grid.offsetWidth)return;
    const box=grid.getBoundingClientRect(),cols=[...grid.querySelectorAll('.race315-col')];
    svg.replaceChildren();
    for(let i=1;i<cols.length;i++){
     const prev=new Map();
     for(const r of cols[i-1].querySelectorAll('[data-person]')){
      const id=r.dataset.person;
      if(id)prev.set(id,prev.has(id)?null:r.closest('.race315-match'));
     }
     for(const target of cols[i].querySelectorAll('.race315-match:not([data-bronze])')){
      const sources=new Set([...target.querySelectorAll('[data-person]')].map(r=>prev.get(r.dataset.person)).filter(Boolean));
      for(const source of sources){
       const a=source.getBoundingClientRect(),b=target.getBoundingClientRect(),x=a.right-box.left,y=a.top+a.height/2-box.top,z=b.left-box.left,w=b.top+b.height/2-box.top;
       const p=document.createElementNS(svg.namespaceURI,'path');
       p.setAttribute('d','M'+x+' '+y+'H'+(x+z)/2+'V'+w+'H'+z);svg.append(p);
      }
     }
    }
   }
   if(typeof ResizeObserver!=='undefined'){
    const ro=new ResizeObserver(()=>{if(!grid.isConnected)ro.disconnect();else draw();});ro.observe(grid);
   }
   requestAnimationFrame(draw);
  }
 }
 window.deltaCompetitionRoute={normalize,label,bracket,connect};
})();
