$('heatEdit').onclick=openRegionHeatEditor;
function analyzedForEdit(w){return w.category==='Speed';}
initErrorWall('errorInputWall');initErrorWall('errorHeatWall');
$('category').addEventListener('change',renderDraftErrors);

let sleepRecords=load('athlogSleep',{}),calendarMode='training';
// 종목별 운동 일수 및 수면 표시
function countDays(c){return new Set(workouts.filter(w=>w.category===c).map(w=>w.date)).size;}
function dailyValue(r,mode){return r?.[mode==='sleep'?'minutes':mode];}
function sleepBadge(r,mode){const v=dailyValue(r,mode);if(v==null)return '--';if(mode==='weight')return esc(v)+' kg';if(mode==='fatigue'||mode==='stress'){const i=v<=3?0:v<=6?1:v<=8?2:3;return '<span class="sleep-tone tone-'+i+'">'+esc(v)+'/10</span>';}const score=mode==='score';const limits=score?[90,80,70]:[480,420,360];if(v==null)return '--';const i=v>=limits[0]?0:v>=limits[1]?1:v>=limits[2]?2:3;return `<span class="sleep-tone tone-${i}">${score?esc(r.score)+' pts':sleepText(r)}</span>`;}
function sleepText(r){return `${Math.floor(r.minutes/60)}h ${r.minutes%60}m`;}
function syncSleep(force=false,allowBlank=false){const r=sleepRecords[$('date').value];$('sleepScore').value=r?.score??'';$('sleepHours').value=r?.minutes!=null?Math.floor(r.minutes/60):'';$('sleepMinutes').value=r?.minutes!=null?r.minutes%60:'';workoutSleep.load(r||{});if($('dailyWeight'))$('dailyWeight').value=r?.weight??'';$('dailyFatigue').value=r?.fatigue??'';$('dailyStress').value=r?.stress??'';const hasSleepEntry=r&&[r.weight,r.score,r.minutes,r.fatigue,r.stress].some(v=>v!==null&&v!==undefined&&v!==''&&Number.isFinite(Number(v)));const locked=force||(!hasSleepEntry&&!editingId&&!allowBlank);$('sleepGate').hidden=!locked;$('sessionFields').hidden=locked;$('sleepEdit').hidden=locked;}
const workoutSleep=attachSleepTimeAdvance($('sleepHours'),$('sleepMinutes'));
$('date').addEventListener('change',()=>syncSleep());
$('sleepEdit').onclick=()=>syncSleep(true);
function saveDailyCondition(only=false){if(!workoutSleep.validate()||!$('date').reportValidity())return;const d=$('date').value,score=num('sleepScore'),h=num('sleepHours'),m=num('sleepMinutes'),fatigue=num('dailyFatigue'),stress=num('dailyStress'),weight=$('dailyWeight').value.trim()===''?null:Number($('dailyWeight').value.replace(',','.'));if(![fatigue,stress].every(v=>v===null||Number.isInteger(v)&&v>=1&&v<=10))return alert(document.documentElement.lang==='ko'?'피로도와 스트레스는 1–10 사이로 입력해 주세요.':'Fatigue and stress must be 1–10.');if(weight!==null&&(!Number.isFinite(weight)||weight<=0||weight>1000))return alert('Check body weight');if(!d||![score,h,m].every(v=>v===null||Number.isInteger(v))||score<0||score>100||h<0||m<0||m>59||h*60+m>1440)return alert('Enter a valid sleep score and duration.');const next={...sleepRecords,[d]:{...sleepRecords[d],...workoutSleep.times(),score,weight,fatigue,stress,minutes:h===null&&m===null?null:(h??0)*60+(m??0)}};if(only&&[weight,score,fatigue,stress,next[d].minutes].every(n=>n==null||n===''))return alert(dlText('컨디션을 한 항목 이상 입력해 줘.','Enter at least one daily metric.'));
try{accountStore.setItem('athlogSleep',JSON.stringify(next));}catch{return alert('Unable to save sleep record.');}sleepRecords=next;syncSleep(false,true);renderCalendar();window.deltaProfileRefresh?.();return true;}
$('sleepContinue').onclick=()=>saveDailyCondition();
$('calendarModes').onclick=e=>{if(!e.target.dataset.mode)return;calendarMode=e.target.dataset.mode;for(const b of $('calendarModes').children)b.classList.toggle('active',b===e.target);renderCalendar();};

