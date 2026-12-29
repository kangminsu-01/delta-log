// 임시저장 v2: 운동 데이터와 수정 화면의 생명주기를 분리한다.
(function(){
const form=$('workoutForm'), groups=['extraWeightRows','supersetRows','queuedSpeed','runRows','partRows','plyoRows'];
const notice=document.createElement('div');notice.id='draftNotice';notice.className='card';notice.hidden=true;$('home').prepend(notice);
let mode='idle', baseline=null, owner=null, busy=false, lastAccount=null, blocked=false;
// 기존 초안이 있어 자동저장이 막힐 때 입력 화면에서 복원/교체를 선택할 수 있도록 알린다.
const promptBox=document.createElement('div');promptBox.id='draftPrompt315';promptBox.className='card';promptBox.hidden=true;promptBox.setAttribute('translate','no');
const promptText=document.createElement('p'),resumeButton=document.createElement('button'),replaceButton=document.createElement('button'),promptActions=document.createElement('div');
for(const b of [resumeButton,replaceButton]){b.type='button';b.className='secondary-button';}promptActions.className='draft-prompt-actions315';promptActions.append(resumeButton,replaceButton);promptBox.append(promptText,promptActions);form.prepend(promptBox);
function draftLabel(ko,en){return document.documentElement.lang==='ko'?ko:en;}
function status(text){const el=$('draftStatus');if(el){el.setAttribute('translate','no');if(el.textContent!==text)el.textContent=text;}}
function updatePrompt(){
 const visible=active()&&mode==='new'&&blocked;promptBox.hidden=!visible;
 if(!visible)return;
 promptText.textContent=draftLabel('이전에 저장한 임시 기록이 있어요. 이어서 작성하거나 새 훈련으로 교체하세요.','A saved draft exists. Resume it or replace it with this workout.');
 resumeButton.textContent=draftLabel('이어서 작성','Resume draft');replaceButton.textContent=draftLabel('새 훈련 시작','Start new workout');
 status(draftLabel('기존 임시저장 보호 중 · 선택 후 자동저장','Previous draft protected · choose to enable autosave'));
}
resumeButton.onclick=()=>{if(mode==='new'&&baseline!==JSON.stringify(snapshot())&&!confirm(draftLabel('현재 새 입력을 취소하고 기존 임시저장을 복원할까요?','Discard unsaved input and resume the saved draft?')))return;restore();};
replaceButton.onclick=()=>{if(!blocked||!confirm(draftLabel('기존 임시저장을 이번 훈련으로 교체할까요?','Replace the previous draft with this workout?')))return;blocked=false;updatePrompt();save(true);};
new MutationObserver(()=>updatePrompt()).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});

