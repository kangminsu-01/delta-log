const metric = (l, v, cls = '') => `<div class="metric"><div class="metric-label">${l}</div><div class="metric-value ${cls}">${v}</div></div>`;
const sorted = a => [
    ...a
].sort((a, b) => b.date.localeCompare(a.date));
let bulkMode=false; const selectedRecords=new Set();
// 부분 훈련은 실제 저장 그룹과 세트 번호가 같은 기록만 묶는다.
// 풀루트는 날짜, 세션, 훈련 시각 및 훈련 이름으로 통합한다.
function loadMode(){return $("speedLoadMode")?.value||null;}
function fullKey(w){return JSON.stringify([w.meetId||'',...speedLoadSignature(w),w.date,String(w.sessionNumber||'1'),w.sessionPeriod||'Morning',String(w.speedSub||w.exercise||'').trim().replace(/\s+/g,' ').toUpperCase(),String(w.exercise||'').trim().replace(/\s+/g,' ').toUpperCase(),w.speedSupersetId||'',w.speedSupersetOrder||0]);}
function isFull(w){return w.category==='Speed'&&typeOf(w)==='full';}
// Count the actual F result only (not N/S/FS or historical summary placeholders).
function speedFailureCount(rows){return rows.filter(w=>w.category==='Speed'&&!isHistorical(w)&&(String(w.attemptCode||'').toUpperCase()==='F'||(!w.attemptCode&&w.failed===true))).length;}
function speedFailureBadge(rows){const badge=document.createElement('span');badge.className='speed-failure-count';badge.textContent='(F '+speedFailureCount(rows)+' TIMES)';return badge;}
function speedFailureMarkup(rows){return speedFailureBadge(rows).outerHTML;}
function fullMembers(w){return workouts.filter(x=>isFull(x)&&fullKey(x)===fullKey(w));}
function fullNumber(w){const rows=fullMembers(w);return Number(w.fullAttempt)||Math.max(1,rows.length-rows.findIndex(x=>String(x.id)===String(w.id)));}
function partTrainingKey(w){return JSON.stringify([...speedLoadSignature(w),w.date,String(w.sessionNumber||"1"),w.sessionPeriod||"Morning",String(w.speedSub||w.exercise||"").trim().replace(/\s+/g,' ').toUpperCase(),String(w.partStart||String(w.speedSub||w.exercise||"").split("-")[0]||"").trim().replace(/\s+/g,' ').toUpperCase(),String(w.partEnd||String(w.speedSub||w.exercise||"").split("-")[1]||"").trim().replace(/\s+/g,' ').toUpperCase(),w.speedSupersetId||'',w.speedSupersetOrder||0]);}
function partSetKey(w){return JSON.stringify([w.date,w.sessionNumber,w.sessionPeriod,w.partGroup??w.id,w.partSet,w.exercise,w.partStart,w.partEnd]);}
function isPartRecord(w){return w.category==='Speed'&&typeOf(w)==='partial'&&w.partSet!=null;}
function partSetMembers(w){return workouts.filter(x=>isPartRecord(x)&&partSetKey(x)===partSetKey(w)).sort((a,b)=>Number(a.partRep)-Number(b.partRep));}
let editingPartSet=null;
function renderPartSet(rows,el,displaySet){
 rows=[...rows].sort((a,b)=>Number(a.partRep)-Number(b.partRep));const w=rows[0];
 const result=x=>x.failed?'F':(['FS','N','S'].includes(x.attemptCode)?x.attemptCode:x.time==null?'N':fmt(x.time));
 const pick=x=>(el.id==='searchResults'||el.dataset.searchChild==='1')&&bulkMode?`<input type="checkbox" data-pick="${esc(x.id)}" ${selectedRecords.has(String(x.id))?'checked':''}>`:'';
 // 세트 요약은 한 줄로 표시하고 상세 정보는 선택할 때만 펼친다.
 return `<details class="compact-set" data-speed-row="${esc(w.id)}"><summary><span class="compact-label">SET ${esc(displaySet??w.partSet)}</span><span class="compact-results">${rows.map(x=>`<span class="compact-result result-${['F','FS'].includes(result(x))?'f':result(x)==='S'?'s':'n'}">${esc(el.dataset.speedBlock==='1'&& !['N','F','FS','S'].includes(result(x))?fmt(x.time,2):result(x))}</span>`).join('')}</span></summary><div class="compact-detail">${`<div class="workout part-set-summary"><p>SET ${esc(displaySet??w.partSet)} · ${rows.length} REPS</p><div class="part-result-grid">${rows.map(x=>`<div class="metric" data-home-record-id="${esc(x.id)}">${pick(x)}<div class="metric-label">REP ${esc(x.partRep)}</div><div class="metric-value ${x.failed?'failure-text':''}">${esc(result(x))}</div></div>`).join('')}</div><details><summary>View details</summary>${rows.map(x=>`<p>REP ${esc(x.partRep)} · <span>Error analysis</span>: <span>${validErrors(x.errors).length?esc(errorRegionText(x.errors)):'No errors'}</span></p>${x.memo?`<p>${esc(x.memo)}</p>`:''}<div class="actions"><button class="edit" data-edit="${esc(x.id)}">Edit REP</button><button class="delete" data-delete="${esc(x.id)}">Delete REP</button></div>`).join('')}</details><div class="actions"><button class="edit" data-set-edit="${esc(w.id)}">Edit SET</button><button class="delete" data-set-delete="${esc(w.id)}">Delete SET</button></div></div>`}</div></details>`;
}
// 저장된 훈련 목록 렌더링
// 웨이트 요약: 슈퍼세트 ID를 기준으로 묶고 운동별 상세 기록은 접어 둔다.
// 웨이트 세트 카드 및 기존 세션에 세트 추가
function renderWeightSummary(rows,parent){
 const ko=document.documentElement.lang==='ko', t=(k,e)=>ko?k:e;
 const count=r=>r.reduce((n,w)=>n+(Number(w.sets)||1),0);
 const groups=new Map();
 for(const w of rows){const pair=w.supersetId?rows.filter(x=>x.supersetId===w.supersetId):[];const key=w.supersetId?'super:'+JSON.stringify(pair.map(x=>[x.exercise,x.weightRole]).sort()):'exercise:'+JSON.stringify([w.weightRole,w.exercise.toUpperCase()]);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(w);}
 function addButton(box,templates){const btn=document.createElement('button');btn.type='button';btn.className='speed-add-button';btn.textContent=t('＋ 세트 추가','＋ Add SET');btn.onclick=()=>addWeightSaved(templates);box.append(btn);}
 function exercise(r,box,paired){const d=document.createElement('details');d.className='weight-summary';const h=document.createElement('summary');h.innerHTML='<span class="weight-exercise-name">'+esc(r[0].exercise)+'</span><span>'+count(r)+t('세트',' SETS')+'</span>';d.append(h);box.append(d);let n=1;
 for(const w of r){const size=Number(w.sets)||1, label=size===1?'SET '+n:'SET '+n+'–'+(n+size-1);n+=size;const item=document.createElement('details');item.className='compact-set weight-set-row';item.dataset.homeRecordId=String(w.id);item.innerHTML=`<summary><span class="compact-label">${label}</span><span class="weight-set-values"><b>${esc(w.weight)} kg${w.weightEA?' EA':''}</b><span>${esc(w.reps)} ${weightUnit315(w)}${w.repsEA?' EA':''}</span>${size>1?`<span>${size} SETS</span>`:''}</span></summary><div class="compact-detail">${w.rpe?`<p>RPE ${esc(w.rpe)}</p>`:''}${w.maxPercent!=null?`<p>1RM ${esc(w.maxPercent)}%</p>`:''}${w.restSeconds!=null?`<p>${t('휴식','Rest')} ${esc(w.restSeconds)} s</p>`:''}${w.memo?`<p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(w.memo)}</p>`:''}<div class="actions"><button type="button" class="edit">${t('수정','Edit')}</button><button type="button" class="delete">${t('삭제','Delete')}</button></div></div>`;item.querySelector('.edit').onclick=()=>editWorkout(w.id);item.querySelector('.delete').onclick=()=>deleteWorkout(w.id);d.append(item);}
 if(!paired)addButton(d,[r[r.length-1]]);}
 weightOrderView(parent,groups,(r,parent)=>{if(!r[0].supersetId){exercise(r,parent,false);return;}const d=document.createElement('details');d.className='weight-summary';const h=document.createElement('summary');const exercises=new Map();for(const w of r){const k=String(w.supersetOrder||'')+'|'+w.exercise;if(!exercises.has(k))exercises.set(k,[]);exercises.get(k).push(w);}const rr=[...exercises.values()];h.innerHTML='<span>SUPERSET</span><span class="weight-exercise-name">'+esc(rr.map(x=>x[0].exercise).join(' + '))+'</span><span>'+count(r)+t('세트',' SETS')+'</span>';d.append(h);parent.append(d);for(const x of rr)exercise(x,d,true);if(rr.length===2)addButton(d,rr.map(x=>x[x.length-1]));});
}
function addWeightSaved(templates){
 const ko=document.documentElement.lang==='ko',t=(k,e)=>ko?k:e;const d=document.createElement('dialog');d.className='weight-add-dialog';const form=document.createElement('form');d.append(form);form.innerHTML='<h2>'+t('세트 추가','Add SET')+'</h2>'+templates.map((w,i)=>`<fieldset><legend>${esc(w.exercise)}</legend><label>${t('중량 (kg)','Weight (kg)')}<input name="weight${i}" type="number" min="0" step="any" required value="${esc(w.weight)}"><span class="ea-check"><input type="checkbox" name="weightEA${i}" ${w.weightEA?'checked':''}>EA</span></label><label>REP<input name="reps${i}" type="number" min="1" step="1" required value="${esc(w.reps)}"><span class="ea-check"><input type="checkbox" name="repsEA${i}" ${w.repsEA?'checked':''}>EA</span></label><label>${t('최대 중량 대비 (%)','% of 1RM')}<input name="percent${i}" type="number" min="0" step="any" inputmode="decimal"></label></fieldset>`).join('')+`<label>${t('세트','Sets')}<input name="sets" type="number" min="1" step="1" required value="${esc(templates[0].sets||1)}"></label><input name="rest" type="hidden"><button class="primary" type="submit">${t('저장','Save')}</button><button class="cancel-button" type="button">${t('취소','Cancel')}</button>`;templates.forEach((w,i)=>{
 const field=form.elements.namedItem('reps'+i);
 const box=addUnit315(field,field.closest('label').querySelector('.ea-check'));
 box.name='seconds315_'+i;box.checked=w.repUnit==='sec';
});document.body.append(d);d.addEventListener('close',()=>d.remove());form.querySelector('.cancel-button').onclick=()=>d.close();form.onsubmit=e=>{e.preventDefault();const f=new FormData(form),sets=Number(f.get('sets')),rest=f.get('rest')===''?null:Number(f.get('rest')),pair=templates.length===2?newWeightId():null;const batch=templates.map((w,i)=>({...w,id:newWeightId(),repUnit:f.has('seconds315_'+i)?'sec':'rep',weightEA:f.has('weightEA'+i),repsEA:f.has('repsEA'+i),eaSaved:Date.now()+i,weight:Number(f.get('weight'+i)),reps:Number(f.get('reps'+i)),sets,maxPercent:f.get('percent'+i)===''?null:Number(f.get('percent'+i)),restSeconds:rest,rpe:0,memo:'',...(pair?{supersetId:pair}: {})}));if(!batch.every(validWeightRow))return;if(persist([...workouts,...batch])){d.close();renderAll();}};d.showModal();
}
function renderWorkouts(list, el) {
    const seenParts=new Set();
    el.innerHTML = sorted(list).map(w => {
        if(isPartRecord(w)){const key=partTrainingKey(w);if(seenParts.has(key))return '';seenParts.add(key);const all=(el.dataset.speedBlock==='1'?list:workouts).filter(x=>isPartRecord(x)&&partTrainingKey(x)===key);const keys=[...new Set([...all].reverse().map(partSetKey))].sort((a,b)=>{const x=all.find(v=>partSetKey(v)===a),y=all.find(v=>partSetKey(v)===b);return Number(x.partSet)-Number(y.partSet);});const visible=list.filter(x=>isPartRecord(x)&&partTrainingKey(x)===key);return `<section class="part-training-group">${keys.map((k,i)=>{const rows=visible.filter(x=>partSetKey(x)===k);return rows.length?renderPartSet(rows,el,i+1):'';}).join('')}<button type="button" class="speed-add-button" data-part-continue="${esc(w.id)}">＋ Add SET</button></section>`;}
        let d = '';
        if (w.category === 'Speed')
            d = metric('Total time', w.failed ? 'F' : (['FS','N','S'].includes(w.attemptCode)?w.attemptCode:(w.time==null?'N':fmt(w.time)+(excludedTime(w)?' · '+dlText('통계 제외','Excluded'):''))), w.failed||w.attemptCode==='FS' ? 'failure-text' : '') + metric('Reaction time (ms)', w.reaction == null ? '--' : Math.round(w.reaction * 1000)) + (w.failed ? metric('F Location', esc(w.failurePosition || '--')) : metric('Net time', fmt(w.netTime), 'highlight'));
        if (w.category === 'Weights')
            d = metric('Weight (kg)', esc(w.weight)+(w.weightEA?' EA':'')) + metric(weightUnit315(w), esc(w.reps)+(w.repsEA?' EA':'')) + metric('Sets', esc(w.sets)) + (w.maxPercent!=null?metric('% of 1RM',esc(w.maxPercent)):'') + (w.restSeconds!=null?metric('Rest (s)',esc(w.restSeconds)):'');
        if(w.category==='Plyometrics') d=metric('Height (cm)',esc(w.height??'--'))+metric('Distance (m)',esc(w.distance??'--'))+metric('Weight (kg)',esc(w.plyoWeight??'--'))+metric('Reps',esc(w.reps))+metric('Sets',esc(w.sets))+metric('Rest (s)',esc(w.restSeconds??'--'));
        if(w.category==='Bouldering'&&w.boulderType){d=metric(noteT('종류','Type'),w.boulderType==='lead'?noteT('리드','Lead'):w.boulderType==='endurance'?noteT('지구력','Endurance'):noteT('볼더링','Bouldering'))+metric(noteT('난이도','Grade'),esc(w.grade??'—'))+(['endurance','lead'].includes(w.boulderType)?metric('SET / REP',esc(w.boulderSet)+' / '+esc(w.boulderRep))+metric(noteT('홀드 갯수','Holds'),esc(w.holdCount??'—')):'');}
        if (isRunningCategory(w.category)) {
            const fly=w.runType==='FLY',tempo=w.runType==='TEMPO',hasAccel=fly&&w.flyAccelDistance!=null;
            d=(tempo?metric(noteT('세부 유형','Subtype'),w.runTempoPercent==null?'--':esc(w.runTempoPercent)+'%'):'')
             +(fly?metric(noteT('가속구간 (m)','Acceleration (m)'),hasAccel?esc(w.flyAccelDistance):'--'):'')
             +metric(fly&&hasAccel?noteT('본구간 (m)','Main section (m)'):noteT('거리 (m)','Distance (m)'),esc(w.distance??'--'))
             +metric(fly&&hasAccel?noteT('본구간 기록 (s)','Main time (s)'):noteT('기록 (s)','Time (s)'),w.attemptCode==='N'||w.time==null?'N':fmt(w.time))
             +(w.runType==='RUNNING'?metric('Avg pace / km',paceText(w.time,w.distance)):'')
             +(w.runType==='INTERVAL'&&w.restSeconds!=null?metric(noteT('휴식시간 (s)','Rest (s)'),esc(w.restSeconds)):'');
        }
        if(w.partSet) d=metric('Set',w.partSet)+metric('Rep',w.partRep)+metric('Section',esc(w.partStart+' → '+w.partEnd))+d;
        return `<div class="workout" data-home-record-id="${esc(w.id)}">${(el.id==='searchResults'||el.dataset.searchChild==='1')&&bulkMode?`<label style="display:flex;align-items:center;gap:8px"><input style="width:22px;height:22px;margin:0" type="checkbox" data-pick="${esc(w.id)}" ${selectedRecords.has(String(w.id))?'checked':''}> Select record</label>`:''}<div class="badge" style="color:${colors[w.category] || '#aaa'}">${esc(w.date)} · ${w.sessionNumber ? `Session ${esc(w.sessionNumber)} · ${esc(w.sessionPeriod||'')}` : 'Unassigned session'} · ${esc(w.category)} ${w.category === 'Speed' ? '· ' + ({
            full: 'FULL RUN', partial: 'PART', tempo: 'TEMPO RUN', unknown: 'Unclassified'
        }[typeOf(w)]) : ''}</div><div class="workout-title">${esc(w.exercise)}${historicalBadge(w)}</div>${w.category==='Weights'?`<p>${({main:'Main',accessory:'Accessory'}[w.weightRole]||'Unclassified')}</p>`:''}${w.supersetId?`<p class="superset-tag">SUPERSET · ${esc(w.supersetPartner||'')} · ${w.supersetOrder===1?'A':'B'}</p>`:''}<div class="metrics">${d}</div>${w.category==='Speed' ? `<p>Error analysis: ${validErrors(w.errors).length ? esc(errorRegionText(w.errors)) : 'No errors'}</p>` : ''}${w.category==='Weights' && w.weightRole==='main' && w.rpe ? `<p>RPE ${esc(w.rpe)}</p>` : ''}${w.memo ? `<p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(w.memo)}</p>` : ''}<div class="actions"><button class="edit" data-edit="${esc(w.id)}">Edit</button><button class="delete" data-delete="${esc(w.id)}">Delete</button></div></div>`;
    }).join('') || '<p>No workouts recorded.</p>';
    // 풀루트·파트·웨이트는 기존 전용 렌더러를 유지한다. 나머지 종목도 동일한 접이식 기록 카드로 표시한다.
    const visible=new Map(list.map(w=>[String(w.id),w])), counters=new Map();
    const nextNumber=(key,size=1)=>{const n=(counters.get(key)||0)+1;counters.set(key,n+size-1);return n;};
    const timeText=w=>w.failed?'F':w.attemptCode||((w.time==null||!(Number(w.time)>0))?'N':fmt(Number(w.time)));
    const duration=w=>{if(!(Number(w.time)>0))return 'N';const seconds=Math.round(Number(w.time));const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;return (h?h+':':'')+String(m).padStart(h?2:1,'0')+':'+String(s).padStart(2,'0');};
    [...el.children].filter(x=>x.classList.contains('workout')).forEach(card=>{
      const w=visible.get(card.querySelector('[data-edit]')?.dataset.edit);
      if(!w||w.category==='Weights'||w.category==='Speed'&&typeOf(w)!=='tempo')return;
      const scope=[w.date,String(w.sessionNumber||'unassigned'),w.category,w.exercise,w.runGroup||w.speedBlockId||w.boulderGroup||''];
      let label='',values=[],status=null;
      if(w.category==='Speed'){
        label='ATTEMPT '+nextNumber(JSON.stringify(scope));status=timeText(w);
        values=[w.speedSub||w.exercise,status];
      }else if(w.category==='Sprint'||w.category==='Running'){
        label=(w.category==='Sprint'?'REP ':'RUN ')+nextNumber(JSON.stringify(scope));
        const distance=Number(w.distance)>0?String(w.distance)+' m':'—';
        if(w.category==='Sprint'&&w.runType==='TEMPO'&&w.runTempoPercent!=null)values.push(String(w.runTempoPercent)+'%');
        values.push(w.runType==='FLY'&&w.flyAccelDistance!=null?String(w.flyAccelDistance)+' + '+distance:distance);
        status=w.category==='Running'?duration(w):timeText(w);
        values.push(status==='N'||w.category==='Running'?status:status+' s');
      }else if(w.category==='Plyometrics'){
        const size=Number(w.sets)||1,n=nextNumber(JSON.stringify(scope),size);
        label='SET '+n+(size>1?'–'+(n+size-1):'');values=[String(w.exercise??''),String(w.reps??'—')+' REP'];
      }else if(w.category==='Bouldering'){
        label=['endurance','lead'].includes(w.boulderType)?'SET '+(w.boulderSet||1)+' · REP '+(w.boulderRep||1):'ATTEMPT '+nextNumber(JSON.stringify([w.date,w.sessionNumber,w.category,w.boulderGroup||'']));
        values=[String(w.routeName||w.exercise||''),w.grade?String(w.grade):'',w.holdCount!=null?String(w.holdCount)+noteT(' 홀드',' holds'):''];
      }else{
        label=noteT('기록 ','RECORD ')+nextNumber(JSON.stringify([w.date,w.sessionNumber,w.category]));values=[String(w.exercise??'')];
      }
      const d=document.createElement('details');d.className='compact-set unified-record record-summary331';
      if(w.category==='Speed')d.dataset.speedRow=String(w.id);
      const h=document.createElement('summary'),title=document.createElement('span'),results=document.createElement('span');
      title.className='compact-label';title.textContent=label;results.className='compact-results';
      for(const v of values.filter(Boolean)){const item=document.createElement('span');item.className='record-value331';item.textContent=String(v);results.append(item);}
      if(status&&['F','N','S','FS'].includes(status)){const last=results.lastElementChild;if(last)last.classList.add('compact-result','result-'+(['F','FS'].includes(status)?'f':status==='S'?'s':'n'));}
      h.append(title,results);const body=document.createElement('div');body.className='compact-detail';
      card.replaceWith(d);body.append(card);d.append(h,body);
      // 그룹의 날짜·종목을 헤더에서 이미 볼 수 있으면 중복된 오래된 제목은 제거한다.
      if(el.closest('.fitness-card,.search-training-group,.recent-session')||el.dataset.speedBlock==='1'||el.dataset.searchChild==='1'){
       card.querySelector('.badge')?.remove();card.querySelector(':scope > .workout-title')?.remove();
      }
    });
    el.querySelectorAll('[data-part-continue]').forEach(b=>b.onclick=()=>continuePart(b.dataset.partContinue));
    el.querySelectorAll('[data-set-edit]').forEach(b=>b.onclick=()=>editPartSet(b.dataset.setEdit));
    el.querySelectorAll('[data-set-delete]').forEach(b=>b.onclick=()=>{const w=workouts.find(x=>String(x.id)===b.dataset.setDelete);if(!w||!confirm('Delete this entire SET?'))return;const ids=new Set(partSetMembers(w).map(x=>String(x.id)));if(persist(workouts.filter(x=>!ids.has(String(x.id))))){if(ids.has(String(editingId)))resetForm();renderAll();}});
    el.querySelectorAll('[data-pick]').forEach(b=>b.onchange=()=>{if(b.checked)selectedRecords.add(b.dataset.pick);else selectedRecords.delete(b.dataset.pick);updateBulkCount();});
    el.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => editWorkout(b.dataset.edit));
    el.querySelectorAll('[data-delete]').forEach(b => b.onclick = () => deleteWorkout(b.dataset.delete));
}

