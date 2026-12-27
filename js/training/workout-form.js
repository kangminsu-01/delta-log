// 반응속도 변환: 18은 0.180초, 184는 0.184초
function rtSeconds(n){return n===null?null:n<100?n/100:n/1000;}
// 사용자별 풀루트 기록 인정 기준. 원본 시간·반응·실패 여부는 변경하지 않는다.
// 적용 시작일이 있는 기준을 먼저 조회하고, 이전에는 기존 기본값을 유지한다.
function baseSpeedTimeLimit(){const v=Number(profile.speedTimeLimit);return Number.isFinite(v)&&v>0?v:6;}
function validSpeedLimitDate(date){return typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&Number.isFinite(Date.parse(date+'T00:00:00Z'))&&new Date(date+'T00:00:00Z').toISOString().slice(0,10)===date;}
function speedLimitHistory(){const map=new Map();for(const rule of Array.isArray(profile.speedTimeLimits)?profile.speedTimeLimits:[]){const v=Number(rule?.value);if(validSpeedLimitDate(rule?.date)&&Number.isFinite(v)&&v>0)map.set(rule.date,v);}return [...map].sort(([a],[b])=>a.localeCompare(b)).map(([date,value])=>({date,value}));}
function speedTimeLimit(date=today()){const rule=speedLimitHistory().filter(x=>x.date<=date).at(-1);return rule?.value??baseSpeedTimeLimit();}
function officialSpeedRecord(w){return w.kind==='official'||!!(w.meetId&&w.round&&!['p1','p2'].includes(w.round));}
function excludedTime(w){return w.category==='Speed'&&typeOf(w)==='full'&&!officialSpeedRecord(w)&&Number(w.time)>=speedTimeLimit(w.date);}
function eligibleSpeedMark(m){const v=Number(m.metric==='net'?(m.time??(Number(m.value)+(Number(m.reaction)||0))):m.value);return Number.isFinite(v)&&v>0&&(officialSpeedRecord(m)||v<speedTimeLimit(m.date));}
// 상태 코드 판별: FS(부정 출발)는 F(실패)와 독립적으로 저장한다.
function speedCode(v){return /^(?:F|FS|N|S)$/i.test(v.trim())?v.trim().replace(/\s+/g,' ').toUpperCase():null;}
function speedValue(v){return speedCode(v)||!v.trim()?null:Number(v);}
function speedAttemptPlaceholder(full){return full?'5.450 / F / FS / N / S':'5.450 / F / N / S';}
// 풀루트에서만 FS 버튼을 표시하고 기존 템포·파트 상태 선택지는 유지한다.
function refreshSpeedCodeLayout(){
 const full=$('speedType').value==='full';
 const help=$('speedCodeHelp');
 help.textContent=full?'F = Failed · FS = False start · N = Untimed · S = Complete success (untimed)':'F = Failed · N = Untimed · S = Complete success (untimed)';
 $('time').placeholder=$('category').value==='Speed'?speedAttemptPlaceholder(full):'Time (s)';
 for(const b of $('workoutForm').querySelectorAll('.speed-code-buttons [data-speed-code=FS]')){b.hidden=!full;b.style.display=full?'':'none';}
 for(const input of $('queuedSpeed').querySelectorAll('[data-field=time]'))input.placeholder=speedAttemptPlaceholder(full);
}
$('time').addEventListener('input',()=>{if($('category').value==='Speed')$('time').value=$('time').value.toUpperCase();calculateNetTime();});
// 순기록 자동 계산
function calculateNetTime(){
 const s=$('category').value==='Speed', code=s?speedCode($('time').value):null,t=speedValue($('time').value),r=num('reaction');
 $('failurePosition').disabled=code!=='F'; $('reaction').disabled=!!code;
 if(code)$('reaction').value='';
 $('netTime').value=s&&!code&&Number.isFinite(t)&&Number.isFinite(r)&&r>=0&&t>rtSeconds(r)?(t-rtSeconds(r)).toFixed(3):'';
}
let speedQueue=[];
// 종목 및 유형에 따른 입력 필드 표시
function updateFields() {
    const c = $('category').value, s = c === 'Speed';
    $('weightFields').hidden = c !== 'Weights'; $('speedBatch').hidden = !s; $('queuedSpeed').hidden = !s; $('speedCodeHelp').hidden=!s;
    $('weightRoleWrap').hidden = c !== 'Weights';
    $('timeFields').hidden = !s;
    $('firstAttemptNumber').hidden = !s; $('mainTimeLabel').textContent = s ? '1 · Time (s)' : 'Time (s)';
    for (const id of [
        'reactionField', 'netTimeField', 'failureFields', 'speedTypeFields'
    ])
        $(id).hidden = !s;
    $('timeRow').style.gridTemplateColumns = s ? 'repeat(3,minmax(0,1fr))' : '1fr';
    $('time').type='text'; $('time').inputMode='decimal';
    $('time').placeholder=s?speedAttemptPlaceholder($('speedType').value==='full'):'Time (s)';
    $('time').disabled=false; if(document.querySelector('#timeFields .speed-code-buttons'))document.querySelector('#timeFields .speed-code-buttons').style.display=s?'flex':'none';
    $('speedType').deltaChoicePaint?.();
    calculateNetTime();
}
$('category').onchange = () => {
    if(speedQueue.length && $('category').value!=='Speed'){if(!confirm('Discard queued speed attempts?')){$('category').value='Speed';return;}speedQueue=[];renderSpeedQueue();}
    $('exercise').value = '';
    if($('category').value==='Weights'&&!editingId)$('weightRole').value='main';
    updateFields();
    updateSpeedSub();
};