const key=()=>approved&&activeUser?'kangplayer:draft:v368:'+activeUser.id:null;
const hasDraft=()=>!!(key()&&deltaProdLocal.getItem(key()));
const active=()=> $('entryPage').classList.contains('active');
const fields=root=>[...root.querySelectorAll('input,select,textarea')].filter(x=>!x.readOnly&&!x.hasAttribute('data-rep-count')&&!x.hasAttribute('data-part-note')&&!['button','submit','file'].includes(x.type));
const fieldName=x=>x.dataset.field|| (x.dataset.ea?'ea:'+x.dataset.ea:null)||x.dataset.k||x.dataset.plyo||x.dataset.race||x.name||x.id;
const value=x=>['checkbox','radio'].includes(x.type)?x.checked:x.value;
const put=(x,v)=>{if(v===undefined)return;if(['checkbox','radio'].includes(x.type))x.checked=!!v;else {if(x.tagName==='SELECT'&&v&&!Array.from(x.options).some(o=>o.value===String(v)))x.add(new Option(String(v),String(v)));x.value=v??'';}};
const rowData=(root,excludeReps=false)=>Object.fromEntries(fields(root).filter(x=>fieldName(x)&&(!excludeReps||!x.closest('[data-reps]'))).map(x=>[fieldName(x),value(x)]));
const apply=(root,data,excludeReps=false)=>fields(root).filter(x=>!excludeReps||!x.closest('[data-reps]')).forEach(x=>put(x,data?.[fieldName(x)]??(x.id?data?.[x.id]:undefined)));
const commonFields=()=>fields(form).filter(x=>x.id&&!groups.some(g=>$(g).contains(x))&&!$('dlExercises').contains(x));
function snapshot(){return {schema:2,sessionVisible:!$('sessionFields').hidden,common:Object.fromEntries(commonFields().map(x=>[x.id,value(x)])),exercises:[...$('dlExercises').children].map(card=>({name:card.querySelector('.dl-name').value,role:card.querySelector('select').value,sets:[...card.querySelector('.dl-rows').children].map(r=>rowData(r))})),training:Object.fromEntries(groups.map(g=>[g,[...$(g).children].map(r=>({data:rowData(r,g==='partRows'),code:r.dataset.code||'',errors:r.failureErrors||[],reps:[...r.querySelectorAll('[data-reps] > *')].map(q=>({data:rowData(q),code:q.dataset.code||'',id:q.dataset.originalId,errors:q.failureErrors||[]}))}))])),errors:draftErrors||[],superset:!$('supersetFields').hidden,continued:continuedSpeedId??null,speedSuperset:window.deltaSpeedSuperset?.snapshot()??null,speedExtras:window.deltaSpeedExtra?.snapshot()??[],sprintExtras:window.deltaSprintExtra330?.snapshot()??[],boulder:window.deltaBoulder330?.snapshot()??null};}
function read(){const k=key();if(!k)return null;const raw=deltaProdLocal.getItem(k);return raw?JSON.parse(raw):null;}
function toast(text){document.querySelector('.save-toast')?.remove();const t=document.createElement('div');t.className='save-toast';t.setAttribute('role','status');t.textContent=text;document.body.append(t);setTimeout(()=>t.remove(),2000);}
function show(){let d;try{d=read();}catch(e){notice.hidden=false;notice.textContent=dlText('임시저장 데이터를 읽을 수 없습니다. 원본은 유지됩니다.','Cannot read draft. Original retained.');return;}notice.hidden=!d;if(!d)return;notice.replaceChildren();const t=document.createElement('strong');t.textContent=dlText('작성 중인 훈련이 있습니다','Unfinished workout');notice.append(t);for(const [label,fn] of [[dlText('이어서 작성','Resume draft'),()=>restore()],[dlText('임시 기록 삭제','Discard draft'),()=>{if(!confirm(dlText('임시 기록을 삭제할까요?','Discard draft?')))return;deltaProdLocal.removeItem(key());mode='idle';blocked=false;baseline=null;updatePrompt();show();}]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;notice.append(b);}}
function save(force=false){
 if(window.deltaSessionWorkspaceActive?.()||busy||blocked||editingId||!active()||!key()||owner!==key()||mode!=='new')return false;
 try{
  const d=snapshot(),raw=JSON.stringify(d);if(!force&&raw===baseline)return false;
  const first=!hasDraft();deltaProdLocal.setItem(key(),raw);if(deltaProdLocal.getItem(key())!==raw)throw Error('Storage verification failed');
  baseline=raw;status(draftLabel('자동 임시저장 완료','Draft autosaved'));if(first)show();return true;
 }catch(e){console.error('Draft save',e);status(draftLabel('자동 임시저장 실패 · 임시저장 버튼으로 다시 시도','Autosave failed · try Save Draft'));if(force)alert(dlText('임시저장 실패: ','Draft save failed: ')+e.message);return false;}
}
// 이전 버전의 필드 배열은 복원 시에만 읽고, 새 저장 형식으로 변환한다.
function legacyFill(root,vs=[]){const counts={};const keyed=vs.some(v=>v?.k);const map=new Map(vs.filter(Boolean).map(v=>[v.k,v]));fields(root).filter(x=>x.dataset.k!=='seconds315'&&(keyed||!x.dataset.ea||!root.closest('#plyoRows'))).filter(x=>keyed||!root.classList.contains('run-card')||!x.hasAttribute('data-run-set-count')&&!['tempoPercent','accelDistance','intervalRest'].includes(x.dataset.k)).forEach((x,i)=>{const k=fieldName(x)||x.tagName,n=counts[k]||0;counts[k]=n+1;const v=keyed?map.get(k+':'+n):vs[i];if(v)put(x,['checkbox','radio'].includes(x.type)?v.c:v.v);});}
function createRows(g,count){const box=$(g),button={extraWeightRows:'addWeightRow',queuedSpeed:'addSpeedAttempt',runRows:'addRun',partRows:'addPart',plyoRows:'addPlyo'}[g];if(!button)return;while(box.children.length<count){const n=box.children.length;$(button).onclick();if(box.children.length<=n)throw Error('Cannot create '+g);}while(box.children.length>count)box.lastElementChild.remove();}
// 신규 초안 및 세션 수정에서 동일한 훈련 입력 폼 복원기를 사용한다.
function hydrate(d){let stage='read';try{if(!d)throw Error('No draft');const modern=d.schema===2;if(!modern&&(!Array.isArray(d.base)||!d.groups))throw Error('Unknown draft format');const common=modern?{...d.common}:Object.fromEntries(d.base.map(([k,v,c])=>[k,$(k)?.type==='checkbox'||$(k)?.type==='radio'?!!c:v]));const rows=modern?d.training:d.groups;if(!common||!rows)throw Error('Incomplete draft');if(common.category==='Running'&&isSprintType(common.runType))common.category='Sprint';stage='reset';editingId=null;editingPartSet=null;resetForm(common.date,common.category,common.speedType,common.speedSub,common.sessionNumber,common.sessionPeriod);if(d.sessionVisible)syncSleep(false,true);for(const [id,v] of Object.entries(common)){const x=$(id);if(x&&form.contains(x))put(x,v);}updateFields();updateSpeedSub(common.speedSub);if((modern?d.superset:d.super)&&$('supersetFields').hidden)$('toggleSuperset').onclick();
for(const g of groups){stage='create '+g;const list=rows[g]||[];if(g!=='supersetRows')createRows(g,list.length);if(g==='supersetRows'&&$(g).children.length!==list.length)throw Error('Superset count mismatch');for(const [i,r] of list.entries()){stage=g+' '+(i+1);const el=$(g).children[i];if(!el)throw Error('Missing row');if(g==='partRows'){const box=el.querySelector('[data-reps]'),count=Math.max(1,(r.reps||[]).length);while(box.children.length<count)el.querySelector('[data-add]').onclick();while(box.children.length>count)box.lastElementChild.remove();el.querySelector('[data-rep-count]').value=box.children.length;}if(modern)apply(el,r.data,g==='partRows');else legacyFill(el,r.v);if(g==='queuedSpeed')el.querySelector('[data-field=time]').dispatchEvent(new Event('input',{bubbles:true}));el.dataset.code=r.code||'';for(const [j,q] of (r.reps||[]).entries()){const rep=el.querySelector('[data-reps]')?.children[j];if(!rep)continue;if(modern)apply(rep,q.data);rep.dataset.code=q.code||'';if(q.id)rep.dataset.originalId=q.id;if(q.errors){rep.failureErrors=q.errors;rep.renderFailure?.();}rep.querySelectorAll('.speed-code-buttons button').forEach(b=>b.classList.toggle('active',b.textContent===q.code));}if(r.errors){el.failureErrors=r.errors;el.renderFailure?.();}el.refresh?.();}}
expandPlyoDraftRows();stage='exercises';for(const card of (modern?d.exercises:d.cards)||[]){const sets=modern?card.sets:card.rows;addExerciseCard({name:card.name,role:card.role,rows:sets.map(()=>null)});const el=$('dlExercises').lastElementChild;[...el.querySelector('.dl-rows').children].forEach((r,i)=>modern?apply(r,sets[i]):legacyFill(r,sets[i]));}
stage='finalize';refreshTrainingNoteEntry();for(const [id,v] of Object.entries(common)){const x=$(id);if(x&&form.contains(x))put(x,v);}if('sleepExtras' in common)workoutSleep.restoreDraft();else if(!('sleepDuration' in common)&&('sleepHours' in common||'sleepMinutes' in common))workoutSleep.load({...sleepRecords[common.date],minutes:common.sleepHours||common.sleepMinutes?Number(common.sleepHours||0)*60+Number(common.sleepMinutes||0):null});continuedSpeedId=d.continued??null;draftErrors=d.errors||[];renderDraftErrors();calculateNetTime();updatePartLabels();window.deltaRefreshFullLabels();window.race44?.syncForm?.();for(const [id,v] of Object.entries(common))if(id.startsWith('compTime_')&&$(id))put($(id),v);$('rpe').dispatchEvent(new Event('change',{bubbles:true}));stage='speed superset';window.deltaSpeedSuperset?.restore(d.speedSuperset);window.deltaSpeedExtra?.restore(d.speedExtras);window.deltaSprintExtra330?.restore(d.sprintExtras);window.deltaBoulder330?.restore(d.boulder);window.deltaSyncSpeedMode?.();refreshThreeChoices();refreshTrainingNoteEntry();return true;}catch(e){throw Error(stage+': '+e.message);}}
window.deltaDraftFormState={snapshot,hydrate(d){const prior=busy;busy=true;try{return hydrate(d);}finally{busy=prior;}}};
window.deltaWorkoutResume315=()=>{
 const draft=read();if(!draft||(!draft.common&&!draft.base))return null;
 return {date:draft.common?.date,run:()=>{if(key()&&read())restore();}};
};
function restore(){if(busy||!key())return;freshCondition=false;busy=true;blocked=false;mode='idle';try{hydrate(read());openPage('entryPage');owner=key();baseline=JSON.stringify(snapshot());mode='new';notice.hidden=true;updatePrompt();status(draftLabel('임시저장 복원 완료 · 자동저장 중','Draft restored · autosave enabled'));toast(dlText('임시저장 복원 완료','Draft restored'));
}catch(e){blocked=true;mode='idle';updatePrompt();status(draftLabel('임시저장 복원 실패 · 원본 보존','Draft restore failed · original retained'));console.error('Draft restore',e);alert(dlText('임시저장 복원 실패. 원본은 유지됩니다.','Draft restore failed. Original retained.')+'\n'+e.message);}finally{busy=false;}}
let freshCondition=false;
function beginNew(){
 freshCondition=!hasDraft();
 owner=key();mode='new';blocked=hasDraft();baseline=JSON.stringify(snapshot());updatePrompt();
 if(!blocked)status(draftLabel('자동 임시저장 사용 중','Autosave enabled'));
}
const open=openPage;openPage=function(p){
 const wasActive=active();if(!busy&&p!=='entryPage')save();
 const out=open(p);
 if(!busy&&p!=='entryPage'&&mode==='edit')mode='idle';
 if(!busy&&p==='entryPage'&&!wasActive&&active()&&mode!=='edit'&&!editingId)beginNew();
 updatePrompt();if(p==='home')show();return out;
};
const reset=resetForm;resetForm=function(...a){
 // 새 날짜/운동으로 전환할 때 이전 작성본을 초기화하기 전에 저장한다.
 if(!busy&&active()&&mode==='new')save();
 const out=reset(...a);
 if(!busy&&active()&&mode!=='edit'&&!window.deltaSessionWorkspaceActive?.()){beginNew();queueMicrotask(rememberEntry);}
 return out;
};
// 세션 일괄 수정에 진입할 때 신규 훈련 임시저장은 유지하고 편집 모드만 전환한다.
window.deltaDraftBeginSessionEdit=()=>{save();owner=key();mode='edit';updatePrompt();status('');};
window.deltaDraftEndSessionEdit=()=>{mode='idle';baseline=null;updatePrompt();};
const edit=editWorkout;editWorkout=function(...a){save();mode='edit';updatePrompt();status('');busy=true;try{return edit(...a);}finally{busy=false;}};
const submit=form.onsubmit;form.onsubmit=function(e){const wasEdit=!!editingId||mode==='edit',owned=mode==='new'&&!blocked&&owner===key(),k=key();busy=true;try{submit.call(this,e);}finally{busy=false;}if(submitSaved){if(!wasEdit&&owned&&k)deltaProdLocal.removeItem(k);const continuing=continueWeightEntry||window.deltaOpenedNextSession330;mode=continuing?'new':'idle';owner=key();blocked=hasDraft();baseline=continuing?JSON.stringify(snapshot()):null;updatePrompt();show();window.deltaRefreshDrafts315?.();}};
$('manualDraft').onclick=()=>{if(editingId||mode==='edit')return;if(blocked){if(!confirm(dlText('기존 임시저장을 새 기록으로 교체할까요?','Replace existing draft with this workout?')))return;blocked=false;}owner=key();mode='new';updatePrompt();if(save(true)){show();toast(dlText('임시저장되었습니다.','Draft saved.'));}else if(!active()||!key()||busy){toast(dlText('임시저장할 수 없습니다. 입력 화면을 확인해 주세요.','Draft unavailable. Check the entry screen.'));}};
for(const event of ['input','change','click'])form.addEventListener(event,()=>queueMicrotask(()=>save()));
window.addEventListener('pagehide',()=>save());document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
// Daily metrics use the same validation and account store as Continue.
const saveCondition=document.createElement('button');
saveCondition.type='button';saveCondition.id='saveConditionOnly';saveCondition.setAttribute('translate','no');
$('sleepContinue').before(saveCondition);
function trainingPart(d){
 const copy={...d,common:{...d.common}};
 delete copy.sessionVisible;
 for(const field of ['date','dailyWeight','dailyFatigue','dailyStress','sleepScore','sleepHours','sleepMinutes','sleepDuration','bedtime','wakeTime','sleepExtras','sessionNumber','sessionPeriod'])delete copy.common[field];
 return JSON.stringify(copy);
}
saveCondition.onclick=()=>{
 const date=$('date').value;
 const conditionOnly=initialEntry&&trainingPart(snapshot())===trainingPart(JSON.parse(initialEntry));
 if(!saveDailyCondition(true))return;
 if(!editingId&&!window.deltaSessionWorkspaceActive?.()){
  selectedDate=date;currentMonth=new Date(date+'T12:00:00');
  if(conditionOnly&&freshCondition&&mode==='new'&&key()&&owner===key()&&!blocked){
   if(deltaProdLocal.getItem(key())===baseline)deltaProdLocal.removeItem(key());
   mode='idle';baseline=null;show();
  }
  if(conditionOnly&&!editingId){
   const dest=entryOrigin?.id||'home';entryOrigin=null;openPage(dest);
  }
 }
 toast(draftLabel('컨디션을 저장했어.','Daily metrics saved.'));
};
// Keep the initial form separate from the moving autosave baseline.
const page=$('entryPage'),bar=document.createElement('div');
bar.id='entryBar';bar.setAttribute('translate','no');
bar.innerHTML='<div><button type="button" id="entryBack"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M5 5L19 19M19 5L5 19"/></svg></button><h2 id="entryHeading"></h2><button type="button" id="entryCommit"></button></div>';
page.prepend(bar);
const jump=document.createElement('div');
jump.id='entryJump';jump.setAttribute('translate','no');
for(const [id,path] of [['entryTop','M5 12L12 5L19 12M12 5V20'],['entryBottom','M5 12L12 19L19 12M12 19V4']]){
 const button=document.createElement('button');button.type='button';button.id=id;
 button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
 button.onclick=()=>{
  const top=id==='entryTop';
  window.scrollTo({top:top?0:document.scrollingElement.scrollHeight,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
 };
 jump.append(button);
}
page.append(jump);

let initialEntry=null;
function rememberEntry(){
 if(active()&&!window.deltaSessionWorkspaceActive?.())initialEntry=JSON.stringify(snapshot());
}
function syncBar(){
 if(!active()){initialEntry=null;return;}
 const session=window.deltaSessionWorkspaceActive?.(),edit=session||!!editingId;
 if(!session&&initialEntry===null)rememberEntry();
 $('entryHeading').textContent=session?draftLabel('세션 수정','Edit session'):edit?draftLabel('훈련 수정','Edit workout'):draftLabel('새 기록','New record');
 $('entryTop').setAttribute('aria-label',draftLabel('맨 위로','Go to top'));
 $('entryBottom').setAttribute('aria-label',draftLabel('맨 아래로','Go to bottom'));
 $('entryBack').setAttribute('aria-label',draftLabel('뒤로 가기','Back'));
 saveCondition.textContent=draftLabel('컨디션만 저장','Save condition only');
 const next=!$('sleepGate').hidden;
 $('entryCommit').textContent=next?draftLabel('다음','Next'):edit?draftLabel('수정 완료','Save'):draftLabel('저장','Save');
 $('entryCommit').disabled=$(next?'sleepContinue':'saveButton').disabled;
}
$('entryCommit').onclick=()=>$($('sleepGate').hidden?'saveButton':'sleepContinue').click();
$('entryBack').onclick=()=>{
 if(window.deltaSessionWorkspaceActive?.())return window.deltaCloseSessionEditor();
 if(initialEntry!==JSON.stringify(snapshot())){
  const canSave=!editingId&&!blocked&&key()&&owner===key()&&mode==='new';
  const message=canSave?draftLabel('작성 중인 기록을 임시저장하고 나갈까?','Save a draft and leave?'):
   draftLabel('저장하지 않은 변경 사항을 버리고 나갈까?','Discard unsaved changes and leave?');
  if(!confirm(message))return;
  if(canSave&&!save(true))return;
 }
 $('cancelButton').click();
};
const barObserver=new MutationObserver(syncBar);
for(const [node,attribute] of [[page,'class'],[form,'class'],[$('sleepGate'),'hidden'],[$('saveButton'),'disabled'],[$('sleepContinue'),'disabled'],[document.documentElement,'lang']])
 barObserver.observe(node,{attributes:true,attributeFilter:[attribute]});
syncBar();
setInterval(()=>{if(key()!==lastAccount){lastAccount=key();if(owner!==key()){mode='idle';baseline=null;blocked=false;updatePrompt();}show();}save();},1000);
})();
// 노트 공통 동작: 줄바꿈, 자동 높이, 명시적인 저장 단축키
(()=>{
 const selector='#workoutForm textarea, #compIndependentForm textarea';
 function fit(el){if(!el.getClientRects().length)return;el.style.height='auto';el.style.height=Math.max(48,el.scrollHeight+2)+'px';}
 function refresh(){document.querySelectorAll(selector).forEach(fit);}
 document.addEventListener('input',e=>{if(e.target.matches(selector))fit(e.target);});
 document.addEventListener('focusin',e=>{if(e.target.matches(selector))fit(e.target);});
 let queued=false;
 new MutationObserver(()=>{if(!queued){queued=true;requestAnimationFrame(()=>{queued=false;refresh();});}}).observe(document.body,{childList:true,subtree:true});
 document.addEventListener('keydown',e=>{
   if(e.defaultPrevented||e.isComposing||e.keyCode===229||document.querySelector('dialog[open]'))return;
   const form=document.getElementById('workoutForm');
   if(!form||!form.getClientRects().length||!document.getElementById('entryPage')?.classList.contains('active'))return;
   if((e.metaKey||e.ctrlKey)&&!e.altKey&&!e.shiftKey&&e.key.toLowerCase()==='s'){e.preventDefault();const b=$('manualDraft');if(!e.repeat&&b&&!b.disabled)b.click();return;}
   if(e.key!=='Enter')return;
   if((e.metaKey||e.ctrlKey)&&!e.altKey&&e.shiftKey){const b=$('saveNextSession330');if(b&&!b.hidden&&!b.disabled){e.preventDefault();if(!e.repeat)b.click();}return;}
   if((e.metaKey||e.ctrlKey)&&!e.altKey&&!e.shiftKey){e.preventDefault();if(!e.repeat&&document.getElementById('saveButton')&&!document.getElementById('saveButton').disabled)form.requestSubmit(document.getElementById('saveButton'));return;}
   // 일반 입력 필드에서 Enter로 폼이 암묵적으로 제출되는 것을 차단한다.
   if(e.target.matches('input:not([type=submit]):not([type=button])')&&form.contains(e.target))e.preventDefault();
 });
})();

// 메인 세트는 신규 입력에서 한 행당 한 세트로 제한한다. 기존 묶음 기록은 보존한다.
(()=>{
 function rowMode(row,main){const sets=row.querySelector('[data-field=sets]');if(sets){sets.closest('label').hidden=main;if(main)sets.value='1';}const r=row.querySelector('.dl-set-rpe');if(r)r.hidden=!main;}
 function refresh(){const main=$('weightRole').value==='main',single=main&&!editingId;$('sets').closest('label').hidden=single;if(single)$('sets').value='1';$('mainSetRpeWrap').hidden=!main;for(const row of $('extraWeightRows').children)rowMode(row,single);for(const row of $('supersetRows').children)rowMode(row,$('partnerRole').value==='main');for(const card of $('dlExercises').children)for(const row of card.querySelector('.dl-rows').children)rowMode(row,card.querySelector('select').value==='main');$('manualDraft').hidden=!!editingId;}
 document.addEventListener('change',refresh);document.addEventListener('click',()=>queueMicrotask(refresh));new MutationObserver(refresh).observe($('weightFields'),{childList:true,subtree:true});
 const edit=editWorkout;editWorkout=function(...a){const out=edit(...a);refresh();return out;};
 const reset=resetForm;resetForm=function(...a){const out=reset(...a);refresh();return out;};
})();

// 세트별 RPE: 기존 세션 RPE와 동일한 10단계 색상 및 단일 선택 방식.
(()=>{
 const colors=['#86EFAC','#4ADE80','#22C55E','#14B8A6','#06B6D4','#0EA5E9','#2563EB','#4F46E5','#6D28D9','#581C87'];
 function refresh(){for(const select of document.querySelectorAll('#mainSetRpe,select[data-field=setRpe]')){let box=select.nextElementSibling;if(!box?.classList.contains('dl-set-rpe-choices')){box=document.createElement('span');box.className='dl-set-rpe-choices';box.setAttribute('role','group');box.setAttribute('aria-label','RPE 1–10');select.after(box);select.hidden=true;select.style.display='none';for(let i=1;i<=10;i++){const b=document.createElement('button');b.type='button';b.textContent=i;b.style.background=colors[i-1];b.style.color=i<6?'#102018':'#fff';b.onclick=()=>{select.value=select.value===String(i)?'':String(i);refresh();select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));};box.append(b);}}for(const b of box.children){const on=select.value===b.textContent;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}}}
 let pending=false;function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;refresh();});}new MutationObserver(schedule).observe($('weightFields'),{childList:true,subtree:true});document.addEventListener('change',schedule);document.addEventListener('click',schedule);const reset=resetForm;resetForm=function(...a){const out=reset(...a);schedule();return out;};refresh();
})();