// 검색 결과 일괄 선택 및 삭제
function updateBulkCount(){ const n=selectedRecords.size,ko=document.documentElement.lang==='ko';$('bulkDelete').textContent=ko?'선택 삭제 ('+n+')':'Delete ('+n+')';$('bulkDelete').disabled=!n;const toggle=$('bulkToggle'),all=$('bulkSelectAll'),clear=$('bulkClear');if(toggle){toggle.textContent=bulkMode?(ko?'선택 취소':'Cancel'):(ko?'기록 선택':'Select records');toggle.setAttribute('aria-pressed',String(bulkMode));}if(all){all.textContent=ko?'전체 선택':'Select all';all.disabled=!$('searchResults').querySelector('[data-pick]');}if(clear){clear.textContent=ko?'선택 해제':'Clear selection';clear.disabled=!n;} }
function setBulkMode(on){bulkMode=on;selectedRecords.clear();$('bulkTools').hidden=!on;renderSearch();updateBulkCount();}
function selectVisible(on){$('searchResults').querySelectorAll('[data-pick]').forEach(b=>{b.checked=on;if(on)selectedRecords.add(b.dataset.pick);else selectedRecords.delete(b.dataset.pick);});updateBulkCount();}
function deleteSelected(){if(typeof flushTrainingSearch==='function'&&!flushTrainingSearch())return;const ids=new Set(selectedRecords);if(!ids.size||!confirm(`Delete ${ids.size} selected workout records? This cannot be undone.`))return;if(persist(workouts.filter(w=>!ids.has(String(w.id))))){if(ids.has(String(editingId)))resetForm();selectedRecords.clear();renderAll();updateBulkCount();}}
function recentGroup(parent,title,open=false){const d=document.createElement('details'),h=document.createElement('summary'),b=document.createElement('div');d.open=open;h.textContent=title;d.append(h,b);parent.append(d);return b;}
function renderRecent(){const el=$('recentWorkouts');el.replaceChildren();const dates=[...new Set(sorted(workouts).map(w=>w.date))].slice(0,7);if(!dates.length){el.textContent='No workouts recorded.';return;}for(const [i,date] of dates.entries()){const day=workouts.filter(w=>w.date===date),body=recentGroup(el,`${date} · ${day.length} records`,i===0);for(const session of ['1','2','3','4','unassigned']){const rows=day.filter(w=>String(w.sessionNumber||'unassigned')===session);if(!rows.length)continue;const sb=recentGroup(body,session==='unassigned'?'Unassigned session':`Session ${session} · ${[...new Set(rows.map(w=>w.sessionPeriod).filter(Boolean))].join(' / ')}`,i===0);for(const cat of categories){const group=rows.filter(w=>w.category===cat);if(!group.length)continue;const cb=recentGroup(sb,`${cat} · ${group.length} records`);renderWorkouts(group,cb);}}}}

// 홈 화면 갱신
function renderHome() {
    $('totalDays').textContent = new Set(workouts.map(w => w.date)).size;
    $('totalRecords').textContent = countDays('Weights'); $('runRecords').textContent = countDays('Running'); $('sprintRecords').textContent = countDays('Sprint');
    $('speedRecords').textContent = countDays('Speed');
    renderRecent();
}
