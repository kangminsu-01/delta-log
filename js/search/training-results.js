// 검색 전용 훈련 카드. 홈/훈련 입력/통계 렌더러는 변경하지 않는다.
// 검색 필터에 들어온 실제 기록 ID만 선택한다. 세트·슈퍼세트 체크는 하위 ID의 묶음 선택이다.
(function(){
 const t=(ko,en)=>dlText(ko,en), id=w=>String(w.id), sessionKey=w=>JSON.stringify([w.date,String(w.sessionNumber||'1'),w.sessionPeriod||'',w.category]);
 const element=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n;};
 const sets=w=>Math.max(1,Number(w.sets)||1);
 const name=w=>String(w.exercise||'').trim().replace(/\s+/g,' ').toUpperCase();
 const role=w=>w.weightRole==='main'?t('메인','Main'):w.weightRole==='accessory'?t('보조','Accessory'):t('미분류','Unclassified');
 const typeLabel=w=>typeOf(w)==='full'?t('풀루트','Full route'):typeOf(w)==='partial'?t('파트','Part'):typeOf(w)==='tempo'?t('템포','Tempo'):t('미분류','Unclassified');
 const modeLabel=w=>speedLoadText(w);
 const mapGroups=(rows,key)=>{const map=new Map();for(const w of rows){const k=key(w);if(!map.has(k))map.set(k,[]);map.get(k).push(w);}return map;};
 function sessions(rows){return mapGroups(sorted(rows),sessionKey);}
 // 같은 슈퍼세트 조합을 여러 세트에 걸쳐 표시하되, 날짜/세션이 다른 기록은 절대 합치지 않는다.
 function weightGroups(rows,all){
  const peers=all.filter(w=>sessionKey(w)===sessionKey(rows[0])&&w.category==='Weights');
  const signature=w=>JSON.stringify([name(w),w.weightRole||'']);
  const pairs=mapGroups(peers.filter(w=>w.supersetId),w=>String(w.supersetId));
  const pairedKey=w=>{const group=pairs.get(String(w.supersetId))||[w];return 'superset:'+JSON.stringify([...new Set(group.map(signature))].sort());};
  return mapGroups(rows,w=>w.supersetId?pairedKey(w):'exercise:'+signature(w));
 }
 function speedGroups(rows){return mapGroups(rows,w=>w.speedSupersetId&&!w.meetId?'superset:'+w.speedSupersetId:
  isFull(w)?'full:'+fullKey(w):isPartRecord(w)?'part:'+partTrainingKey(w):'other:'+JSON.stringify([typeOf(w),w.exercise,w.speedSub,...speedLoadSignature(w),w.meetId||'']));}
 function detail(parent,cls,label,meta,open=false){
  const d=element('details',cls),h=element('summary','search-card-summary'),labelBox=element('span','search-card-label',label);
  h.append(labelBox);if(meta)h.append(element('span','search-card-meta',meta));
  const b=element('div','search-card-body');b.dataset.searchChild='1';d.open=open;d.append(h,b);parent.append(d);return {d,h,b};
 }
 function weightSetRows(rows,parent,original=rows){
  let n=1;
  // 기존 세트 순서가 있으면 유지하고, 없는 과거 값은 원래 workouts 순서를 유지한다.
  const rank=new Map(workouts.map((w,i)=>[id(w),i])), order=items=>[...items].sort((a,b)=>(Number.isFinite(a.eaSaved)&&Number.isFinite(b.eaSaved)?a.eaSaved-b.eaSaved:0)||(rank.get(id(a))??0)-(rank.get(id(b))??0));
  const labels=new Map();for(const w of order(original)){const size=sets(w);labels.set(id(w),size===1?'SET '+n:'SET '+n+'–'+(n+size-1));n+=size;}
  for(const w of order(rows)){const label=labels.get(id(w))||'SET';
   const {b}=detail(parent,'compact-set weight-set-row search-weight-set',label,[w.weight+' kg'+(w.weightEA?' EA':''),w.reps+' '+weightUnit315(w)+(w.repsEA?' EA':'')].join(' · '));
   renderWorkouts([w],b);
  }
 }
 function drawWeights(rows,parent){
  const groups=weightGroups(rows,workouts),allGroups=weightGroups(workouts.filter(w=>sessionKey(w)===sessionKey(rows[0])),workouts);
  const ordered=[...groups].sort(([,a],[,b])=>(a[0].exerciseOrder??0)-(b[0].exerciseOrder??0));
  for(const [key,rs] of ordered){
   const total=rs.reduce((sum,w)=>sum+sets(w),0),meta=t(total+'세트',total+' SET'+(total===1?'':'S'));
   if(key.startsWith('superset:')){
    const members=mapGroups(rs,w=>JSON.stringify([w.supersetOrder||0,name(w),w.weightRole||'']));
    const names=[...members.values()].map(a=>a[0].exercise);
    const {b}=detail(parent,'weight-summary search-weight-group search-weight-super',t('슈퍼세트','Superset')+' · '+names.join(' + '),meta,bulkMode);
    for(const m of members.values()){const count=m.reduce((s,w)=>s+sets(w),0);const {b:inner}=detail(b,'weight-summary search-weight-group',m[0].exercise+' · '+role(m[0]),t(count+'세트',count+' SETS'),bulkMode);weightSetRows(m,inner,(allGroups.get(key)||m).filter(w=>name(w)===name(m[0])&&w.weightRole===m[0].weightRole&&String(w.supersetOrder||0)===String(m[0].supersetOrder||0)));}
   }else{
    const {b}=detail(parent,'weight-summary search-weight-group',rs[0].exercise+' · '+role(rs[0]),meta,bulkMode);weightSetRows(rs,b,allGroups.get(key)||rs);
   }
  }
 }
 function drawSpeed(rows,parent){
  for(const [key,rs] of speedGroups(rows)){
   const w=rs[0];
   if(key.startsWith('superset:')){const b=element('div','search-speed-group');b.dataset.searchChild='1';parent.append(b);renderWorkouts(rs,b);continue;}
   const label=[typeLabel(w),modeLabel(w),typeOf(w)==='partial'?w.speedSub||w.exercise:typeOf(w)==='tempo'?w.speedSub||w.exercise:''].filter(Boolean).join(' · ');
   if(isFull(w)){
    // 기존 풀루트 카드의 시도 번호, 반응시간, 순기록, PB 비율 표시 유지.
    const labelEl=element('p','search-speed-label',label),b=element('div','search-speed-group');b.dataset.searchChild='1';parent.append(labelEl,b);renderWorkouts(rs,b);
   }else if(isPartRecord(w)){
    const count=new Set(rs.map(partSetKey)).size;
    const {b,h}=detail(parent,'weight-summary search-speed-part',label,t(count+'세트 · '+rs.length+'회',count+' SETS · '+rs.length+' REPS'),bulkMode);h.querySelector('.search-card-meta').append(speedFailureBadge(rs));renderWorkouts(rs,b);
   }else{
    // 템포 및 초기 데이터도 개별 시도 항목이 항상 보이게 구성.
    const {b,h}=detail(parent,'weight-summary search-speed-other',label,t(rs.length+'회',rs.length+' ATTEMPTS'),bulkMode);if(['tempo','partial'].includes(typeOf(w)))h.querySelector('.search-card-meta').append(speedFailureBadge(rs));
    if(typeOf(w)==='tempo')renderWorkouts(rs,b);else rs.forEach((x,i)=>{const result=x.failed?'F':x.attemptCode|| (x.time==null?'N':fmt(x.time));const {b:inner}=detail(b,'compact-set search-speed-attempt','ATTEMPT '+(i+1),result);renderWorkouts([x],inner);});
   }
  }
 }
 // 개별 체크박스 및 상위 체크박스의 전체/부분 선택 상태를 동기화.
 let controls=[],matchingIds=[],limit=20,lastCriteria=null,lastMatches=null;
 const actualSession=w=>JSON.stringify([w.date,String(w.sessionNumber||'unassigned')]);
 // 카테고리별 카드는 유지하되 페이지 계산은 실제 날짜+세션 단위로 한다.
 function pageSessions(rows,max){const result=[],keys=new Set();for(const [k,rs] of sessions(rows)){const key=actualSession(rs[0]);if(!keys.has(key)&&keys.size>=max)continue;keys.add(key);result.push([k,rs]);}return result;}

 const sync=()=>{const box=$('searchResults');for(const b of box.querySelectorAll('[data-pick]'))b.checked=selectedRecords.has(b.dataset.pick);
  for(const {input,ids} of controls){const n=ids.filter(x=>selectedRecords.has(x)).length;input.checked=n===ids.length&&ids.length>0;input.indeterminate=n>0&&n<ids.length;input.setAttribute('aria-checked',input.indeterminate?'mixed':String(input.checked));}
  updateBulkCount();
 };
 function select(ids,on){if(typeof searchComposing!=='undefined'&&(searchComposing||searchTimer!==null))return;for(const k of ids){if(on)selectedRecords.add(k);else selectedRecords.delete(k);}sync();}
 function check(input,label){
  input.type='checkbox';input.classList.add('search-record-check');input.setAttribute('aria-label',label);input.title=label;
  input.addEventListener('click',e=>e.stopPropagation());
  input.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')e.stopPropagation();});
  return input;
 }
 function decorate(box,visibleIds){
  controls=[];
  const renderedIds=new Set(visibleIds);
  // 필터 변경 뒤 숨겨진 기록을 의도치 않게 삭제하지 않게 선택을 현재 검색 결과에 한정한다.
  for(const k of [...selectedRecords])if(!renderedIds.has(k))selectedRecords.delete(k);
  if(!bulkMode){sync();return;}
  for(const input of box.querySelectorAll('[data-pick]')){
   check(input,t('이 기록 선택','Select this record'));
   input.onchange=()=>select([input.dataset.pick],input.checked);
  }
  // 가장 안쪽부터 처리한다. 개별 풀루트/웨이트의 체크는 접힌 헤더로 이동,
  // 부분 세트의 다중 REP은 세트 헤더 전체 체크와 개별 REP 체크를 함께 제공한다.
  for(const d of [...box.querySelectorAll('details')].reverse()){
   const summary=[...d.children].find(e=>e.tagName==='SUMMARY');if(!summary)continue;
   const picks=[...d.querySelectorAll('[data-pick]')],ids=[...new Set(picks.map(b=>b.dataset.pick))];if(!ids.length)continue;
   const leaf=d.classList.contains('compact-set')&&picks.length===1&&picks[0].closest('details')===d;
   if(leaf){
    const input=picks[0],parent=input.parentElement;
    summary.prepend(input);if(parent.tagName==='LABEL'&&!parent.querySelector('input'))parent.remove();
    summary.classList.add('search-selectable-summary');
   }else{
    const input=check(element('input'),t('표시된 묶음 전체 선택','Select all displayed records in this group'));input.dataset.searchPickGroup='1';
    controls.push({input,ids});input.onchange=()=>select(ids,input.checked);
    summary.prepend(input);summary.classList.add('search-selectable-summary');
   }
  }
  sync();
 }
 function render(rows,box,criteria=''){
  if(criteria!==lastCriteria){limit=20;lastCriteria=criteria;}
  lastMatches=rows;matchingIds=[...new Set(rows.map(id))];
  const count=new Set(rows.map(actualSession)).size;
  // 검색에서 펼친 카드 상태를 잃지 않도록 이전 그룹의 표시 순서/키를 저장한다.
  const before=new Map([...box.querySelectorAll('details[data-search-key]')].map(d=>[d.dataset.searchKey,d.open]));
  box.replaceChildren();
  if(!rows.length){box.append(element('p','',t('검색 결과가 없습니다.','No workouts found.')));decorate(box,[]);return;}
  for(const [k,rs] of pageSessions(rows,limit)){
   const w=rs[0],sec=element('section','search-training-group'),title=element('h3','search-session-title',w.date+' · '+t('세션 ','Session ')+(w.sessionNumber||'1'));
   sec.dataset.searchSession=k;sec.append(title);if(!bulkMode&&window.deltaOpenSessionEditor&&rs.some(x=>!x.meetId)){const b=element("button","secondary-button session-edit-button316 search-edit-session",t("세션 수정","Edit session"));b.type="button";b.onclick=()=>window.deltaOpenSessionEditor(w.date,String(w.sessionNumber||"unassigned"));title.append(b);}box.append(sec);
   if(w.category==='Weights')drawWeights(rs,sec);
   else if(w.category==='Speed')drawSpeed(rs,sec);
   else {for(const activity of window.deltaActivityGroups331(rs).values()){const d=window.deltaRenderRecentActivity331(activity,sec,true);d.open=bulkMode;}}
   // 세부 필터나 재렌더링 후 동일한 카드의 펼침 상태 유지. 새 선택 모드 진입 시 묶음은 기본적으로 열린다.
   for(const [i,d] of [...sec.querySelectorAll('details')].entries()){const text=d.querySelector('summary')?.textContent||'';d.dataset.searchKey=JSON.stringify([k,i,text]);if(before.has(d.dataset.searchKey)&&!bulkMode)d.open=before.get(d.dataset.searchKey);}
  }
  if(count>limit){const more=element('button','secondary-button search-more',t('더 보기','Load more')+' ('+Math.min(limit,count)+' / '+count+t(' 세션',' sessions')+')');more.type='button';more.onclick=()=>{if(typeof flushTrainingSearch==='function'&&!flushTrainingSearch())return;if(criteria!==lastCriteria||rows!==lastMatches)return;limit+=20;render(rows,box,criteria);};box.append(more);}
  decorate(box,matchingIds);
 }
 selectVisible=function(on){if(typeof flushTrainingSearch==='function'&&!flushTrainingSearch())return;select(matchingIds,on);};
 window.deltaSearchTraining={render,weightGroups,speedGroups,sessions,pageSessions,sync,select,decorate};
 if($('searchResults'))renderSearch();
})();