// 입력 폼 초기화
function nextAvailableSession330(date, extraSession=null){
 const used=new Set(workouts.filter(w=>!w.meetId&&w.date===date).map(w=>Number(w.sessionNumber||1)).filter(n=>n>=1&&n<=4));
 if(extraSession!=null)used.add(Number(extraSession));
 const highest=Math.max(0,...used);
 if(highest<4)return String(highest+1);
 return ['1','2','3','4'].find(n=>!used.has(Number(n)))||null;
}
const sessionPeriods340=['Morning','Afternoon','Evening'];
function sessionPeriodBounds340(date,session){
 const number=Number(session),ordered=workouts.filter(w=>w.date===date&&!w.meetId&&sessionPeriods340.includes(w.sessionPeriod)).sort((a,b)=>Number(a.sessionNumber)-Number(b.sessionNumber));
 const existing=ordered.find(w=>Number(w.sessionNumber)===number);
 if(existing)return {value:existing.sessionPeriod,min:0,max:2};
 const earlier=ordered.filter(w=>Number(w.sessionNumber)<number),later=ordered.filter(w=>Number(w.sessionNumber)>number);
 const min=earlier.length?Math.max(...earlier.map(w=>sessionPeriods340.indexOf(w.sessionPeriod))):0;
 const max=later.length?Math.min(...later.map(w=>sessionPeriods340.indexOf(w.sessionPeriod))):2;
 return {value:sessionPeriods340[min],min,max:Math.max(min,max)};
}
function applySessionPeriod340(date,session){
 const select=$('sessionPeriod'),bounds=sessionPeriodBounds340(date,session);
 select.value=bounds.value;
 for(const option of select.options){const index=sessionPeriods340.indexOf(option.value);option.disabled=index<bounds.min||index>bounds.max;}
}
function resetForm(date = today(), category = 'Speed', type = 'full', sub = '', session = null, daypart = 'Morning') {
    session=session==null?(nextAvailableSession330(date)||'4'):String(session);
    editingId = null;
    $('workoutForm').reset();
    clearWeightRows(); speedQueue=[]; renderSpeedQueue();
    $('date').value = date;
    $('sessionNumber').value = session; applySessionPeriod340(date,session);
    if(!workouts.some(w=>w.date===date&&!w.meetId)&&sessionPeriods340.includes(daypart))$('sessionPeriod').value=daypart;
    $('category').value = category;
    $('speedType').value = [
        'partial', 'tempo'
    ].includes(type) ? type : 'full';
    $('formTitle').textContent = 'New workout';
    $('saveButton').textContent = 'Save workout';
    $('cancelButton').hidden = true;
    updateFields();
    updateSpeedSub(sub);
    draftErrors=[];
    $('errorStatus').value='clean';
    renderDraftErrors();
    syncSleep();
    window.race44?.loadAttempt(null);
}
$('cancelButton').onclick = () => {const origin=entryOrigin;entryOrigin=null;if(origin){selectedDate=origin.selectedDate;currentMonth=origin.currentMonth;openPage(origin.id);requestAnimationFrame(()=>window.scrollTo(0,origin.y));}else openPage('home');resetForm();};
// 훈련 저장 이벤트: 입력 검증 및 기록 생성
$('workoutForm').onsubmit = e => {
    e.preventDefault();
    
    const category = $('category').value, exercise = (category==='Speed'&&$('speedType').value==='tempo'?$('speedSub').value:$('exercise').value).trim().replace(/\s+/g,' ').toUpperCase(), code = category==='Speed'?speedCode($('time').value):null, failed = code==='F', time = category==='Speed'?speedValue($('time').value):num('time'), reaction = code || num('reaction') === null ? null : rtSeconds(num('reaction')), weight = num('weight'), reps = num('reps'), sets = num('sets'), rpe = num('rpe');
    if(category==='Speed' && code==='FS' && $('speedType').value!=='full')return alert(dlText('FS는 풀루트에서만 선택할 수 있습니다.','FS is available only for full-route attempts.'));
    if(category==='Weights' && !['main','accessory'].includes($('weightRole').value)) return alert('Select Main or Accessory.');
    if(category==='Weights' && !$('supersetFields').hidden && !['main','accessory'].includes($('partnerRole').value)) return alert('Select the superset exercise type.');
    if (!exercise)
        return alert('Enter an exercise name.');
    if (category === 'Speed' && ![
        'full', 'partial', 'tempo'
    ].includes($('speedType').value))
        return alert('Select a speed training type.');
    if (rpe !== null && (!Number.isFinite(rpe) || rpe < 1 || rpe > 10))
        return alert('Enter an RPE between 1 and 10.');
    if (category === 'Weights' && (!Number.isFinite(weight) || weight < 0 || !Number.isInteger(reps) || reps < 1 || !Number.isInteger(sets) || sets < 1))
        return alert('Check weight, reps and sets.');
    if ((isRunningCategory(category) || (category === 'Speed' && time !== null)) && !failed && (!Number.isFinite(time) || time <= 0))
        return alert('Enter a valid positive time (optional for Speed).');
    if (category === 'Speed' && reaction !== null && (!Number.isFinite(reaction) || reaction < 0 || (!failed && time !== null && reaction >= time)))
        return alert('Check the reaction time.');
    const w = {
        ...(category==='Speed'?readSpeedLoad():loadFields(null)),
        sessionNumber: $('sessionNumber').value, sessionPeriod: $('sessionPeriod').value,
        weightRole: category==='Weights' ? $('weightRole').value : null,
        errors: category==='Speed' ? validErrors(draftErrors) : [],
        errorStatus: category==='Speed' ? (validErrors(draftErrors).length?'recorded':'clean') : 'unknown',
        id: editingId || globalThis.crypto?.randomUUID?.() || Date.now() + Math.random().toString(36), date: $('date').value, category, exercise, speedType: category === 'Speed' ? $('speedType').value : null, speedSub: category === 'Speed' ? $('speedSub').value : '', attemptCode: category==='Speed'?(code||(time===null?'N':null)):null, failed, failurePosition: failed ? (errorRegionText(draftErrors) || ($('failurePosition').value.trim())) : '', weight: category === 'Weights' ? weight : 0, reps: category === 'Weights' ? reps : 0, sets: category === 'Weights' ? sets : 0, time: [
            'Speed', 'Running', 'Sprint'
        ].includes(category) && !failed ? time : 0, reaction: category === 'Speed' ? reaction : null, netTime: category === 'Speed' && !failed && time !== null && reaction !== null ? Number((time - reaction).toFixed(3)) : null, rpe: rpe ?? null, memo: category==='Speed'?$('memo').value:''
    };
    if(category==='Speed'&&!validLoad(w))return alert(dlText('저항 또는 보조 중량을 확인해 주세요.','Check the resistance or assisted load.'));
    if(category==='Speed'&&editingId){const prior=workouts.find(x=>String(x.id)===String(editingId));if(Array.isArray(prior?.heatReached))w.heatReached=[...prior.heatReached];if(prior?.speedSupersetId){for(const k of ['speedSupersetId','speedSupersetRound','speedSupersetOrder','speedBlockId'])w[k]=prior[k];}}
    let batch=[w];
    if(category==='Speed') {
      const extra=[];
      for(const row of $('queuedSpeed').children){
        const get=k=>row.querySelector('[data-field='+k+']');
        const t=get('time').value.trim(), r=get('reaction').value.trim(), code=speedCode(t), f=code==='F';
        const time=speedValue(t), rt=code||r===''?null:rtSeconds(Number(r));
        if(code==='FS'&&$('speedType').value!=='full')return alert(dlText('FS는 풀루트에서만 선택할 수 있습니다.','FS is available only for full-route attempts.'));
        if((!f&&time!==null&&(!Number.isFinite(time)||time<=0))||(rt!==null&&(!Number.isFinite(rt)||rt<0||(!f&&time!==null&&rt>=time))))return alert('Check additional attempt times.');
        extra.push({...w,id:newWeightId(),attemptCode:code||(time===null?'N':null),time:f?0:time,reaction:rt,netTime:!f&&time!==null&&rt!==null?Number((time-rt).toFixed(3)):null,failed:f,failurePosition:f?(errorRegionText(row.failureErrors)||(get('location').value.trim())):'',errors:validErrors(row.failureErrors),errorStatus:validErrors(row.failureErrors).length?'recorded':'clean',rpe:0,memo:get('memo').value});
      }
      batch=[w,...extra];
      if(isFull(w)&&!window.race44.assign(batch))return;
      for(const x of extra)delete x.heatReached;
      if(typeOf(w)==='full'){const old=workouts.find(x=>String(x.id)===String(editingId));const offset=Math.max(0,...fullMembers(w).map(fullNumber));const same=old&&fullKey(old)===fullKey(w);batch.forEach((x,i)=>x.fullAttempt=i===0&&same?fullNumber(old):offset+i+(same?0:1));}
    }
    if(category==='Weights'){
      const rows=[{weight,reps,sets,repUnit:$('seconds315').checked?'sec':'rep',weightEA:$('weightEA').checked,repsEA:$('repsEA').checked,maxPercent:readRest($('maxPercent')),restSeconds:readRest($('restSeconds')),...($('weightRole').value==='main'?{rpe:num('mainSetRpe')}: {})},...Array.from($('extraWeightRows').children).map(readWeightRow)];
      const paired=!$('supersetFields').hidden;
      const partner=$('supersetExercise').value.trim().replace(/\s+/g,' ').toUpperCase();
      const partners=Array.from($('supersetRows').children).map((el,i)=>({...readWeightRow(el),sets:rows[i].sets,restSeconds:rows[i].restSeconds}));
      if(!rows.every(validWeightRow)|| (paired&&(!partner||partner===exercise.toUpperCase()||partners.length!==rows.length||!partners.every(validWeightRow))))return alert('Check additional weights, reps, sets and the superset exercise name.');
      batch=rows.flatMap((row,i)=>{const group=paired?newWeightId():null;const a={...w,...row,id:i===0?w.id:newWeightId(),...(paired?{supersetId:group,supersetPartner:partner,supersetOrder:1}:{})};return paired?[a,{...w,...partners[i],id:newWeightId(),exercise:partner,weightRole:$('partnerRole').value,supersetId:group,supersetPartner:exercise,supersetOrder:2}]:[a];});
      if(editingId&&!paired){const old=workouts.find(x=>x.id===editingId);if(old?.supersetId)Object.assign(batch[0],{supersetId:old.supersetId,supersetPartner:old.supersetPartner,supersetOrder:old.supersetOrder});}
    }
    if(category==='Weights'){
        const extra=readCards(w);
        if(!extra)return;
        batch.push(...extra);
        sequenceWeights(batch,w);
        if(!editingId)batch=batch.map(rmFill);
    }
    const retained=workouts.filter(x=>String(x.id)!==String(editingId)).map(x=>!w.meetId&&!x.meetId&&x.date===w.date&&String(x.sessionNumber)===w.sessionNumber?{...x,sessionPeriod:w.sessionPeriod}:x);
    if(w.meetId){const phase=r=>['p1','p2'].includes(r)?'practice':['q1','q2','q3','q4'].includes(r)?'qualification':'finals';for(let i=0;i<retained.length;i++){const x=retained[i];if(x.meetId===w.meetId&&x.date===w.date){const input=$('compTime_'+phase(x.round));if(input)retained[i]={...x,roundStart:input.value||null};}}}
    if(category==='Weights'){
        const position=editingId?workouts.findIndex(x=>String(x.id)===String(editingId)):retained.length;
        retained.splice(position<0?retained.length:position,0,...batch);
    }else retained.unshift(...batch);
    if(!persist(retained))
        return;
    selectedDate = w.date;
    currentMonth = new Date(w.date + 'T12:00:00');
    resetForm(w.date, category, w.speedType, w.speedSub, w.sessionNumber, w.sessionPeriod);
    renderAll();
};