// Compact extra save action for new workouts; the main two buttons retain their layout.
document.addEventListener('DOMContentLoaded',()=>{
 const button=$('saveNextSession330'),form=$('workoutForm');
 const paint=()=>{const edit=!!editingId||!!window.deltaSessionWorkspaceActive?.();button.hidden=edit;button.disabled=!nextAvailableSession330($('date').value,$('sessionNumber').value);button.textContent=noteT('저장 후 다음 세션 기록','Save & record next session');button.title=noteT('PC 단축키: ⌘/Ctrl + Shift + Enter','Desktop: Cmd/Ctrl + Shift + Enter');};
 button.onclick=()=>{if(button.disabled||button.hidden)return;window.deltaSaveNextRequested330=true;try{form.requestSubmit($('saveButton'));}finally{window.deltaSaveNextRequested330=false;}paint();};
 $('date').addEventListener('change',()=>{if(!editingId&&!window.deltaSessionWorkspaceActive?.()){const next=nextAvailableSession330($('date').value)||'4';$('sessionNumber').value=next;$('sessionNumber').dispatchEvent(new Event('change',{bubbles:true}));}paint();});
 $('sessionNumber').addEventListener('change',()=>{if(!editingId&&!window.deltaSessionWorkspaceActive?.())applySessionPeriod340($('date').value,$('sessionNumber').value);paint();});const oldReset=resetForm;resetForm=function(...args){const result=oldReset(...args);paint();return result;};
 const priorEdit=editWorkout;editWorkout=function(...args){const result=priorEdit(...args);paint();return result;};
 new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 new MutationObserver(paint).observe(form,{attributes:true,attributeFilter:['class']});paint();
});
