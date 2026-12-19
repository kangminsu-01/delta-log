// 임시저장 v2: 운동 데이터와 수정 화면의 생명주기를 분리한다.
(function(){
const form=$('workoutForm'), groups=['extraWeightRows','supersetRows','queuedSpeed','runRows','partRows','plyoRows'];
const notice=document.createElement('div');notice.id='draftNotice';notice.className='card';notice.hidden=true;$('home').prepend(notice);
let mode='idle', baseline=null, owner=null, busy=false, lastAccount=null, blocked=false;
const key=()=>approved&&activeUser?'kangplayer:draft:v368:'+activeUser.id:null;
const hasDraft=()=>!!(key()&&deltaProdLocal.getItem(key()));
const active=()=> $('entryPage').classList.contains('active');
const fields=root=>[...root.querySelectorAll('input,select,textarea')].filter(x=>!x.readOnly&&!['button','submit','file'].includes(x.type));
const fieldName=x=>x.dataset.field|| (x.dataset.ea?'ea:'+x.dataset.ea:null)||x.dataset.k||x.dataset.plyo||x.dataset.race||x.name||x.id;
const value=x=>['checkbox','radio'].includes(x.type)?x.checked:x.value;
const put=(x,v)=>{if(v===undefined)return;if(['checkbox','radio'].includes(x.type))x.checked=!!v;else {if(x.tagName==='SELECT'&&v&&!Array.from(x.options).some(o=>o.value===String(v)))x.add(new Option(String(v),String(v)));x.value=v??'';}};
const rowData=(root,excludeReps=false)=>Object.fromEntries(fields(root).filter(x=>fieldName(x)&&(!excludeReps||!x.closest('[data-reps]'))).map(x=>[fieldName(x),value(x)]));
const apply=(root,data,excludeReps=false)=>fields(root).filter(x=>!excludeReps||!x.closest('[data-reps]')).forEach(x=>put(x,data?.[fieldName(x)]??(x.id?data?.[x.id]:undefined)));
const commonFields=()=>fields(form).filter(x=>x.id&&!groups.some(g=>$(g).contains(x))&&!$('dlExercises').contains(x));
function snapshot(){return {schema:2,common:Object.fromEntries(commonFields().map(x=>[x.id,value(x)])),exercises:[...$('dlExercises').children].map(card=>({name:card.querySelector('.dl-name').value,role:card.querySelector('select').value,sets:[...card.querySelector('.dl-rows').children].map(r=>rowData(r))})),training:Object.fromEntries(groups.map(g=>[g,[...$(g).children].map(r=>({data:rowData(r,g==='partRows'),code:r.dataset.code||'',errors:r.failureErrors||[],reps:[...r.querySelectorAll('[data-reps] > *')].map(q=>({data:rowData(q),code:q.dataset.code||'',id:q.dataset.originalId,errors:q.failureErrors||[]}))}))])),errors:draftErrors||[],superset:!$('supersetFields').hidden,continued:continuedSpeedId??null,speedSuperset:window.deltaSpeedSuperset?.snapshot()??null,speedExtras:window.deltaSpeedExtra?.snapshot()??[]};}
function read(){const k=key();if(!k)return null;const raw=deltaProdLocal.getItem(k);return raw?JSON.parse(raw):null;}
function toast(text){document.querySelector('.save-toast')?.remove();const t=document.createElement('div');t.className='save-toast';t.setAttribute('role','status');t.textContent=text;document.body.append(t);setTimeout(()=>t.remove(),2000);}
function show(){let d;try{d=read();}catch(e){notice.hidden=false;notice.textContent=dlText('임시저장 데이터를 읽을 수 없습니다. 원본은 유지됩니다.','Cannot read draft. Original retained.');return;}notice.hidden=!d;if(!d)return;notice.replaceChildren();const t=document.createElement('strong');t.textContent=dlText('작성 중인 훈련이 있습니다','Unfinished workout');notice.append(t);for(const [label,fn] of [[dlText('이어서 작성','Resume draft'),()=>restore()],[dlText('임시 기록 삭제','Discard draft'),()=>{if(!confirm(dlText('임시 기록을 삭제할까요?','Discard draft?')))return;deltaProdLocal.removeItem(key());mode='idle';blocked=false;baseline=null;show();}]]){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;notice.append(b);}}
function save(force=false){if(busy||blocked||editingId||!active()||!key()||owner!==key()||mode!=='new')return false;try{const d=snapshot(),raw=JSON.stringify(d);if(!force&&raw===baseline)return false;deltaProdLocal.setItem(key(),raw);if(deltaProdLocal.getItem(key())!==raw)throw Error('Storage verification failed');baseline=raw;return true;}catch(e){console.error('Draft save',e);if(force)alert(dlText('임시저장 실패: ','Draft save failed: ')+e.message);return false;}}
// 이전 버전의 필드 배열은 복원 시에만 읽고, 새 저장 형식으로 변환한다.
function legacyFill(root,vs=[]){const counts={};const keyed=vs.some(v=>v?.k);const map=new Map(vs.filter(Boolean).map(v=>[v.k,v]));fields(root).forEach((x,i)=>{const k=fieldName(x)||x.tagName,n=counts[k]||0;counts[k]=n+1;const v=keyed?map.get(k+':'+n):vs[i];if(v)put(x,['checkbox','radio'].includes(x.type)?v.c:v.v);});}
function createRows(g,count){const box=$(g),button={extraWeightRows:'addWeightRow',queuedSpeed:'addSpeedAttempt',runRows:'addRun',partRows:'addPart',plyoRows:'addPlyo'}[g];if(!button)return;while(box.children.length<count){const n=box.children.length;$(button).onclick();if(box.children.length<=n)throw Error('Cannot create '+g);}while(box.children.length>count)box.lastElementChild.remove();}
function restore(){if(busy||!key())return;busy=true;blocked=false;mode='idle';let stage='read';try{const d=read();if(!d)throw Error('No draft');const modern=d.schema===2;if(!modern&&(!Array.isArray(d.base)||!d.groups))throw Error('Unknown draft format');const common=modern?d.common:Object.fromEntries(d.base.map(([k,v,c])=>[k,$(k)?.type==='checkbox'||$(k)?.type==='radio'?!!c:v]));const rows=modern?d.training:d.groups;if(!common||!rows)throw Error('Incomplete draft');stage='reset';editingId=null;editingPartSet=null;resetForm(common.date,common.category,common.speedType,common.speedSub,common.sessionNumber,common.sessionPeriod);for(const [id,v] of Object.entries(common)){const x=$(id);if(x&&form.contains(x))put(x,v);}updateFields();updateSpeedSub(common.speedSub);if((modern?d.superset:d.super)&&$('supersetFields').hidden)$('toggleSuperset').onclick();
for(const g of groups){stage='create '+g;const list=rows[g]||[];if(g!=='supersetRows')createRows(g,list.length);if(g==='supersetRows'&&$(g).children.length!==list.length)throw Error('Superset count mismatch');for(const [i,r] of list.entries()){stage=g+' '+(i+1);const el=$(g).children[i];if(!el)throw Error('Missing row');if(g==='partRows'){const box=el.querySelector('[data-reps]'),count=Math.max(1,(r.reps||[]).length);while(box.children.length<count)el.querySelector('[data-add]').onclick();while(box.children.length>count)box.lastElementChild.remove();}if(modern)apply(el,r.data,g==='partRows');else legacyFill(el,r.v);if(g==='queuedSpeed')el.querySelector('[data-field=time]').dispatchEvent(new Event('input',{bubbles:true}));el.dataset.code=r.code||'';for(const [j,q] of (r.reps||[]).entries()){const rep=el.querySelector('[data-reps]')?.children[j];if(!rep)continue;if(modern)apply(rep,q.data);rep.dataset.code=q.code||'';if(q.id)rep.dataset.originalId=q.id;if(q.errors){rep.failureErrors=q.errors;rep.renderFailure?.();}rep.querySelectorAll('.speed-code-buttons button').forEach(b=>b.classList.toggle('active',b.textContent===q.code));}if(r.errors){el.failureErrors=r.errors;el.renderFailure?.();}el.refresh?.();}}
stage='exercises';for(const card of (modern?d.exercises:d.cards)||[]){const sets=modern?card.sets:card.rows;addExerciseCard({name:card.name,role:card.role,rows:sets.map(()=>null)});const el=$('dlExercises').lastElementChild;[...el.querySelector('.dl-rows').children].forEach((r,i)=>modern?apply(r,sets[i]):legacyFill(r,sets[i]));}
stage='finalize';refreshTrainingNoteEntry();for(const [id,v] of Object.entries(common)){const x=$(id);if(x&&form.contains(x))put(x,v);}continuedSpeedId=d.continued??null;draftErrors=d.errors||[];renderDraftErrors();calculateNetTime();updatePartLabels();window.deltaRefreshFullLabels();window.race44?.syncForm?.();for(const [id,v] of Object.entries(common))if(id.startsWith('compTime_')&&$(id))put($(id),v);$('rpe').dispatchEvent(new Event('change',{bubbles:true}));stage='speed superset';window.deltaSpeedSuperset?.restore(d.speedSuperset);window.deltaSpeedExtra?.restore(d.speedExtras);stage='open restored entry';openPage('entryPage');owner=key();baseline=JSON.stringify(snapshot());mode='new';notice.hidden=true;toast(dlText('임시저장 복원 완료','Draft restored'));
}catch(e){blocked=true;mode='idle';console.error('Draft restore',stage,e);alert(dlText('임시저장 복원 실패. 원본은 유지됩니다.','Draft restore failed. Original retained.')+'\n'+stage+': '+e.message);}finally{busy=false;}}
const open=openPage;openPage=function(p){const wasActive=active();if(!busy&&p!=='entryPage')save();const out=open(p);if(!busy&&p!=='entryPage'&&mode==='edit')mode='idle';if(!busy&&p==='entryPage'&&!wasActive&&mode!=='edit'&&!editingId){owner=key();mode='new';blocked=hasDraft();baseline=JSON.stringify(snapshot());}if(p==='home')show();return out;};
const reset=resetForm;resetForm=function(...a){const out=reset(...a);if(!busy&&active()&&mode!=='edit'){owner=key();mode='new';blocked=hasDraft();baseline=JSON.stringify(snapshot());}return out;};
// 세션 일괄 수정에 진입할 때 신규 훈련 임시저장은 유지하고 편집 모드만 전환한다.
window.deltaDraftBeginSessionEdit=()=>{save();mode='edit';};
window.deltaDraftEndSessionEdit=()=>{mode='idle';baseline=null;};
const edit=editWorkout;editWorkout=function(...a){save();mode='edit';busy=true;try{return edit(...a);}finally{busy=false;}};
const submit=form.onsubmit;form.onsubmit=function(e){const wasEdit=!!editingId||mode==='edit',owned=mode==='new'&&!blocked&&owner===key(),k=key();busy=true;try{submit.call(this,e);}finally{busy=false;}if(submitSaved){if(!wasEdit&&owned&&k)deltaProdLocal.removeItem(k);mode=continueWeightEntry?'new':'idle';blocked=hasDraft();baseline=continueWeightEntry?JSON.stringify(snapshot()):null;show();}};
$('manualDraft').onclick=()=>{if(editingId||mode==='edit')return;if(blocked){if(!confirm(dlText('기존 임시저장을 새 기록으로 교체할까요?','Replace existing draft with this workout?')))return;blocked=false;}owner=key();mode='new';if(save(true)){show();toast(dlText('임시저장되었습니다.','Draft saved.'));}else if(!active()||!key()||busy){toast(dlText('임시저장할 수 없습니다. 입력 화면을 확인해 주세요.','Draft unavailable. Check the entry screen.'));}};
for(const event of ['input','change','click'])form.addEventListener(event,()=>queueMicrotask(()=>save()));
window.addEventListener('pagehide',()=>save());document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
setInterval(()=>{if(key()!==lastAccount){lastAccount=key();if(owner!==key()){mode='idle';baseline=null;}show();}save();},1000);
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
   if(e.defaultPrevented||e.key!=='Enter'||e.isComposing||e.keyCode===229||document.querySelector('dialog[open]'))return;
   const form=document.getElementById('workoutForm');
   if(!form||!form.getClientRects().length||!document.getElementById('entryPage')?.classList.contains('active'))return;
   if(e.metaKey&&!e.ctrlKey&&!e.altKey&&!e.shiftKey){e.preventDefault();if(!e.repeat&&document.getElementById('saveButton')&&!document.getElementById('saveButton').disabled)form.requestSubmit(document.getElementById('saveButton'));return;}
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