// 기존 훈련 수정
function editWorkout(id) {
    const w = workouts.find(x => String(x.id) === String(id));
    if (!w)
        return;
    if (editingId && editingId !== id && !confirm('Discard current edits?'))
        return;
    openPage('entryPage');
    editingId = id;
    clearWeightRows(); speedQueue=[]; renderSpeedQueue(); $('restSeconds').value=w.restSeconds??'';$('maxPercent').value=w.maxPercent??'';
    setEA($('weight').closest('.row'),w);    $('sessionNumber').value = w.sessionNumber || '1'; $('sessionPeriod').value = w.sessionPeriod || 'Morning';
    $('weightRole').value=['main','accessory'].includes(w.weightRole)?w.weightRole:'';$('mainSetRpe').value=w.rpe??'';
    for (const k of [
        'date', 'category', 'exercise', 'memo'
    ])
        $(k).value = w[k] ?? '';
    for (const k of [
        'weight', 'reps', 'sets', 'time', 'rpe'
    ])
        $(k).value = w[k] || (k === 'weight' && w.category === 'Weights' ? 0 : '');
    $('reaction').value = w.reaction == null ? '' : (w.reaction * 100).toFixed(1).replace(/\.0$/, "");
    $('speedType').value = typeOf(w);
    if(w.category==='Speed')$('time').value=w.failed?'F':(['FS','N','S'].includes(w.attemptCode)?w.attemptCode:(w.time||'N'));
    $('failurePosition').value = w.failurePosition || '';
    $('formTitle').textContent = dlText('훈련 수정','Edit workout');
    $('saveButton').textContent = dlText('변경 사항 저장','Save changes');
    $('cancelButton').hidden = false;
    updateFields();
    updateSpeedSub(subOf(w));
    draftErrors=validErrors(w.errors);
    $('errorStatus').value=draftErrors.length?'recorded':'clean';
    renderDraftErrors();
    syncSleep();
    window.race44?.loadAttempt(w);
    $('formCard').scrollIntoView({
        behavior: 'smooth'
    });
}
// 최근 훈련 카드에 표시된 기록만 일괄 삭제 (다른 세션과 날짜는 유지)
// 최근 훈련 선택 상태: 모든 렌더링 함수에서 공유