// 웨이트 세트 식별자 및 입력값 처리
function newWeightId(){return globalThis.crypto?.randomUUID?.()||Date.now()+Math.random().toString(36);}
function readRest(el){const v=el?.value.trim();return v?Number(v):null;}
function validWeightRow(r){return (r.maxPercent==null||(Number.isFinite(r.maxPercent)&&r.maxPercent>=0))&&(r.restSeconds==null||(Number.isInteger(r.restSeconds)&&r.restSeconds>=0))&&Number.isFinite(r.weight)&&r.weight>=0&&Number.isInteger(r.reps)&&r.reps>0&&Number.isInteger(r.sets)&&r.sets>0;}
function readWeightRow(el){const val=k=>{const v=el.querySelector(`[data-field="${k}"]`)?.value.trim();return v?Number(v):NaN;};return {repUnit:el.querySelector('[data-k=seconds315]').checked?'sec':'rep',weightEA:el.querySelector('[data-ea=weight]').checked,repsEA:el.querySelector('[data-ea=reps]').checked,weight:val('weight'),reps:val('reps'),sets:val('sets'),maxPercent:readRest(el.querySelector('[data-field=percent]')),restSeconds:readRest(el.querySelector('[data-field=rest]')),...(el.querySelector('[data-field=setRpe]')?.value?{rpe:Number(el.querySelector('[data-field=setRpe]').value)}:{})};}
function makeWeightRow(paired=false){const el=document.createElement('div');el.className='weight-extra';el.innerHTML=`${paired?'':'<div class="weight-set-head"><strong></strong><button type="button" class="secondary-button weight-set-remove" aria-label="Remove set" translate="no" data-entry-minus>−</button></div>'}<div class="row"><label>Weight (kg)<input inputmode="decimal" data-field="weight"></label><label>Reps<input inputmode="numeric" data-field="reps"></label>${paired?'':'<label>Sets<input inputmode="numeric" data-field="sets"></label>'}</div><div class="row"><label>% of 1RM<input type="number" min="0" step="any" inputmode="decimal" data-field="percent"></label>${paired?'':'<input type="hidden" data-field="rest">'}</div>`;for(const k of ['weight','reps'])eaFlag(el.querySelector('[data-field='+k+']'),k);const r=document.createElement('label');r.className='dl-set-rpe';r.innerHTML='RPE (1–10)<select data-field="setRpe"><option value="">—</option>'+Array.from({length:10},(_,i)=>`<option>${i+1}</option>`).join('')+'</select>';el.append(r);return el;}
// 웨이트 추가 입력 초기화
function paintWeightActions(){
 const toggle=$('toggleSuperset'),open=!$('supersetFields').hidden;
 $('addNextWeight').textContent=dlText('+ 운동 추가','+ Add exercise');
 toggle.textContent=open?dlText('슈퍼세트 취소','Cancel superset'):dlText('+ 슈퍼세트 추가','+ Add superset');
 toggle.setAttribute('aria-expanded',String(open));
}
function clearWeightRows(){
 $('dlExercises').replaceChildren();
 setEA($('weight').closest('.row'),null);
 $('maxPercent').value='';$('restSeconds').value='';$('extraWeightRows').replaceChildren();$('supersetRows').replaceChildren();$('supersetFields').hidden=true;$('supersetExercise').value='';$('partnerRole').value='';paintWeightActions();}
$('addWeightRow').onclick=()=>{
 const row=makeWeightRow(),partner=makeWeightRow(true);
 copyWeightRow(row,$('extraWeightRows').lastElementChild);
 if(!$('supersetFields').hidden)copyWeightRow(partner,$('supersetRows').lastElementChild);
 $('extraWeightRows').append(row);if(!$('supersetFields').hidden)$('supersetRows').append(partner);row.querySelector('button').onclick=()=>{const i=Array.from($('extraWeightRows').children).indexOf(row);$('supersetRows').children[i+1]?.remove();row.remove();};};
$('toggleSuperset').onclick=event=>{if(editingId)return alert('Edit existing records individually. Add new supersets in New workout.');const el=$('supersetFields');el.hidden=!el.hidden;paintWeightActions();$('supersetRows').replaceChildren();if(!el.hidden)for(let i=0;i<=$('extraWeightRows').children.length;i++)$('supersetRows').append(makeWeightRow(true));
 // A draft restore or session editor may also activate this control programmatically.
 if(!el.hidden&&event?.isTrusted)el.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
};

