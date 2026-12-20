// 홈 기록 선택: 일간, 현재 기간 요약, 최근 5일의 선택 상태와 삭제 범위를 완전히 분리한다.
// 데이터 변경은 기존 persist 경로로만 수행하고 대회 및 세션 메모는 삭제하지 않는다.
(function(){
 const t=(ko,en)=>dlText(ko,en);
 const roots=['dailyWorkouts','dlMonths','recentWorkouts'];
 const states=new Map();
 const recordId=w=>String(w.id);
 function scopeSnapshot(root,rows=workouts){
  const owner=approved&&activeUser?String(activeUser.id):'';
  let key='',match=()=>false;
  if(root==='dailyWorkouts'){const date=selectedDate;key=date;match=w=>w.date===date;}
  else if(root==='dlMonths'){
   const range=calendarBounds(),sport=$('monthSport').value;
   key=JSON.stringify([range.start,range.end,sport]);
   match=w=>w.date>=range.start&&w.date<range.end&&(!sport||w.category===sport);
  }else if(root==='recentWorkouts'){
   const dates=[...new Set(sorted(rows).map(w=>w.date))].slice(0,5);
   const days=new Set(dates);key=JSON.stringify(dates);match=w=>days.has(w.date);
  }
  const ids=new Set(owner?rows.filter(w=>w.id!=null&&!w.meetId&&match(w)).map(recordId):[]);
  return {key:JSON.stringify([owner,root,key]),ids};
 }
 function state(root){
  const scope=scopeSnapshot(root);let s=states.get(root);
  if(!s||s.key!==scope.key){s={key:scope.key,on:false,chosen:new Set(),ids:scope.ids};states.set(root,s);}
  s.ids=scope.ids;
  for(const id of s.chosen)if(!s.ids.has(id))s.chosen.delete(id);
  if(!s.ids.size){s.on=false;s.chosen.clear();}
  return s;
 }
 function node(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
 function button(label,fn,cls='secondary-button'){const b=node('button',cls,label);b.type='button';b.onclick=fn;return b;}
 function sync(root){
  const el=$(root),s=state(root);
  for(const input of el.querySelectorAll('[data-home-pick]')){
   const ids=input._homeIds||[],n=ids.filter(id=>s.chosen.has(id)).length;
   input.checked=ids.length>0&&n===ids.length;input.indeterminate=n>0&&n<ids.length;
   input.setAttribute('aria-checked',input.indeterminate?'mixed':String(input.checked));
  }
  const del=el.querySelector('[data-home-delete]'),clear=el.querySelector('[data-home-clear]'),all=el.querySelector('[data-home-all]');
  if(del){del.textContent=t('선택 삭제','Delete')+' ('+s.chosen.size+')';del.disabled=!s.chosen.size;}
  if(clear)clear.disabled=!s.chosen.size;
  if(all)all.disabled=!s.ids.size||s.chosen.size===s.ids.size;
 }
 function select(root,ids,on,key){
  const s=state(root);if(!s.on||s.key!==key)return;
  for(const id of ids)if(s.ids.has(id)){if(on)s.chosen.add(id);else s.chosen.delete(id);}
  sync(root);
 }
 function remove(root,key){
  const s=state(root);
  if(!s.on||s.key!==key||!s.chosen.size)return false;
  const ids=new Set([...s.chosen].filter(id=>s.ids.has(id)));
  const count=workouts.filter(w=>!w.meetId&&ids.has(recordId(w))).length;
  if(!count||!confirm(t('선택한 기록 '+count+'개를 삭제할까? 삭제한 기록은 되돌릴 수 없어.','Delete '+count+' selected records? This cannot be undone.')))return false;
  // 다른 날짜/분류로 이동하거나 계정이 바뀐 상태에서는 이전 선택으로 삭제할 수 없다.
  const live=scopeSnapshot(root);if(live.key!==key||[...ids].some(id=>!live.ids.has(id)))return false;
  if(!persist(workouts.filter(w=>w.meetId||!ids.has(recordId(w)))))return false;
  for(const id of ids){selectedRecords.delete(id);for(const scopeState of states.values())scopeState.chosen.delete(id);}
  if(ids.has(String(editingId)))resetForm();
  s.on=false;s.chosen.clear();renderAll();return true;
 }
 function checkbox(root,ids,s,group){
  const input=node('input','home-record-check');input.type='checkbox';input.dataset.homePick='1';input.dataset.homeControl='1';input._homeIds=ids;
  const label=group?t('이 묶음 선택','Select this group'):t('이 기록 선택','Select this record');
  input.setAttribute('aria-label',label);input.title=label;
  input.addEventListener('click',e=>e.stopPropagation());
  input.addEventListener('pointerdown',e=>e.stopPropagation());
  input.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter')e.stopPropagation();});
  input.onchange=()=>select(root,ids,input.checked,s.key);
  return input;
 }
 function decorate(root){
  const el=$(root);if(!el)return;
  const s=state(root);
  for(const n of el.querySelectorAll('[data-home-control]'))n.remove();
  el.classList.toggle('home-select-active',s.on);
  if(!s.ids.size||root==='dlMonths'&&!$('dlMonthly').open)return;
  const bar=node('div','search-selection-bar home-selection-bar');bar.dataset.homeControl='1';bar.setAttribute('translate','no');
  const toggle=button(s.on?t('선택 취소','Cancel'):t('기록 선택','Select records'),()=>{const current=state(root);if(current.key!==s.key)return;current.on=!current.on;current.chosen.clear();decorate(root);});
  toggle.setAttribute('aria-pressed',String(s.on));bar.append(toggle);el.prepend(bar);
  if(!s.on)return;
  const actions=node('div','search-selection-actions');
  const all=button(t('전체 선택','Select all'),()=>select(root,state(root).ids,true,s.key));all.dataset.homeAll='1';
  const clear=button(t('선택 해제','Clear selection'),()=>select(root,state(root).ids,false,s.key));clear.dataset.homeClear='1';
  const del=button('',()=>remove(root,s.key),'delete');del.dataset.homeDelete='1';
  actions.append(all,clear,del);bar.append(actions);
  const count=node('p','home-selection-scope',t('현재 범위 기록 '+s.ids.size+'개','Records in current range: '+s.ids.size));bar.append(count);
  // 실제 카드마다 명시적으로 표시된 원본 ID만 사용한다. 목록 제목/운동명은 삭제 기준이 아니다.
  const marks=[...el.querySelectorAll('[data-home-record-id]')].filter(n=>s.ids.has(n.dataset.homeRecordId));
  const groups=new Map();
  for(const mark of marks){
   for(let parent=mark;parent&&parent!==el;parent=parent.parentElement){
    if(parent.tagName!=='DETAILS')continue;
    if(!groups.has(parent))groups.set(parent,new Set());groups.get(parent).add(mark.dataset.homeRecordId);
   }
  }
  for(const [details,ids] of groups){
   const head=[...details.children].find(n=>n.tagName==='SUMMARY');
   if(head)head.prepend(checkbox(root,[...ids],s,ids.size>1));
  }
  for(const mark of marks){
   const nearest=mark.closest('details');
   // 단일 기록 세트/시도는 헤더 체크 하나만; 다중 REP는 개별 체크도 표시한다.
   if(nearest&&nearest.classList.contains('compact-set')&&groups.get(nearest)?.size===1)continue;
   if(mark.tagName==='DETAILS')continue;
   mark.prepend(checkbox(root,[mark.dataset.homeRecordId],s,false));
  }
  sync(root);
 }
 // 렌더러는 기존 카드 모양 그대로 유지. 마무리 단계에서 선택 도구만 붙인다.
 const oldRecent=renderRecent;renderRecent=function(...a){const out=oldRecent(...a);decorate('recentWorkouts');return out;};
 const oldSummary=monthSummary;monthSummary=function(...a){const out=oldSummary(...a);decorate('dlMonths');return out;};
 $('dlMonthly').ontoggle=monthSummary;
 const oldCalendar=renderCalendar;renderCalendar=function(...a){const out=oldCalendar(...a);decorate('dailyWorkouts');return out;};
 window.deltaHomeSelection={scopeSnapshot,state,select,remove,decorate,refreshFor(parent){const el=parent.closest('#dailyWorkouts,#dlMonths,#recentWorkouts');if(el&&state(el.id).on)decorate(el.id);}};
 roots.forEach(decorate);
})();