window.refreshRecentBulk=function(){const b=$('recentBulkDelete');if(b){b.textContent=`DELETE SELECTED (${window.recentSelected.size})`;b.disabled=!window.recentSelected.size;}}
window.addRecentDelete=function(body,rows){
    const ids=new Set(rows.map(w=>String(w.id)));
    const b=document.createElement('button');
    b.type='button';b.className='recent-delete-button';
    b.textContent=document.documentElement.lang==='ko'?'훈련 삭제':'Delete workout';
    b.onclick=()=>{
        const count=workouts.filter(w=>ids.has(String(w.id))).length;
        if(!count)return;
        const ko=document.documentElement.lang==='ko';
        if(!confirm(ko?`이 훈련의 기록 ${count}개를 삭제할까?`:`Delete all ${count} records in this workout?`))return;
        if(!persist(workouts.filter(w=>!ids.has(String(w.id)))))return;
        for(const id of ids)selectedRecords.delete(id);
        if(ids.has(String(editingId)))resetForm();
        renderAll();
    };
    body.append(b);
}
// 훈련 삭제
function deleteWorkout(id) {
    if (confirm('Delete this workout?') && persist(workouts.filter(w => String(w.id) !== String(id)))) {
        if (editingId === id)
            resetForm();
        renderAll();
    }
}