// 상태 버튼 공통 컴포넌트: 일반 풀루트는 4개, 대회는 3개.
function addSpeedCodeButtons(input,codes=['F','FS','N','S']){
 const box=document.createElement('div');box.style.cssText='display:flex;gap:4px;margin-top:5px';box.className='speed-code-buttons';
 for(const code of codes){const b=document.createElement('button');b.type='button';b.textContent=code;b.dataset.speedCode=code;b.setAttribute('aria-pressed','false');if(code==='FS')b.title='False start';b.style.cssText='flex:1;padding:6px 2px;min-height:30px';b.onclick=()=>{input.value=code;input.dispatchEvent(new Event('input',{bubbles:true}));};box.append(b);}input.closest('.row').after(box); const sync=()=>{const code=speedCode(input.value);for(const b of box.children){b.classList.toggle('active',b.textContent===code);b.setAttribute('aria-pressed',String(b.textContent===code));}}; input.addEventListener('input',sync);input.addEventListener('change',sync);sync();return box;
}
const mainSpeedButtons=addSpeedCodeButtons($('time'),['F','FS','N','S']);
refreshSpeedCodeLayout();
$('category').addEventListener('change',()=>{mainSpeedButtons.style.display=$('category').value==='Speed'?'flex':'none';});
// 추가 풀런 시도 번호 갱신
function renumberSpeedAttempts(){Array.from($('queuedSpeed').children).forEach((row,i)=>{row.querySelector('.attempt-number').textContent='ATTEMPT '+(i+2);row.querySelector('.attempt-time-label').textContent=(i+2)+' · Time (s)';});}
function renderSpeedQueue(){ $('queuedSpeed').replaceChildren(); }
// 풀루트 훈련·대회 공용 시간 입력 UI
function fullAttemptTimingMarkup(){return `<div class="row"><label><span class="attempt-time-label">Time (s)</span><input data-field="time" type="text" inputmode="decimal" autocomplete="off" autocorrect="off" autocapitalize="characters" placeholder="5.450 / F / FS / N / S"></label><label>Reaction time (0.01 s)<input data-field="reaction" inputmode="numeric" placeholder="18"></label><label>Net time (sec)<input data-field="net" readonly placeholder="Auto-calculated"></label></div>`;}
$('addSpeedAttempt').onclick=()=>{
 const row=document.createElement('div');row.className='weight-extra';
 row.innerHTML=`<div class="attempt-number">ATTEMPT</div>${fullAttemptTimingMarkup()}<input type="hidden" data-field="location"><select hidden data-field="status"><option value="unknown">Not analyzed</option><option value="clean">Clean</option><option value="recorded">Failure location</option></select><div data-field="errorDetails" class="error-log-expanded"><div class="error-log-heading">ERROR LOG (<span data-field="errorCount">0</span>)</div><div class="error-wall" data-field="wall"></div><ul data-field="errors"></ul></div><label><span class="attempt-memo-label315" translate="no">${noteT('시도 메모 (선택)','Attempt note (optional)')}</span><textarea data-field="memo" rows="2"></textarea></label><button type="button" class="secondary-button entry-minus" translate="no" aria-label="${noteT('시도 삭제','Remove attempt')}" translate="no" data-entry-minus>−</button>`;
 const get=k=>row.querySelector('[data-field='+k+']');
 const update=()=>{const t=get('time'),r=get('reaction'),code=speedCode(t.value);t.value=t.value.toUpperCase();r.disabled=!!code;if(code)r.value='';get('location').disabled=code!=='F';const a=Number(t.value),b=rtSeconds(Number(r.value));get('net').value=!code&&t.value.trim()&&r.value.trim()&&a>0&&b>=0&&b<a?(a-b).toFixed(3):'';};
 row.addEventListener('input',update);row.addEventListener('change',update);
 const marker={};speedQueue.push(marker);row.querySelector('.secondary-button').onclick=()=>{speedQueue.splice(speedQueue.indexOf(marker),1);row.remove();renumberSpeedAttempts();};
 $('queuedSpeed').append(row);window.race44.makeFields(row);setupQueuedFailure(row);renumberSpeedAttempts();addSpeedCodeButtons(get('time'));refreshSpeedCodeLayout();
};
resetForm();
loadProfile();
renderAll();


