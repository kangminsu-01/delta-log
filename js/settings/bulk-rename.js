// 과거 훈련 및 자동완성 설정의 장소·파트 구간을 정확히 일치하는 이름만 일괄 변경한다.
(()=>{
 const t=(ko,en)=>document.documentElement.lang==='ko'?ko:en;
 const norm=v=>String(v??'').normalize('NFC').trim().replace(/\s+/g,' ').toUpperCase();
 const segment=w=>w.speedSub||w.exercise||[w.partStart,w.partEnd].filter(Boolean).join('-');
 const partial=w=>w.category==='Speed'&&typeOf(w)==='partial';
 function unique(values){return [...new Map(values.filter(v=>String(v??'').trim()).map(v=>[norm(v),String(v).trim()])).values()].sort((a,b)=>a.localeCompare(b));}
 function names(kind){return kind==='venue'?unique([...workouts.map(w=>trainingVenue(w)),...(profile.speedMeets||[]).map(m=>m.venue||m.location),...(Array.isArray(profile.favoriteTrainingLocations)?profile.favoriteTrainingLocations:[])]):unique([...partSegments(),...workouts.filter(partial).map(segment)]);}
 function planned(kind,old,next){
  const same=v=>norm(v)===norm(old),match=w=>kind==='venue'?same(trainingVenue(w)):partial(w)&&same(segment(w));
  const ws=workouts.map(w=>{if(!match(w))return w;if(kind==='venue')return {...w,location:next};const [partStart,partEnd]=next.split('-');return {...w,speedSub:next,exercise:same(w.exercise)?next:w.exercise,partStart,partEnd};});
  let p={...profile},settings=0;
  if(kind==='venue'){if(Array.isArray(profile.speedMeets))p.speedMeets=profile.speedMeets.map(m=>{if(!same(m.venue||m.location))return m;settings++;return {...m,venue:next,location:next};});if(Array.isArray(profile.favoriteTrainingLocations)){const seen=new Set();p.favoriteTrainingLocations=profile.favoriteTrainingLocations.map(v=>{if(!same(v))return v;settings++;return next;}).filter(v=>{const key=norm(v);if(!key||seen.has(key))return false;seen.add(key);return true;}).slice(0,2);}}
  else{const parts=partSegments();settings=parts.filter(same).length;p.partSegments=normalizePartSegments([...parts.map(v=>same(v)?next:v),next]);}
  return {ws,p,count:workouts.filter(match).length,settings};
 }
 function mount(panel){
  const cards=[];for(const kind of ['venue','part']){
   const card=document.createElement('div');card.className='card';card.id=kind==='venue'?'renameVenueCard31321':'renamePartCard31321';card.translate=false;const title=document.createElement('h2'),old=document.createElement('select'),name=document.createElement('input'),button=document.createElement('button');button.type='button';button.className='secondary-button';button.style.width='100%';const count=document.createElement('p');count.className='rename-matching-count';count.setAttribute('role','status');card.append(title,old,name,count,button);panel.append(card);const showCount=()=>{const n=old.value?planned(kind,old.value,old.value):null;count.textContent=n?t('훈련 '+n.count+'개 · 대회/설정 '+n.settings+'개',n.count+' workouts · '+n.settings+' events/settings'):t('변경할 항목을 선택하세요.','Select an item to rename.');};old.addEventListener('change',showCount);
   const refresh=()=>{title.textContent=kind==='venue'?t('훈련 장소 일괄 변경','Rename training venue'):t('파트 구간 일괄 변경','Rename part segment');name.placeholder=kind==='venue'?t('새 장소 이름','New venue name'):t('시작-끝 (예: START-DYNO)','Start-end (e.g. START-DYNO)');button.textContent=t('일괄 변경','Rename all');const value=old.value;old.replaceChildren(new Option(t('변경할 항목 선택','Select item'),''),...names(kind).map(v=>new Option(v,v)));if([...old.options].some(o=>o.value===value))old.value=value;showCount();};cards.push(refresh);
   button.onclick=()=>{if(!approved||!activeUser)return;const from=old.value,raw=name.value.normalize('NFC').trim().replace(/\s+/g,' '),to=kind==='part'?normalizePartSegments([raw])[0]:raw;if(!from||!to||to.length>100||to===from)return alert(t('유효한 새 이름을 입력해 주세요.','Enter a valid new name.'));const {ws,p,count,settings}=planned(kind,from,to);if(!confirm(t(from+' → '+to+'\n훈련 '+count+'개 · 설정/대회 '+settings+'개를 변경합니다. 임시저장 기록은 변경하지 않습니다.',from+' → '+to+'\n'+count+' records and '+settings+' settings/events. Drafts are not changed.')))return;
    const oldW=JSON.stringify(workouts),oldP=JSON.stringify(profile);try{accountStore.setItem('trainingWorkouts',JSON.stringify(ws));accountStore.setItem('trainingProfile',JSON.stringify(p));}catch{try{accountStore.setItem('trainingWorkouts',oldW);accountStore.setItem('trainingProfile',oldP);}catch{}return alert(t('저장 실패','Save failed'));}workouts=ws;profile=p;name.value='';window.deltaBulkRenameRefresh();renderAll();window.deltaProfileRefresh?.();
   };
  }
  window.deltaBulkRenameRefresh=()=>cards.forEach(fn=>fn());window.deltaBulkRenameRefresh();new MutationObserver(window.deltaBulkRenameRefresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 }
 window.deltaBulkRenameMount=mount;
})();
