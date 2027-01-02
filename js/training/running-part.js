
// 러닝 페이스 계산
function paceText(t,d){if(!(t>0&&d>0))return '--';const n=Math.round(t*1000/d);return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')+'/km';}
(function(){
// 러닝 및 파트 입력 행 공통 도구
const run=$('runRows'),part=$('partRows');
const sprintChoices=[['SPRINT','스프린트','Sprint'],['TEMPO','템포','Tempo'],['FLY','플라이','Fly'],['INTERVAL','인터벌','Interval']];
attachThreeChoices($('runType'),sprintChoices,['스프린트 유형','Sprint type']);const val=(r,k)=>r.querySelector('[data-k="'+k+'"]').value;const set=(r,k,v)=>r.querySelector('[data-k="'+k+'"]').value=v??'';const number=(k,label)=>`<label>${label}<input data-k="${k}" inputmode="decimal"></label>`;
function renumber(box,label){[...box.children].forEach((r,i)=>r.querySelector('strong').textContent=label+' '+(i+1));if(box===run||box.classList.contains('run-rows330'))[...box.children].forEach(r=>r.querySelector('[data-remove]').hidden=box.children.length===1);}
function runSeconds(r){return $('runType').value==='RUNNING'?Number(val(r,'hours'))*3600+Number(val(r,'minutes'))*60+Number(val(r,'seconds')):Number(val(r,'time'));}
// 템포 강도와 플라이 구간은 기존 러닝 거리/기록 필드에 별개로 저장한다.
// 기존 FLY의 distance가 전체인지 본구간인지 알 수 없으므로 가속거리를 추정하지 않는다.
function runTempoChoices(){return sprintTempoPercents340;}
function runAttemptData(type,input){
 const distance=Number(input.distance),accelText=String(input.accelDistance??'').trim(),intensityText=String(input.tempoPercent??'').trim();
 if(!Number.isFinite(distance)||distance<=0)throw Error(noteT('거리를 입력해 주세요.','Enter the distance.'));
 const flyAccelDistance=type==='FLY'&&accelText!==''?Number(accelText):null;
 if(flyAccelDistance!==null&&(!Number.isFinite(flyAccelDistance)||flyAccelDistance<=0))throw Error(noteT('가속구간 거리를 확인해 주세요.','Check acceleration distance.'));
 const runTempoPercent=type==='TEMPO'&&intensityText!==''?Number(intensityText):null;
 if(runTempoPercent!==null&&![...runTempoChoices(),65,75].includes(runTempoPercent))throw Error(noteT('템포 강도를 확인해 주세요.','Check tempo intensity.'));
 const restText=String(input.intervalRest??'').trim();
 const restSeconds=type==='INTERVAL'&&restText!==''?Number(restText):null;
 if(restSeconds!==null&&(!Number.isFinite(restSeconds)||restSeconds<0))throw Error(noteT('휴식시간을 확인해 주세요.','Check rest time.'));
 const timeText=String(input.time??'').trim(),untimed=input.code==='N'||(type!=='RUNNING'&&timeText==='');
 let time=null;
 if(!untimed){
  if(type==='RUNNING'&&(Number(input.minutes)>=60||Number(input.seconds)>=60))throw Error(noteT('분과 초는 60 미만으로 입력해 주세요.','Minutes and seconds must be below 60.'));
  time=type==='RUNNING'?Number(input.hours)*3600+Number(input.minutes)*60+Number(input.seconds):Number(timeText);
  if(!Number.isFinite(time)||time<=0)throw Error(type==='RUNNING'?noteT('기록을 입력하거나 N을 선택해 주세요.','Enter a positive time or select N.'):noteT('기록을 확인해 주세요.','Check the time.'));
 }
 return {distance,time,runType:type,runTempoPercent,flyAccelDistance,...(type!=='RUNNING'?{restSeconds}:{}),attemptCode:untimed?'N':null,failed:false,...(type!=='RUNNING'?{memo:String(input.memo??''),memoKind:'attempt'}:{memo:''})};
}
window.deltaRunAttemptData=runAttemptData;
function runRow(w={},box=run,typeSelect=$('runType')){
 const r=document.createElement('div');r.className='weight-extra run-card';
 r.innerHTML='<div class="run-head"><strong></strong><button type="button" data-remove aria-label="Remove attempt" translate="no" data-entry-minus>−</button></div><div class="run-config">'
 +'<label data-run-tempo hidden><span translate="no"></span><select data-k="tempoPercent"><option value="">'+noteT('미지정','Unspecified')+'</option>'+runTempoChoices().map(v=>'<option value="'+v+'">'+v+'%</option>').join('')+'</select></label>'
 +'<div class="run-distance-fields"><label data-run-accel hidden><span translate="no"></span><input data-k="accelDistance" inputmode="decimal"></label><label><span data-run-distance-label translate="no"></span><input data-k="distance" inputmode="decimal"></label><label data-set-label hidden><span translate="no"></span><input data-run-set-count type="number" min="1" step="1" inputmode="numeric"></label></div>'
 +'<label data-run-rest hidden><span translate="no"></span><input data-k="intervalRest" inputmode="decimal"></label></div>'
 +'<div data-short><label><span data-run-time-label translate="no"></span><input data-k="time" inputmode="decimal"></label></div><div data-long hidden><div class="row">'+number('hours','HOUR')+number('minutes','MIN')+number('seconds','SEC')+'</div></div>'
 +'<div class="run-footer"><button type="button" data-n aria-pressed="false">N · UNTIMED</button><span data-pace></span></div>'
 +'<label data-run-attempt-note hidden><span translate="no"></span><textarea data-k="memo" rows="2"></textarea></label>';
 box.append(r);set(r,'distance',w.distance);set(r,'accelDistance',w.flyAccelDistance);set(r,'intervalRest',w.restSeconds);
 const tempoSelect=r.querySelector('[data-k="tempoPercent"]');
 if([65,75].includes(Number(w.runTempoPercent)))tempoSelect.add(new Option(w.runTempoPercent+'%',String(w.runTempoPercent)));
 set(r,'tempoPercent',w.runTempoPercent);setTempoChoices331(tempoSelect,true,true);set(r,'time',w.time||'');set(r,'memo',w.memoKind==='attempt'?w.memo:'');
 if(w.time>0){set(r,'hours',Math.floor(w.time/3600));set(r,'minutes',Math.floor(w.time%3600/60));set(r,'seconds',Number((w.time%60).toFixed(3)));}
 r.dataset.code=w.attemptCode==='N'?'N':'';
 function update(){
  const type=typeSelect.value,long=type==='RUNNING',fly=type==='FLY',tempo=type==='TEMPO';
  r.querySelector('[data-short]').hidden=long;r.querySelector('[data-long]').hidden=!long;
  r.querySelector('[data-run-tempo]').hidden=!tempo;r.querySelector('[data-run-accel]').hidden=!fly;
  r.querySelector('[data-run-rest]').hidden=type!=='INTERVAL';
  r.querySelector('[data-run-rest] span').textContent=noteT('휴식시간 (s, 선택)','Rest (s, optional)');
  r.querySelector('[data-set-label] span').textContent=noteT('세트','Sets');
  r.querySelector('[data-set-label]').hidden=long;
  r.classList.toggle('sprint-set-card',!long);
  r.querySelector('.run-distance-fields').classList.toggle('run-fly-distances',fly);
  r.querySelector('[data-run-tempo] span').textContent=noteT('강도','Intensity');tempoSelect.deltaChoicePaint?.();
  r.querySelector('[data-run-attempt-note]').hidden=true;r.querySelector('[data-run-attempt-note] span').textContent=noteT('시도 메모 (선택)','Attempt note (optional)');
  r.querySelector('[data-run-accel] span').textContent=noteT('가속구간 (m)','Acceleration (m)');
  r.querySelector('[data-run-distance-label]').textContent=fly?noteT('본구간 (m)','Main section (m)'):noteT('거리 (m)','Distance (m)');
  r.querySelector('[data-run-time-label]').textContent=fly?noteT('본구간 기록 (s, 선택)','Main time (s, optional)'):noteT('기록 (s, 선택)','Time (s, optional)');
  r.querySelector('[data-n]').hidden=!long;
  r.querySelector('[data-n]').classList.toggle('active',r.dataset.code==='N');r.querySelector('[data-n]').setAttribute('aria-pressed',String(r.dataset.code==='N'));
  r.querySelector('[data-pace]').textContent=long?' AVG PACE '+(r.dataset.code==='N'?'--':paceText(runSeconds(r),Number(val(r,'distance')))):'';
 }
 r.querySelector('[data-n]').onclick=()=>{r.dataset.code=r.dataset.code==='N'?'':'N';if(r.dataset.code)for(const k of ['time','hours','minutes','seconds'])set(r,k,'');update();};
 r.oninput=e=>{const k=e.target.dataset.k;if(k&&e.target.tagName==='INPUT'){let v=e.target.value.replace(/[^0-9.]/g,'');if(k==='hours'||k==='minutes')v=v.replace(/\./g,'');else v=v.replace(/(\..*)\./g,'$1');e.target.value=v;}if(['time','hours','minutes','seconds'].includes(k))r.dataset.code='';update();};
 r.querySelector('[data-remove]').onclick=()=>{if(box.children.length>1)r.remove();refreshRunLayout(box,typeSelect);};
 const count=r.querySelector('[data-run-set-count]');
 count.addEventListener('input',()=>{
  const n=Number(count.value);if(!Number.isSafeInteger(n)||n<=box.children.length)return;
  while(box.children.length<n)runRow(nextRunConfig(typeSelect.value,box.firstElementChild),box,typeSelect);
  refreshSprintDistance331();
 });
 count.addEventListener('change',()=>{
  const n=Number(count.value);
  if(!Number.isSafeInteger(n)||n<1){count.value=box.children.length;return;}
  while(box.children.length>n)box.lastElementChild.remove();
  while(box.children.length<n)runRow(nextRunConfig(typeSelect.value,box.firstElementChild),box,typeSelect);
  refreshRunLayout(box,typeSelect);refreshSprintDistance331();
 });
 const sync=e=>{if(typeSelect.value==='RUNNING'||r!==box.firstElementChild)return;const k=e.target.dataset.k;if(!['distance','accelDistance','tempoPercent','intervalRest'].includes(k))return;for(const other of [...box.children].slice(1)){set(other,k,val(r,k));other.refresh();}};
 r.addEventListener('input',sync);r.addEventListener('change',sync);
 r.refresh=update;update();typeSelect.deltaChoicePaint?.();refreshRunLayout(box,typeSelect);return r;
}
function refreshRunLayout(box,typeSelect){
 const sprint=typeSelect.value!=='RUNNING';
 [...box.children].forEach((r,i)=>{
  const config=r.querySelector('.run-config'),head=r.querySelector('.run-head');
  config.hidden=sprint&&i!==0;
  if(sprint){if(config.nextElementSibling!==head)config.after(head);}else if(head.nextElementSibling!==config)head.after(config);
  head.querySelector('strong').textContent=(sprint?'SET ':'REP ')+(i+1);
  r.querySelector('[data-remove]').hidden=sprint||box.children.length===1;
  r.querySelector('[data-run-set-count]').value=box.children.length;
 });
}
function syncRepCount(box){
 box.partNote.refresh();
 const count=box.parentElement.querySelector('[data-rep-count]');
 if(count){
  while(count.length<Math.max(100,box.children.length)){const n=count.length+1;count.add(new Option(n,n));}
  count.value=String(box.children.length);
 }
}
// 파트 REP 입력 및 FNS 버튼 생성
function repRow(box,w={}){const r=document.createElement('div');if(w.id!=null)r.dataset.originalId=String(w.id);r.className='weight-extra';r.innerHTML='<strong></strong>'+number('time','TIME (s)')+'<div class="speed-code-buttons"><button type="button">F</button><button type="button">N</button><button type="button">S</button></div><input type="hidden" data-k="memo"><button type="button" data-remove aria-label="Remove rep" translate="no" data-entry-minus>−</button>';box.append(r);
 r.dataset.code=w.failed?'F':w.attemptCode||(w.time||w.id!=null?'':'N');
 const timeInput=r.querySelector('[data-k=time]');
 timeInput.addEventListener('focus',()=>{if(r.dataset.code)timeInput.select();});
 set(r,'time',r.dataset.code||w.time||'');set(r,'memo',w.memo||'');attachAttemptErrorPicker(r,w.errors||[]);function update(){r.querySelectorAll('.speed-code-buttons button').forEach(b=>b.classList.toggle('active',b.textContent===r.dataset.code));}r.querySelectorAll('.speed-code-buttons button').forEach(b=>b.onclick=()=>{r.dataset.code=b.textContent;set(r,'time',r.dataset.code);update();});r.oninput=e=>{if(e.target.dataset.k==='time'){const v=e.target.value.toUpperCase();r.dataset.code=['F','N','S'].includes(v)?v:'';update();}};r.querySelector('[data-remove]').onclick=()=>{if(box.children.length>1){box.partNote.beforeRemove([r]);r.remove();}renumber(box,'REP');syncRepCount(box);};update();renumber(box,'REP');syncRepCount(box);}
// 파트 SET 입력 및 세부 유형 선택
function partRow(w={}){const r=document.createElement('div');r.className='weight-extra';r.innerHTML='<strong></strong><div class="part-config-row"><label><span translate="no">'+noteT('파트 구간','Part section')+'</span><select data-k="sub"></select></label><label>REP<select data-rep-count aria-label="REP"></select></label></div>'+'<input type="hidden" data-k="rest">'+'<div data-reps></div><button type="button" data-add>＋ REP</button><button type="button" data-remove-set aria-label="Remove set" translate="no" data-entry-minus>−</button>';part.append(r);const sub=r.querySelector('[data-k=sub]');const chosen=w.speedSub||(w.partStart&&w.partEnd?w.partStart+'-'+w.partEnd:(speedGroups.partial.includes($('speedSub').value)?$('speedSub').value:speedGroups.partial[0]));for(const v of new Set([...speedGroups.partial,chosen].filter(Boolean)))sub.add(new Option(v,v));sub.value=chosen||speedGroups.partial[0];set(r,'rest',w.restSeconds);const box=r.querySelector('[data-reps]');box.insertAdjacentHTML('beforebegin','<label data-load-label hidden><span data-load-caption>Added weight (kg)</span><input data-k="loadkg" type="number" min="0" step="any" inputmode="decimal" placeholder="0.0" disabled></label><label data-band-label hidden><span>'+dlText('밴드 저항 강도','Band intensity')+'</span><select data-k="bandlevel" disabled>'+bandOptions()+'</select></label>');set(r,'loadkg',w.speedLoadKg);set(r,'bandlevel',w.speedBandLevel||'medium');box.partNote=bindPartSetNote(()=>[...box.children],'[data-k=memo]');
 r.refresh=box.partNote.refresh;
 repRow(box,w);
 const count=r.querySelector('[data-rep-count]');
 function resize(n){
  while(box.children.length<n)repRow(box);
  if(box.children.length>n)box.partNote.beforeRemove([...box.children].slice(n));
  while(box.children.length>n)box.lastElementChild.remove();
  renumber(box,'REP');syncRepCount(box);
 }

 count.addEventListener('change',()=>{
  const n=Number(count.value);
  if(!Number.isSafeInteger(n)||n<1||n>Math.max(100,box.children.length)){syncRepCount(box);return;}
  const entered=[...box.children].slice(n).some(q=>q.dataset.originalId||val(q,'time')||val(q,'memo').trim()||q.failureErrors?.length);
  if(entered&&!confirm(noteT('마지막 REP의 입력 기록을 삭제할까?','Remove the entered records in the last reps?'))){syncRepCount(box);return;}
  resize(n);
 });
 r.querySelector('[data-add]').onclick=()=>repRow(box);const remove=r.querySelector('[data-remove-set]');
 remove.removeAttribute('data-entry-minus');remove.textContent='×';r.firstElementChild.after(remove);
 remove.onclick=()=>{if(part.children.length>1){if([...box.children].some(q=>q.dataset.originalId||val(q,'time')||val(q,'memo').trim()||q.failureErrors?.length)&&!confirm(noteT('세트 기록을 지울까?','Remove set?')))return;r.remove();}renumber(part,'SET');updatePartLabels();};renumber(part,'SET');window.deltaSyncSpeedMode?.();}
// 같은 스프린트 시도는 거리 및 설정만 이어받고 실측 기록은 복사하지 않는다.
function nextRunConfig(type,previous){
 if(!previous||type==='RUNNING')return {};
 const next={distance:val(previous,'distance')};
 if(type==='TEMPO'&&val(previous,'tempoPercent')!=='')next.runTempoPercent=val(previous,'tempoPercent');
 if(type==='FLY')next.flyAccelDistance=val(previous,'accelDistance');
 if(type==='INTERVAL')next.restSeconds=val(previous,'intervalRest');
 return next;
}
$('addRun').onclick=()=>runRow(nextRunConfig($('runType').value,run.lastElementChild));$('addPart').onclick=()=>{if(!editingPartSet){const prev=part.lastElementChild;const count=prev?.querySelector('[data-reps]').children.length||1;partRow({speedSub:prev?.querySelector('[data-k=sub]').value,speedLoadKg:prev?.querySelector('[data-k=loadkg]').value,speedBandLevel:prev?.querySelector('[data-k=bandlevel]').value});const box=part.lastElementChild.querySelector('[data-reps]');for(let i=1;i<count;i++)repRow(box);}};$('runType').onchange=()=>{[...run.children].forEach(r=>r.refresh());refreshRunLayout(run,$('runType'));$('exercise').value=$('runType').value;};
// 러닝 및 파트 입력 표시 전환
window.deltaSessionRowBuilders={runRow,partRow,repRow};
// 러닝은 하위 선택 없이 거리·시간으로, 스프린트는 세 유형만 선택한다.
const sprintExtras=document.createElement('div');sprintExtras.id='sprintExercises330';
const addSprint=document.createElement('button');addSprint.type='button';addSprint.id='addSprintExercise330';addSprint.className='speed-add-button';$('addRun').after(sprintExtras,addSprint);
const sprintTotal=document.createElement('div');sprintTotal.className='sprint-distance-total331';sprintTotal.id='sprintInputDistance331';sprintTotal.setAttribute('aria-live','polite');sprintTotal.hidden=true;addSprint.after(sprintTotal);
function refreshSprintDistance331(){
 const visible=$('category').value==='Sprint';sprintTotal.hidden=!visible;if(!visible)return;
 const entries=[...run.children].map(row=>({distance:val(row,'distance'),flyAccelDistance:val(row,'accelDistance'),runType:$('runType').value}));
 for(const card of sprintExtras.children){for(const row of card.querySelectorAll('.run-card'))entries.push({distance:val(row,'distance'),flyAccelDistance:val(row,'accelDistance'),runType:card.querySelector('[data-sprint-type]').value});}
 const total=sprintDistance331(entries);sprintTotal.textContent=noteT('총 거리','Total distance')+' · '+distanceLabel331(total);
}
for(const event of ['input','change','click'])$('runFields').addEventListener(event,()=>queueMicrotask(refreshSprintDistance331));
new MutationObserver(()=>refreshSprintDistance331()).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});

function addSprintBlock(type='SPRINT',records=[]){
 const card=document.createElement('div');card.className='card sprint-block330';card.innerHTML='<div class="run-head"><strong></strong><button type="button" data-delete aria-label="Remove exercise" translate="no" data-entry-minus>−</button></div><label><select data-sprint-type><option>SPRINT</option><option>TEMPO</option><option>FLY</option><option>INTERVAL</option></select></label><div class="run-rows330"></div><button type="button" data-add-rep class="speed-add-button"></button>';
 const select=card.querySelector('select'),box=card.querySelector('.run-rows330');select.value=type;sprintExtras.append(card);
 attachThreeChoices(select,sprintChoices,['스프린트 유형','Sprint type']);
 select.onchange=()=>{[...box.children].forEach(r=>r.refresh());refreshRunLayout(box,select);};
 card.querySelector('[data-add-rep]').onclick=()=>runRow(nextRunConfig(select.value,box.lastElementChild),box,select);
 card.querySelector('[data-delete]').onclick=()=>{card.remove();paintSprintLabels();};
 (records.length?records:[{}]).forEach(w=>runRow(w,box,select));paintSprintLabels();return card;
}
$('addRun').classList.add('speed-add-button');
function paintSprintLabels(){queueMicrotask(refreshSprintDistance331);addSprint.textContent=noteT('+ 운동 추가','+ Add exercise');$('addRun').hidden=$('category').value==='Sprint';$('addRun').textContent=noteT('+ 횟수 추가','+ Add rep');[...sprintExtras.children].forEach((card,i)=>{card.querySelector('strong').textContent=noteT('운동 ','Exercise ')+(i+2);card.querySelector('[data-add-rep]').hidden=true;});}
addSprint.onclick=()=>addSprintBlock();new MutationObserver(paintSprintLabels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
const readRunInput=r=>Object.fromEntries(['distance','accelDistance','tempoPercent','intervalRest','time','hours','minutes','seconds','memo'].map(k=>[k,val(r,k)]));
function snapshotRunRows(box){return [...box.children].map(r=>({input:readRunInput(r),code:r.dataset.code||''}));}
function splitRunRows(type,rows){
 const chunks=[];let previous;
 for(const row of rows){const i=row.input,key=JSON.stringify([i.distance||'',type==='FLY'?i.accelDistance||'':'',type==='TEMPO'?i.tempoPercent||'':'',type==='INTERVAL'?i.intervalRest||'':'']);if(key!==previous){chunks.push([]);previous=key;}chunks.at(-1).push(row);}
 return chunks;
}
function restoreRows(box,select,list){
 box.replaceChildren();for(const x of list){const i=x.input,r=runRow({distance:i.distance,flyAccelDistance:i.accelDistance,runTempoPercent:i.tempoPercent,restSeconds:i.intervalRest,time:i.time,attemptCode:x.code},box,select);for(const [k,v] of Object.entries(i))set(r,k,v);r.dataset.code=x.code;r.refresh();}
 refreshRunLayout(box,select);
}
window.deltaSprintExtra330={snapshot:()=>[...sprintExtras.children].map(card=>({type:card.querySelector('select').value,rows:snapshotRunRows(card.querySelector('.run-rows330'))})),restore(data){
 sprintExtras.replaceChildren();const blocks=[];
 if($('category').value==='Sprint'){
  const type=$('runType').value,[first,...rest]=splitRunRows(type,snapshotRunRows(run));
  if(rest.length){restoreRows(run,$('runType'),first);blocks.push(...rest.map(rows=>({type,rows})));}
  refreshRunLayout(run,$('runType'));
 }else refreshRunLayout(run,$('runType'));
 for(const block of data||[])for(const rows of splitRunRows(block.type,block.rows))blocks.push({type:block.type,rows});
 for(const block of blocks){const card=addSprintBlock(block.type);restoreRows(card.querySelector('.run-rows330'),card.querySelector('select'),block.rows);}
 refreshSprintDistance331();
},nodes:()=>[...sprintExtras.querySelectorAll('.run-card')],clear:()=>sprintExtras.replaceChildren()};
function syncRunCategory(c){
 const select=$('runType'), choices=c==='Running'?['RUNNING']:sprintChoices.map(x=>x[0]);
 const value=choices.includes(select.value)?select.value:choices[0];
 if([...select.options].map(o=>o.value).join('|')!==choices.join('|'))select.innerHTML=opts(choices);
 select.value=value;select.closest('label').hidden=c==='Running';select.deltaChoicePaint?.();
 return value;
}
function refresh(){const c=$('category').value,p=c==='Speed'&&$('speedType').value==='partial';$('runFields').hidden=!isRunningCategory(c);$('partFields').hidden=!p;addSprint.hidden=c!=='Sprint';sprintExtras.hidden=c!=='Sprint';paintSprintLabels();if(isRunningCategory(c)){syncRunCategory(c);$('exerciseWrap').hidden=true;$('exercise').required=false;$('exercise').value=$('runType').value;if(!run.children.length)runRow();else [...run.children].forEach(r=>r.refresh());refreshRunLayout(run,$('runType'));}if(p){$('speedSubWrap').hidden=true;if(!part.children.length)partRow();for(const id of ['timeFields','queuedSpeed','speedBatch','speedCodeHelp','failureFields','errorSection'])$(id).hidden=true;}else if(c==='Speed'){for(const id of ['timeFields','queuedSpeed','speedBatch','speedCodeHelp','failureFields','errorSection'])$(id).hidden=false;}window.deltaSyncSpeedMode?.();}
// 기존 폼 함수 확장: 초기화 및 수정 동작 연결
const oldUpdate=updateFields;updateFields=function(){oldUpdate();refresh();};const oldSub=updateSpeedSub;updateSpeedSub=function(v){oldSub(v);refresh();};const oldReset=resetForm;resetForm=function(...a){editingPartSet=null;$('addPart').hidden=false;run.replaceChildren();sprintExtras.replaceChildren();part.replaceChildren();oldReset(...a);refresh();};const oldEdit=editWorkout;editWorkout=function(id){editingPartSet=null;$('addPart').hidden=false;run.replaceChildren();sprintExtras.replaceChildren();part.replaceChildren();oldEdit(id);const w=workouts.find(x=>String(x.id)===String(id));if(!w)return;if(isRunningCategory(w.category)){syncRunCategory(w.category);$('runType').value=w.runType||(w.category==='Sprint'?'SPRINT':'RUNNING');run.replaceChildren();runRow(w);}if(w.category==='Speed'&&typeOf(w)==='partial'){part.replaceChildren();partRow(w);}refresh();};
// 세트 전체 수정: 기존 REP 식별자와 세트 번호를 보존한다.
window.editPartSet=function(id){const w=workouts.find(x=>String(x.id)===String(id));if(!w)return;editWorkout(w.id);if(String(editingId)!==String(w.id))return;const members=partSetMembers(w);editingPartSet={ids:members.map(x=>String(x.id)),group:w.partGroup??newWeightId(),set:w.partSet};$('addPart').hidden=true;const box=part.firstElementChild.querySelector('[data-reps]');box.replaceChildren();members.forEach(x=>repRow(box,x));updatePartLabels();};
// 러닝 및 파트 저장 처리
const oldSubmit=$('workoutForm').onsubmit;$('workoutForm').onsubmit=e=>{const c=$('category').value,p=c==='Speed'&&$('speedType').value==='partial';if(!isRunningCategory(c)&&!p)return oldSubmit(e);e.preventDefault();if(isRunningCategory(c))syncRunCategory(c);const base={date:$('date').value,category:c,sessionNumber:$('sessionNumber').value,sessionPeriod:$('sessionPeriod').value,exercise:isRunningCategory(c)?$('runType').value:$('exercise').value,speedType:p?'partial':null,speedSub:p?$('speedSub').value:'',rpe:num('rpe')||0,memo:'',weight:0,reps:0,sets:0,reaction:null,netTime:null,errors:[],errorStatus:'unknown'};let rows=[];const rpe=base.rpe;if(rpe&&(rpe<1||rpe>10))return alert('Check RPE.');if(isRunningCategory(c)){const groups=[{type:$('runType').value,rows:[...run.children]},...(c==='Sprint'?[...sprintExtras.children].map(card=>({type:card.querySelector('select').value,rows:[...card.querySelector('.run-rows330').children]})):[])];for(const group of groups){const runGroup=newWeightId();for(const r of group.rows){try{const input=readRunInput(r);rows.push({...base,exercise:group.type,runGroup,...runAttemptData(group.type,{...input,code:r.dataset.code})});}catch(e){return alert(e.message);}}}}else{for(const [i,r] of [...part.children].entries()){const load=readSpeedLoad(r);if(!validLoad(load))return alert(noteT('저항 또는 보조 중량을 확인해 주세요.','Check resistance or assisted load.'));const subtype=val(r,'sub');const [start,end]=subtype.split('-');for(const [j,q] of [...r.querySelector('[data-reps]').children].entries()){const code=q.dataset.code||(!val(q,'time')?'N':''),time=code?null:Number(val(q,'time'));if(!code&&!(time>0))return alert('Check rep time.');const previous=workouts.find(x=>String(x.id)===q.dataset.originalId);const net=previous?.netTime??null;if(net!==null&&(!Number.isFinite(net)||net<=0))return alert('Check net time.');rows.push({...previous,...base,...load,memo:val(q,'memo'),memoKind:'attempt',errors:validErrors(q.failureErrors||[]),errorStatus:validErrors(q.failureErrors||[]).length?'recorded':'clean',reaction:previous?.reaction??null,netTime:net,originalId:q.dataset.originalId,speedSub:subtype,exercise:subtype,partSet:editingPartSet?Number(editingPartSet.set)+i:(editingId&&previous?previous.partSet:nextPartNumber({...base,...load,speedSub:subtype,exercise:subtype,partStart:start,partEnd:end},rows,i)),partRep:editingId&&!editingPartSet&&previous?previous.partRep:j+1,partStart:start,partEnd:end,restSeconds:val(r,'rest')?Number(val(r,'rest')):null,time:code==='F'?0:time,attemptCode:code||null,failed:code==='F'});}}}const group=editingPartSet?.group??(p&&editingId?workouts.find(x=>String(x.id)===String(editingId))?.partGroup:null)??newWeightId();const replaced=new Set(editingPartSet?.ids??[String(editingId)]);rows=rows.map(({originalId,...w},i)=>({...w,id:originalId??(i===0&&editingId?editingId:newWeightId()),partGroup:p?group:null}));if(!persist([...rows,...workouts.filter(w=>!replaced.has(String(w.id)))]))return;selectedDate=base.date;currentMonth=new Date(base.date+'T12:00:00');resetForm(base.date,c,base.speedType,base.speedSub,base.sessionNumber,base.sessionPeriod);renderAll();};refresh();
})();