// 대회 국가·지역은 대회 정보에 보존하고 훈련 장소에는 경기장만 표시한다.
function trainingVenue(w,p=profile){
 const raw=String(w?.location||'').trim(),events=p?.speedMeets||[];
 const m=w?.meetId?events.find(e=>e.id===w.meetId):events.find(e=>e.venue&&raw&&[e.location,[e.country,e.region,e.venue].filter(Boolean).join(' · ')].includes(raw));
 return String(m?.venue||raw).trim();
}
// 운동 이름 자동완성
function installExerciseSuggestions(id, partner=false){
 const input=typeof id==='string'?$(id):id, box=document.createElement('div');
 box.className='exercise-suggestions'; box.hidden=true; input.after(box);const location=partner==='location';if(location){input.removeAttribute('list');input.dataset.locationSuggest='1';input.setAttribute('autocapitalize','characters');}
 input.setAttribute('autocomplete','off'); input.setAttribute('aria-autocomplete','list');
 let matches=[], active=-1;
 function close(){box.hidden=true;active=-1;input.setAttribute('aria-expanded','false');}
 function choose(name){input.value=location?upperPlace(name):name;input.dispatchEvent(new Event('change',{bubbles:true}));close();}
 function paint(){box.replaceChildren();matches.forEach((name,i)=>{const b=document.createElement('button');b.type='button';b.textContent=name;b.className=i===active?'suggest-active':'';b.addEventListener('pointerdown',e=>e.preventDefault());b.onclick=()=>choose(name);box.append(b);});box.hidden=!matches.length;input.setAttribute('aria-expanded',String(!!matches.length));}
 function refresh(){const q=input.value.trim().replace(/\s+/g,' ').toUpperCase();active=-1;if(!q){close();return;}if(location){const unique=new Map();for(const w of [...workouts].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))){const name=upperPlace(trainingVenue(w).replace(/\s+/g,' ')),key=name.toUpperCase();if(name&&!unique.has(key))unique.set(key,name);}matches=[...unique].filter(([k])=>k.includes(q)&&k!==q).map(([,n])=>n).slice(0,8);paint();return;}const category=partner?'Weights':$('category').value;matches=[...new Set(workouts.filter(w=>w.category===category).map(w=>String(w.exercise||'').trim().replace(/\s+/g,' ').toUpperCase()))].filter(n=>n.startsWith(q)&&n!==q).sort().slice(0,8);paint();}
 if(location){
 const uppercase=()=>{const start=input.selectionStart,end=input.selectionEnd,old=input.value,value=upperPlace(old);if(old===value)return;input.value=value;if(start!=null&&end!=null)input.setSelectionRange(start,end);};
 input.addEventListener('input',e=>{if(!e.isComposing)uppercase();});
 input.addEventListener('compositionend',()=>{uppercase();refresh();});
 }
 input.addEventListener('input',refresh);input.addEventListener('focus',refresh);input.addEventListener('blur',()=>setTimeout(close,150));
 input.addEventListener('keydown',e=>{if(box.hidden)return;if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();active=(active+(e.key==='ArrowDown'?1:active<0?0:-1)+matches.length)%matches.length;paint();}else if(e.key==='Enter'&&active>=0){e.preventDefault();choose(matches[active]);}else if(e.key==='Escape'){close();}});
 if(typeof id!=='string')return; $('category').addEventListener('change',close);$('workoutForm').addEventListener('reset',close);
}
installExerciseSuggestions('exercise');installExerciseSuggestions('supersetExercise',true);installExerciseSuggestions('trainingLocation','location');


function refreshRename(){const el=$('renameExercise'),old=el.value;el.replaceChildren(new Option('Select an exercise',''));const keys=[...new Set(workouts.filter(w=>w.category!=='Speed').map(w=>JSON.stringify([w.category,w.exercise])))].sort();for(const k of keys){const [c,n]=JSON.parse(k);el.add(new Option(c+' · '+n,k));}if(keys.includes(old))el.value=old;}
$('renameButton').onclick=()=>{const key=$('renameExercise').value,n=$('renameName').value.trim().replace(/\s+/g,' ').toUpperCase();if(!key||!n||/[\u0000-\u001f\u007f]/.test(n))return alert('Select an exercise and enter a valid new name.');const [c,old]=JSON.parse(key);if(!confirm('Rename all matching records to '+n+'?'))return;const next=workouts.map(w=>w.category===c?{...w,exercise:w.exercise===old?n:w.exercise,...(w.supersetPartner===old?{supersetPartner:n}:{})}:w);if(persist(next)){if(editingId)resetForm();$('renameName').value='';renderAll();refreshRename();}};
refreshRename();
$('sessionNumber').addEventListener('change',()=>{if(window.deltaSessionWorkspaceActive?.())return;const n=$('sessionNumber').value; $('sessionPeriod').value=workouts.find(w=>w.date===$('date').value&&String(w.sessionNumber)===n)?.sessionPeriod||({1:'Morning',2:'Afternoon',3:'Evening',4:'Evening'}[n]);});
$('date').addEventListener('change',()=>{$('sessionNumber').dispatchEvent(new Event('change'));});

