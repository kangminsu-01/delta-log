// 세션 전체 편집: 기존 ID·순서·슈퍼세트·오류분석·세트 식별자를 보존하며 변경 필드만 한 번 저장한다.
(function(){
 const t=(a,b)=>document.documentElement.lang==='ko'?a:b;
 const sessionKey=w=>String(w.sessionNumber||'unassigned');
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function el(tag,txt,cls){const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n;}
 function button(txt,fn,cls='secondary-button'){const b=el('button',txt,cls);b.type='button';b.onclick=fn;return b;}
 const entry=$('entryPage'),originalCard=$('formCard'),form=$('workoutForm'),editor=el('section',null,'session-workspace316');editor.id='sessionEditor316';editor.hidden=true;form.before(editor);
 let active=null,opening=false;
 window.deltaSessionWorkspaceActive=()=>!!active;
 // 필드의 변경이 없는 과거 데이터는 그대로 보존한다. 변경된 값만 검증한다.
 function parseNum(value,{min=0,integer=false,optional=false}={}){
  if(value===''){if(optional)return null;throw Error(t('필수 값을 입력해 주세요.','Enter a required value.'));}
  const n=Number(value);if(!Number.isFinite(n)||n<min||(integer&&!Number.isInteger(n)))throw Error(t('입력한 수치를 확인해 주세요.','Check the numeric value.'));
  return n;
 }
 function editPatch(original,edits){
  const next={...original};
  const has=k=>Object.prototype.hasOwnProperty.call(edits,k);
  const setNum=(k,options)=>{if(has(k))next[k]=parseNum(edits[k],options);};
  for(const k of ['memo','location'])if(has(k))next[k]=k==='location'?(globalThis.deltaCanonicalLocation?.(edits[k])??edits[k].trim()):edits[k];
  if(has('exercise')){
   const name=edits.exercise.trim().replace(/\s+/g,' ').toUpperCase();if(!name)throw Error(t('운동명을 입력해 주세요.','Enter an exercise name.'));next.exercise=name;
  }
  if(has('sessionPeriod'))next.sessionPeriod=edits.sessionPeriod;
  if(has('date')){if(!validDate(edits.date))throw Error(t('날짜를 확인해 주세요.','Check the date.'));next.date=edits.date;}
  if(has('sessionNumber'))next.sessionNumber=edits.sessionNumber;
  if(original.category==='Speed'&&has('regionErrors')){next.errors=validErrors(JSON.parse(edits.regionErrors));next.errorStatus=next.errors.length?'recorded':'clean';}
  if(['Weights','Plyometrics'].includes(original.category)){
   for(const k of ['weightEA','repsEA'])if(has(k))next[k]=!!edits[k];
  }
  if(original.category==='Weights'){
   setNum('weight',{min:0});setNum('reps',{min:1,integer:true});setNum('sets',{min:1,integer:true});setNum('restSeconds',{integer:true,optional:true});setNum('maxPercent',{optional:true});
   if(has('rpe')){const n=parseNum(edits.rpe,{min:1,integer:true,optional:true});if(n!=null&&n>10)throw Error('RPE 1–10');next.rpe=n;}
  }else if(original.category==='Speed'){
   // 상태 또는 시간 변경 시 이미 존재하는 오류분석 정보는 보존하고 기록·반응·순기록만 동기화한다.
   if(has('result')||has('time')||has('reactionMs')){
    const code=has('result')?edits.result:original.failed?'F':original.attemptCode||'time';
    if(!['time','F','FS','N','S'].includes(code))throw Error(t('결과를 확인해 주세요.','Check attempt result.'));
    if(code==='FS'&&typeOf(original)!=='full'&&original.attemptCode!=='FS')throw Error(t('FS는 풀루트에서만 선택할 수 있어요.','FS is only available for full-route attempts.'));
    if(code==='time'){
     const time=parseNum(has('time')?edits.time:String(original.time??''),{min:0.001});
     const rt=has('reactionMs')?parseNum(edits.reactionMs,{optional:true}):original.reaction==null?null:Number(original.reaction)*1000;
     const reaction=rt==null?null:rt/1000;if(reaction!=null&&(reaction>=time||reaction>=1))throw Error(t('반응시간을 확인해 주세요.','Check reaction time.'));
     Object.assign(next,{time,reaction,netTime:reaction==null?null:Number((time-reaction).toFixed(3)),failed:false,attemptCode:null});
    }else Object.assign(next,{time:code==='F'?0:null,reaction:null,netTime:null,failed:code==='F',attemptCode:code});
   }
  }else if(isRunningCategory(original.category)){
   setNum('distance',{min:0.001});
   if(original.runType==='FLY')setNum('flyAccelDistance',{min:0.001,optional:true});
   if(original.runType==='INTERVAL')setNum('restSeconds',{optional:true});
   if(original.runType==='TEMPO'&&has('runTempoPercent')){
    const n=parseNum(edits.runTempoPercent,{optional:true,integer:true});
    if(n!=null&&![...sprintTempoPercents340,65,75].includes(n))throw Error(t('템포 강도를 확인해 주세요.','Check tempo intensity.'));
    next.runTempoPercent=n;
   }
   if(has('result')||has('time')){
    const code=has('result')?edits.result:original.attemptCode==='N'?'N':'time';
    if(code==='N'){next.attemptCode='N';next.time=null;}else{next.attemptCode=null;next.time=parseNum(has('time')?edits.time:String(original.time??''),{min:0.001});}
   }
  }else if(original.category==='Plyometrics'){
   for(const k of ['height','distance','plyoWeight'])setNum(k,{optional:true});
   setNum('reps',{min:1,integer:true});setNum('sets',{min:1,integer:true});setNum('restSeconds',{integer:true,optional:true});
  }
  return next;
 }
 // 세션 데이터 집합은 기존 선택 시점과 현재 데이터가 모두 일치할 때만 교체한다.
 function mergeSession(current,originals,changes,removed=new Set()){
  const map=new Map(originals.map(w=>[String(w.id),w]));
  const present=new Map(current.map(w=>[String(w.id),w]));
  const first=originals[0],changed=()=>Error(t('세션 기록이 변경됐어요. 다시 열어서 수정해 주세요.','Session records changed. Reopen the session to edit.'));
  if(first&&current.filter(w=>w.date===first.date&&sessionKey(w)===sessionKey(first)&&!w.meetId).length!==originals.length)throw changed();
  for(const [id,w] of map)if(!present.has(id)||!same(present.get(id),w))throw changed();
  const moved=[...changes.values()].filter(w=>first&&(w.date!==first.date||sessionKey(w)!==sessionKey(first)));
  if(moved.length){const destination=moved[0];if(current.some(w=>!map.has(String(w.id))&&!w.meetId&&w.date===destination.date&&sessionKey(w)===sessionKey(destination)))throw Error(t('이 날짜에 같은 번호의 세션이 있어요. 다른 세션 번호를 선택해 주세요.','This date already has that session. Choose a different session number.'));}
  return current.filter(w=>!removed.has(String(w.id))).map(w=>changes.get(String(w.id))||w);
 }
 const validDate=d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d+'T00:00:00Z'))&&new Date(d+'T00:00:00Z').toISOString().slice(0,10)===d;
 window.deltaSessionEditMath={editPatch,mergeSession,validDate};
 // 실제 신규 훈련 폼은 하나만 유지한다. 운동 목록의 각 블록이 독립된 폼 상태를 보관한다.
 const clone=v=>JSON.parse(JSON.stringify(v)),key=()=>approved&&activeUser?'delta:session-edit:316:'+activeUser.id:null;
 const getDraft=()=>{try{const k=key();return k?JSON.parse(deltaProdLocal.getItem(k)||'null'):null;}catch{return null;}};
 const clearDraft=()=>{const k=key();if(k)deltaProdLocal.removeItem(k);};
 const sharedIds=['date','sessionNumber','sessionPeriod','trainingLocation','entryTrainingNote','dailyWeight','sleepScore','sleepHours','sleepMinutes','bedtime','wakeTime','sleepDuration','sleepExtras','dailyFatigue','dailyStress'];
 const val=(id,v)=>{$(id).value=v??'';};
 const set=(r,k,v)=>{const x=r.querySelector(k);if(x)x.value=v??'';};
 const tag=(r,w)=>{if(r)r.dataset.sessionOriginalId=w?.id==null?'':String(w.id);};
 const rows=id=>[...$(id).children];
 const recordCode=w=>w.failed?'F':w.attemptCode||w.time||'N';
 const rt=w=>w.reaction==null?'':Number.isInteger(w.reaction*100)?String(Math.round(w.reaction*100)):String(Math.round(w.reaction*1000));
 function name(w){return w.category==='Speed'?(w.speedSupersetId?t('스피드 슈퍼세트','Speed superset'):typeOf(w)==='full'?t('스피드 풀루트','Speed full route'):(w.speedSub||w.exercise||typeOf(w))):w.supersetId?t('웨이트 슈퍼세트','Weight superset')+' · '+w.exercise:w.exercise||w.category;}
 function blocks(originals){
  const output=[],by=new Map();
  // 스피드는 기존 블록의 순서, 웨이트는 실제 수행 순서를 유지한다.
  const speed=originals.filter(w=>w.category==='Speed'),others=originals.filter(w=>w.category!=='Speed');
  const speedGroups=speedBlocks(speed),blockKeys=new Map(speedGroups.flatMap((b,i)=>b.rows.map(w=>[String(w.id),i])));
  const ordered=[...speedGroups.flatMap(b=>b.rows),...others.sort((a,b)=>a.category==='Weights'&&b.category==='Weights'?(Number(a.exerciseOrder||0)-Number(b.exerciseOrder||0)||Number(a.eaSaved||0)-Number(b.eaSaved||0)):0)];
  // speedBlocks에서 지원하지 않는 오래된 스피드 기록 역시 빠짐없이 포함한다.
  const seen=new Set(ordered.map(w=>String(w.id)));for(const w of originals)if(!seen.has(String(w.id)))ordered.push(w);
  for(const w of ordered){
   const type=w.category==='Speed'?typeOf(w):'',k=w.category==='Speed'?(w.speedSupersetId?'ss:'+w.speedSupersetId:JSON.stringify(['Speed',w.speedBlockId||blockKeys.get(String(w.id))||'',type,...speedLoadSignature(w),type==='partial'?'':w.speedSub,type==='partial'?'':w.exercise])):w.category==='Weights'&&w.supersetId?JSON.stringify(['pair',w.supersetOrder===2?w.supersetPartner:w.exercise,w.supersetOrder===2?w.exercise:w.supersetPartner,w.exerciseOrder||0]):JSON.stringify([w.category,w.exercise,w.weightRole,w.runType,w.runGroup||'',w.category==='Sprint'?[w.distance??null,w.runType==='FLY'?w.flyAccelDistance??null:null,w.runType==='TEMPO'?w.runTempoPercent??null:null,w.runType==='INTERVAL'?w.restSeconds??null:null]:null,w.category==='Bouldering'?(w.boulderGroup||w.id):w.category==='Other'?w.id:'']);
   if(!by.has(k)){const b={id:newWeightId(),label:name(w),category:w.category,originals:[],state:null,initial:null};by.set(k,b);output.push(b);}by.get(k).originals.push(w);
  }
  const order=b=>Math.min(Infinity,...b.originals.map(w=>Number(w.sessionExerciseOrder)).filter(n=>Number.isFinite(n)&&n>0));
  return output.sort((a,b)=>{const left=order(a),right=order(b);return left===right?0:left-right;});
 }
 function tagNodes(){return [
  $('timeFields'),$('weightFields'),...rows('queuedSpeed'),...rows('extraWeightRows'),...rows('supersetRows'),...rows('runRows'),...(window.deltaSprintExtra330?.nodes()||[]),...(window.deltaBoulder330?.nodes()||[]),...rows('plyoRows'),...$('partRows').querySelectorAll('[data-reps]> *'),...$('dlExercises').querySelectorAll('.dl-rows > *')
 ];}
 function readState(){return {form:window.deltaDraftFormState.snapshot(),tags:tagNodes().map(n=>n.dataset.sessionOriginalId||'')};}
 function restoreState(state){
  window.deltaDraftFormState.hydrate(state.form);
  const nodes=tagNodes(),tags=[...state.tags];
  const first=nodes.indexOf($('plyoRows').firstElementChild),oldRows=state.form.training?.plyoRows||[];
  if(first>=0&&oldRows.length){
   const expanded=oldRows.flatMap((row,i)=>[tags[first+i]||'',...Array(plyoSetCount(row.data?.sets)-1).fill('')]);
   tags.splice(first,oldRows.length,...expanded);
  }
  nodes.forEach((n,i)=>n.dataset.sessionOriginalId=tags[i]||'');
 }
 function comparable(state){const d=clone(state);d.form.common.speedResistanceType||='weight';d.form.common.speedBandLevel||='medium';for(const id of sharedIds)delete d.form.common[id];return JSON.stringify(d);}
 function copyCommon(){if(!active)return;active.shared=Object.fromEntries(sharedIds.slice(0,5).map(id=>[id,$(id)?.value??'']));}
 function applyCommon(){
  const c=active.shared;
  for(const id of sharedIds.slice(0,5)){if(id==='sessionNumber'&&c[id]&&!Array.from($(id).options).some(o=>o.value===c[id]))$(id).add(new Option(t('미지정','Unassigned'),c[id]));val(id,c[id]);}
  // 숨겨진 일일 입력이나 메모 저장 버튼으로 원본을 먼저 변경하지 않도록 한다.
  syncSleep(false,true);$('sleepEdit').hidden=true;$('sleepGate').hidden=true;$('sessionFields').hidden=false;
  $('entryNoteSave').hidden=true;$('meetBar').hidden=true;
  $('formTitle').textContent=t('세션 수정','Edit session');$('saveButton').textContent=t('수정 완료','Save changes');$('cancelButton').hidden=false;$('cancelButton').textContent=t('취소','Cancel');form.noValidate=true;
  $('trainingLocation').placeholder=active.mixedLocation?t('장소가 다름 · 비워 두면 기존 값 유지','Mixed locations · leave blank to retain existing'):t('훈련 장소','Training location');
  $('category').disabled=!!window.deltaSpeedSuperset?.active()||!!active.blocks[active.index]?.originals.length;
  // 원래 카테고리/구간을 실수로 바꿔 전체 운동이 사라지지 않도록, 새 종목은 아래 운동 추가에서 선택한다.
  if($('trainingDateDisplay'))$('trainingDateDisplay').textContent=formatTrainingDate(c.date);
 }
 function fillWeightRow(row,w){for(const [k,v] of Object.entries({weight:w.weight,reps:w.reps,sets:w.sets||1,percent:w.maxPercent,rest:w.restSeconds,setRpe:w.rpe}))set(row,'[data-field='+k+']',v);setEA(row,w);tag(row,w);}
 function loadGroup(block){
  const ws=block.originals,w=ws[0],c=active.shared;
  if(w?.category==='Speed'&&typeOf(w)==='unknown')block.unsupported=true;
  if(c.sessionNumber==='unassigned'&&!Array.from($('sessionNumber').options).some(o=>o.value==='unassigned'))$('sessionNumber').add(new Option(t('미지정','Unassigned'),'unassigned'));
  resetForm(c.date,w?.category||block.category,w?.category==='Speed'?typeOf(w):'full',w?.speedSub||'',c.sessionNumber||'1',c.sessionPeriod||'Morning');
  for(const n of tagNodes())tag(n,null);
  if(!w){applyCommon();return;}
  val('category',w.category);val('exercise',w.exercise);val('memo',w.memo);setSpeedLoad(w);
  updateFields();updateSpeedSub(w.speedSub||'');if(w.category!=='Speed')val('exercise',w.exercise);
  if(w.category==='Weights'){
   const paired=!!w.supersetId,parts=paired?ws.filter(x=>Number(x.supersetOrder)!==2):ws,partners=paired?parts.map(a=>ws.find(x=>x.supersetId===a.supersetId&&Number(x.supersetOrder)===2)):[],first=parts[0]||w;
   val('exercise',first.exercise);val('weightRole',first.weightRole);for(const [id,v] of Object.entries({weight:first.weight,reps:first.reps,sets:first.sets||1,maxPercent:first.maxPercent,restSeconds:first.restSeconds,mainSetRpe:first.rpe}))val(id,v);setEA($('weight').closest('.row'),first);tag($('weightFields'),first);
   for(const x of parts.slice(1)){$('addWeightRow').onclick();fillWeightRow($('extraWeightRows').lastElementChild,x);}
   if(paired&&partners.every(Boolean)&&partners.length){$('toggleSuperset').onclick();val('supersetExercise',partners[0].exercise);val('partnerRole',partners[0].weightRole);rows('supersetRows').forEach((r,i)=>fillWeightRow(r,partners[i]));}
   else if(paired)block.unsupported=true;
  }else if(w.category==='Speed'){
   if(w.speedSupersetId){
    const groups=[...new Set(ws.map(x=>Number(x.speedSupersetOrder)))].sort((a,b)=>a-b);
    const rounds=[...new Set(ws.map(x=>Number(x.speedSupersetRound)))].sort((a,b)=>a-b);
    const configs=groups.map(g=>{const x=ws.find(y=>Number(y.speedSupersetOrder)===g);return {type:typeOf(x),mode:x.speedLoadMode||'',sub:x.speedSub||'',kg:x.speedLoadKg??'',kind:x.speedResistanceType||'weight',band:x.speedBandLevel||'medium'};});
    const members=rounds.map(r=>groups.map(g=>{const members=ws.filter(x=>Number(x.speedSupersetOrder)===g&&Number(x.speedSupersetRound)===r);if(!members.length)block.unsupported=true;return {rest:members[0]?.restSeconds??'',attempts:members.map(x=>({originalId:String(x.id),time:String(recordCode(x)),reaction:rt(x),memo:x.memo||'',status:x.errorStatus||'clean',errors:x.errors||[]}))};}));
    if(groups.length>=2&&groups.length<=5&&!block.unsupported)window.deltaSpeedSuperset.restore({schema:1,configs,rounds:members});else block.unsupported=true;
   }else if(typeOf(w)==='partial'){
    const sets=new Map();for(const x of ws){const k=JSON.stringify([x.partGroup,x.partSet,x.speedSub,...speedLoadSignature(x)]);if(!sets.has(k))sets.set(k,[]);sets.get(k).push(x);}
    $('partRows').replaceChildren();for(const setRows of sets.values()){window.deltaSessionRowBuilders.partRow(setRows[0]);const box=$('partRows').lastElementChild.querySelector('[data-reps]');box.replaceChildren();for(const x of setRows){window.deltaSessionRowBuilders.repRow(box,x);tag(box.lastElementChild,x);}}
   }else{
    val('time',recordCode(w));val('reaction',rt(w));val('memo',w.memo);draftErrors=validErrors(w.errors);val('errorStatus',draftErrors.length?'recorded':'clean');renderDraftErrors();tag($('timeFields'),w);$('time').dispatchEvent(new Event('input',{bubbles:true}));
    for(const x of ws.slice(1)){$('addSpeedAttempt').onclick();const row=$('queuedSpeed').lastElementChild;set(row,'[data-field=time]',recordCode(x));set(row,'[data-field=reaction]',rt(x));set(row,'[data-field=memo]',x.memo);row.failureErrors=validErrors(x.errors);row.renderFailure();tag(row,x);row.querySelector('[data-field=time]').dispatchEvent(new Event('input',{bubbles:true}));}
   }
   $('speedLoadMode').dispatchEvent(new Event('change',{bubbles:true}));
  }else if(isRunningCategory(w.category)){
   val('runType',w.runType||(w.category==='Sprint'?'SPRINT':'RUNNING'));$('runRows').replaceChildren();for(const x of ws){window.deltaSessionRowBuilders.runRow(x);tag($('runRows').lastElementChild,x);}
  }else if(w.category==='Bouldering'){window.deltaBoulder330?.load(ws);window.deltaBoulder330?.nodes().forEach((r,i)=>tag(r,ws[i]));}
  else if(w.category==='Plyometrics'){$('plyoRows').replaceChildren();for(const x of ws){const cards=plyoRecordRows(x);tag(cards[0],x);}}
  applyCommon();refreshThreeChoices();
 }
 function focusGroup(i){
  if(!active||i<0||i>=active.blocks.length)return;opening=true;
  try{active.index=i;const b=active.blocks[i];if(b.state){restoreState(b.state);applyCommon();}else{loadGroup(b);b.state=readState();b.initial=b.originals.length?comparable(b.state):null;}
   firstRemove.hidden=!rows('queuedSpeed').length;paint();if(b.unsupported)status.textContent=t('이전 형식의 불완전한 그룹은 원본을 보존합니다. 이 그룹을 변경하지 않고 다른 운동을 수정할 수 있어요.','Incomplete legacy group retained. Other blocks can still be edited.');
  }finally{opening=false;}
 }
 function stash(){if(!active||opening)return;firstRemove.hidden=!rows('queuedSpeed').length;copyCommon();if(active.blocks[active.index])active.blocks[active.index].state=readState();}
 const firstRemove=button(t('첫 시도 삭제','Remove first attempt'),()=>{
  const row=$('queuedSpeed').firstElementChild;if(!active||!row)return;
  const get=k=>row.querySelector('[data-field='+k+']')?.value;
  val('time',get('time'));val('reaction',get('reaction'));val('memo',get('memo'));draftErrors=validErrors(row.failureErrors||[]);val('errorStatus',draftErrors.length?'recorded':'clean');renderDraftErrors();$('timeFields').dataset.sessionOriginalId=row.dataset.sessionOriginalId||'';const remove=[...row.children].find(x=>x.tagName==='BUTTON'&&x.classList.contains('secondary-button'));if(remove)remove.click();else row.remove();renumberSpeedAttempts();$('time').dispatchEvent(new Event('input',{bubbles:true}));saveDraft(true);
 });firstRemove.id='sessionFirstAttemptRemove316';firstRemove.setAttribute('aria-label',firstRemove.textContent);firstRemove.setAttribute('translate','no');firstRemove.classList.add('entry-minus');firstRemove.textContent='−';$('timeFields').append(firstRemove);
 const notice=el('div',null,'card');notice.id='sessionDraftNotice316';notice.hidden=true;$('home').prepend(notice);
 window.deltaEditResume315=()=>{
  const d=getDraft();if(!d||!Array.isArray(d.originals))return null;
  return {date:d.date,run:()=>open(d.date,d.session,true)};
 };
 function updateNotice(){const d=getDraft();notice.hidden=!d;notice.replaceChildren();if(!d)return;notice.append(el('strong',t('수정 중인 세션이 있습니다','Unfinished session edit')),el('p',d.date+' · '+t('세션 ','Session ')+d.session),button(t('수정 이어서 하기','Resume edit'),()=>open(d.date,d.session,true)),button(t('수정 임시저장 삭제','Discard edit draft'),()=>{if(confirm(t('수정 임시저장을 삭제할까요? 기존 훈련은 유지됩니다.','Discard the edit draft? Saved workouts are retained.'))){clearDraft();updateNotice();}}));}
 function saveDraft(force=false){if(!active||opening||!key()||String(active.owner)!==String(activeUser?.id))return false;try{stash();const d=clone(active);delete d.saving;const raw=JSON.stringify(d),k=key();if(!force&&deltaProdLocal.getItem(k)===raw)return true;deltaProdLocal.setItem(k,raw);if(deltaProdLocal.getItem(k)!==raw)throw Error('storage');$('draftStatus').textContent=t('수정 임시저장 완료','Edit draft autosaved');return true;}catch(e){$('draftStatus').textContent=t('수정 임시저장 실패','Edit draft failed');return false;}}
 function moveSessionBlock(source,target){
  if(!active||opening||active.saving||source===target)return;
  const from=active.blocks.indexOf(source),to=active.blocks.indexOf(target);
  if(from<0||to<0)return;
  stash();
  const selected=active.blocks[active.index],y=window.scrollY;
  active.blocks.splice(from,1);active.blocks.splice(to,0,source);
  active.index=active.blocks.indexOf(selected);
  paint();saveDraft(true);requestAnimationFrame(()=>window.scrollTo(0,y));
 }
 let status=null;function paint(){
  editor.hidden=false;editor.replaceChildren();const heading=el('div',null,'session-edit-head316');heading.append(el('strong',t('세션 운동 목록','Session exercises')));editor.append(heading);
  active.blocks.forEach((b,i)=>{const line=el('div',null,'session-edit-line316');const selected=i===active.index;
   const openButton=button((i+1)+'. '+(b.originals[0]?.speedSupersetId||b.originals[0]?.supersetId?b.label:(b.state?.form.common.exercise||b.label||b.category)),()=>{if(!selected){stash();focusGroup(i);saveDraft();}},'secondary-button session-block316');openButton.setAttribute('aria-pressed',String(selected));line.append(openButton);
   line._sessionExercise=b;
   const grip=window.deltaSpeedInline.attachReorderHandle(line,line,()=>[...editor.querySelectorAll('.session-edit-line316')],target=>{
    if(line.isConnected&&target.isConnected)moveSessionBlock(b,target._sessionExercise);
   },'=',openButton,true);
   grip.classList.add('session-drag-handle332');grip.setAttribute('aria-label',t('운동 순서 변경: ','Reorder exercise: ')+b.label);
   if(active.blocks.length<2){grip.tabIndex=-1;grip.setAttribute('aria-disabled','true');}
   line.append(button('×',()=>{if(!confirm(t('이 운동을 수정본에서 제거할까요? 원본은 수정 완료 전까지 유지됩니다.','Remove this exercise from the draft? Saved records are retained until final save.')))return;stash();const was=active.blocks[active.index];active.blocks.splice(i,1);if(!active.blocks.length){active.blocks.push({id:newWeightId(),label:t('새 운동','New exercise'),category:b.category,originals:[],state:null,initial:null});focusGroup(0);}else if(was===b)focusGroup(Math.min(i,active.blocks.length-1));else{active.index=active.blocks.indexOf(was);paint();}saveDraft();}));editor.append(line);});
  editor.append(button(t('+ 운동 추가','+ Add exercise'),()=>{stash();active.blocks.push({id:newWeightId(),label:t('새 운동','New exercise'),category:$('category').value,originals:[],state:null,initial:null});focusGroup(active.blocks.length-1);saveDraft();},'secondary-button session-add316'));
  const moveExercise=button(t('선택 운동 세션 이동','Move selected exercise to session'),()=>{
   stash();const block=active.blocks[active.index];if(!block.originals.length){status.textContent=t('저장된 운동을 선택해 줘.','Choose a saved exercise.');return;}
   if(active.shared.date!==active.date||active.shared.sessionNumber!==active.session||active.shared.sessionPeriod!==active.initialPeriod||active.shared.trainingLocation!==active.initialLocation||active.shared.entryTrainingNote!==active.initialNote||active.blocks.some(b=>!b.originals.length||b.state&&b.initial!==null&&comparable(b.state)!==b.initial)||active.blocks.flatMap(b=>b.originals).length!==active.originals.length){status.textContent=t('현재 수정 내용을 먼저 저장한 뒤 운동을 이동해 줘.','Save the current edits before moving an exercise.');return;}
   const dialog=el('dialog'),label=el('label',t('이동할 세션','Destination session')),select=el('select');for(const value of ['1','2','3','4']){select.add(new Option(t('세션 ','Session ')+value,value));}
   select.value=active.session==='1'?'2':'1';label.append(select);dialog.append(label,button(t('취소','Cancel'),()=>dialog.close()),button(t('이동','Move'),()=>{
    const target=select.value;if(target===active.session){dialog.close();return;}
    const source=active.originals,ids=new Set(block.originals.map(w=>String(w.id)));if(source.some(w=>!workouts.some(x=>String(x.id)===String(w.id)&&same(x,w)))){status.textContent=t('원본이 변경됐어. 세션을 다시 열어 줘.','Session changed. Reopen it.');dialog.close();return;}
    const destinationRows=workouts.filter(w=>!w.meetId&&w.date===active.date&&sessionKey(w)===target);const destPeriod=destinationRows[0]?.sessionPeriod;
    const orders=destinationRows.map(w=>Number(w.sessionExerciseOrder)).filter(n=>Number.isFinite(n)&&n>0);
    const destOrder=orders.length?Math.max(...orders)+1:undefined;
    const next=workouts.map(w=>ids.has(String(w.id))?{...w,sessionNumber:target,sessionExerciseOrder:destOrder,...(destPeriod?{sessionPeriod:destPeriod}:{})}:w);
    if(!persist(next))return;const date=active.date;dialog.close();clearDraft();leave(true);selectedDate=date;currentMonth=new Date(date+'T12:00:00');renderAll();
   },'primary'));dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();
  });editor.append(moveExercise);
  status=el('small',null,'session-status316');status.setAttribute('role','status');editor.append(status);
 }
 // 각 기존 입력 행의 식별자: 새 세트는 빈 값, 제거한 세트는 후보에 들어오지 않는다.
 function candidateIds(){
  const c=$('category').value;if(c==='Speed'&&window.deltaSpeedSuperset?.active())return [];
  const id=n=>n?.dataset.sessionOriginalId||'';
  if(c==='Speed')return $('speedType').value==='partial'?[...$('partRows').querySelectorAll('[data-reps] > *')].map(id):[id($('timeFields')),...rows('queuedSpeed').map(id)];
  if(c==='Weights'){const main=[$('weightFields'),...rows('extraWeightRows')],paired=!$('supersetFields').hidden,partners=rows('supersetRows');return [...main.flatMap((r,i)=>paired?[id(r),id(partners[i])]:[id(r)]),...[...$('dlExercises').querySelectorAll('.dl-rows > *')].map(id)];}
  if(isRunningCategory(c))return [...rows('runRows'),...(c==='Sprint'?window.deltaSprintExtra330?.nodes()||[]:[])].map(id);if(c==='Bouldering')return (window.deltaBoulder330?.nodes()||[]).map(id);if(c==='Plyometrics')return rows('plyoRows').map(id);return [active.blocks[active.index]?.originals[0]?.id||''];
 }
 function mergeCandidate(candidate,ids,originals){
  const map=new Map(originals.map(w=>[String(w.id),w])),used=new Set();
  return candidate.map((w,i)=>{let id=String(w.sessionOriginalId||ids[i]||''),old=map.get(id);const next={...w};delete next.sessionOriginalId;
   if(!old||used.has(id)||old.category!==w.category)return next;used.add(id);
   const retained={...old,...next,id:old.id};
   // 슈퍼세트 취소 시 오래된 연결 필드를 남기지 않는다.
   for(const k of ['supersetId','supersetOrder','supersetPartner','speedSupersetId','speedSupersetRound','speedSupersetOrder','speedBlockId','partGroup','partSet','partRep','partStart','partEnd','fullAttempt'])if(!(k in next))delete retained[k];
   // 기존 웨이트 세트별 메모는 공통 입력에서 변경하지 않는 한 그대로 둔다.
   if(['Weights','Running','Plyometrics','Other'].includes(w.category))retained.memo='';
   return retained;
  });
 }
 // An intensity-only edit must not re-parse unrelated legacy timing fields or rebuild the entire form.
 function tempoOnlyRows(block){
  if(!block.originals.length||!block.state||block.initial===null||!block.originals.every(w=>w.category==='Speed'&&typeOf(w)==='tempo'&&!w.speedSupersetId))return null;
  const before=JSON.parse(block.initial),after=JSON.parse(comparable(block.state));before.form.common.speedResistanceType||='weight';before.form.common.speedBandLevel||='medium';const sub=after.form.common.speedSub;
  if(!speedGroups.tempo.includes(sub)||sub===before.form.common.speedSub)return null;
  for(const state of [before,after]){delete state.form.common.speedSub;delete state.form.common.exercise;}
  if(!same(before,after))return null;
  return block.originals.map(w=>({...w,speedSub:sub,exercise:sub}));
 }
 function collectBlock(block){
  if(block.state&&block.initial!==null&&comparable(block.state)===block.initial)return clone(block.originals);
  if(block.unsupported)throw Error(t('이전 형식의 운동은 변경하지 않고 저장해 주세요.','Keep this incomplete legacy block unchanged.'));
  const ids=candidateIds();let captured=null;
  const before=workouts;const previousSaved=submitSaved;
  // 기존 입력 저장기는 변환·검증까지 그대로 호출한다. 실제 persist 직전에 후보만 받아 DB 쓰기를 중단한다.
  try{workouts=[];window.deltaSessionBatchCapture=next=>{captured=clone(next);};form.onsubmit({preventDefault(){}});}finally{window.deltaSessionBatchCapture=null;workouts=before;submitSaved=previousSaved;}
  if(!captured||!captured.length)throw Error(t('운동 입력값을 확인해 주세요.','Check the exercise values.'));
  return mergeCandidate(captured,ids,block.originals);
 }
 function finalRows(groups,shared,initial){
  let speedOrder=0,weightOrder=0;const fullCounts=new Map(),partCounts=new Map(),partSetNumbers=new Map();
  return groups.flatMap((group,gi)=>{const weightRanks=new Map(),blockId=group.find(w=>w.speedBlockId)?.speedBlockId||newWeightId();return group.map(w=>{
   const x={...w,sessionExerciseOrder:gi+1,date:shared.date,sessionNumber:shared.sessionNumber==='unassigned'?'':shared.sessionNumber,sessionPeriod:shared.sessionPeriod===initial.period&&initial.ids.has(String(w.id))?(initial.ids.get(String(w.id)).sessionPeriod||'Morning'):shared.sessionPeriod||w.sessionPeriod||'Morning'};
   if(shared.trainingLocation!==initial.location||!initial.ids.has(String(w.id)))x.location=window.deltaCanonicalLocation(shared.trainingLocation);else x.location=initial.ids.get(String(w.id)).location;
   if(x.category==='Weights'){const k=x.supersetId||JSON.stringify([x.exercise,x.weightRole]);if(!weightRanks.has(k))weightRanks.set(k,++weightOrder);x.exerciseOrder=weightRanks.get(k);x.eaSaved=weightOrder*10000+speedOrder++;}
   if(x.category==='Speed'){x.speedSummaryOrder=++speedOrder;if(!x.speedBlockId)x.speedBlockId=blockId;const k=JSON.stringify([...speedLoadSignature(x),x.speedSub,x.exercise]);if(typeOf(x)==='full'){x.fullAttempt=(fullCounts.get(k)||0)+1;fullCounts.set(k,x.fullAttempt);}else if(typeOf(x)==='partial'){const setKey=JSON.stringify([gi,x.partGroup,x.partSet,k]);if(!partSetNumbers.has(setKey)){const n=(partCounts.get(k)||0)+1;partCounts.set(k,n);partSetNumbers.set(setKey,n);}x.partSet=partSetNumbers.get(setKey);}}
   return x;
  });});
 }
 function replaceSession(current,originals,next,swap=false){
  const ids=new Map(originals.map(w=>[String(w.id),w])),first=originals[0],sameSession=w=>!w.meetId&&w.date===first.date&&sessionKey(w)===sessionKey(first);
  const currentRows=current.filter(sameSession);
  if(currentRows.length!==originals.length||currentRows.some(w=>!ids.has(String(w.id))||!same(w,ids.get(String(w.id)))))throw Error(t('원본 세션이 변경되었습니다. 다시 열어 주세요.','Original session changed. Reopen it.'));
  const destination=next[0], occupied=destination?current.filter(w=>!ids.has(String(w.id))&&!w.meetId&&w.date===destination.date&&sessionKey(w)===sessionKey(destination)):[];
  if(occupied.length&&(!swap||destination.date!==first.date))throw Error(t('이 날짜에 같은 번호의 세션이 있습니다.','That date already has the session number.'));
  if(new Set(next.map(w=>String(w.id))).size!==next.length)throw Error(t('중복 기록이 있습니다.','Duplicate record IDs.'));
  const occupiedIds=new Set(occupied.map(w=>String(w.id)));
  const out=current.filter(w=>!ids.has(String(w.id))).map(w=>occupiedIds.has(String(w.id))?{...w,sessionNumber:first.sessionNumber}:w),idx=current.findIndex(w=>ids.has(String(w.id)));out.splice(Math.max(0,idx),0,...next);return out;
 }
 window.deltaSessionEditMath316={blocks,mergeCandidate,finalRows,replaceSession,tempoOnlyRows};
 function finish(e){e?.preventDefault();if(!active||opening||active.saving)return;
  if(!approved||String(activeUser?.id)!==String(active.owner))return;
  stash();const oldIndex=active.index,changed=active.shared,groups=[];active.saving=true;
  try{
   if(!validDate(changed.date))throw Error(t('날짜를 확인해 주세요.','Check the date.'));
   for(let i=0;i<active.blocks.length;i++){const b=active.blocks[i];if(b.originals.length&&(!b.state||b.initial!==null&&comparable(b.state)===b.initial)){groups.push(clone(b.originals));continue;}const tempo=tempoOnlyRows(b);if(tempo){groups.push(tempo);continue;}focusGroup(i);groups.push(collectBlock(b));}
   const next=finalRows(groups,changed,{location:active.initialLocation,period:active.initialPeriod,ids:new Map(active.originals.map(w=>[String(w.id),w]))});
   const removed=active.originals.filter(w=>!next.some(x=>String(x.id)===String(w.id))).length;
   if(removed&&!confirm(t(removed+'개 기존 기록을 삭제하고 수정 완료할까요?', 'Save changes and remove '+removed+' original records?'))){focusGroup(oldIndex);return;}
   const dest=next[0], originalsIds=new Set(active.originals.map(w=>String(w.id)));
   const swap=!!dest&&dest.date===active.date&&sessionKey(dest)!==active.session&&workouts.some(w=>!w.meetId&&!originalsIds.has(String(w.id))&&w.date===dest.date&&sessionKey(w)===sessionKey(dest));
   if(swap&&!confirm(t('세션 '+active.session+'과 세션 '+sessionKey(dest)+'의 번호를 서로 바꿀까요? 두 세션의 기록과 메모는 각각 유지됩니다.','Swap sessions '+active.session+' and '+sessionKey(dest)+'? Records and notes stay with their respective sessions.'))){focusGroup(oldIndex);return;}
   const merged=replaceSession(workouts,active.originals,next,swap);
   const moved=changed.date!==active.date||changed.sessionNumber!==active.session;
   // 교환은 기존 메모를 각 세션에 붙인 채 저장한다. 날짜를 옮기는 경우 기존 충돌 방지 규칙 유지.
   if(swap){
    const notes=noteMap(profile),from=sessionNoteKey(active.date,active.session),to=sessionNoteKey(changed.date,changed.sessionNumber);
    const left=trainingNoteText(changed.entryTrainingNote).trim(),right=readTrainingNote('session',changed.date,changed.sessionNumber);
    if(left)notes.sessions[to]=left;else delete notes.sessions[to];
    if(right)notes.sessions[from]=right;else delete notes.sessions[from];
    if([active.session,changed.sessionNumber].includes(legacyNoteSession(active.date)))delete notes.days[active.date];
    const oldP=profile,oldW=workouts;try{
     accountStore.setItem('trainingProfile',JSON.stringify({...profile,trainingNotes:notes}));
     profile={...profile,trainingNotes:notes};
     if(!persist(merged))throw Error('Save failed');
    }catch(e){try{accountStore.setItem('trainingProfile',JSON.stringify(oldP));accountStore.setItem('trainingWorkouts',JSON.stringify(oldW));profile=oldP;workouts=oldW;}catch{}throw Error(t('세션 교환 저장에 실패했어요. 원본을 확인해 주세요.','Session swap failed. Check the original records.'));}
   }else{
    if(!persist(merged))throw Error(t('저장하지 못했어요.','Unable to save.'));
    if(moved&&!moveSessionNote(active.date,active.session,changed.date,changed.sessionNumber))alert(t('훈련은 수정됐지만 메모 이동에 실패했어요.','Workout saved, but note move failed.'));
    if(changed.entryTrainingNote!==active.initialNote&&!saveTrainingNoteProfile(withTrainingNotes(profile,changed.date,changed.sessionNumber,{session:changed.entryTrainingNote})))alert(t('훈련 수정 완료. 메모 저장에 실패했어요.','Workout saved; note save failed.'));
   }
   clearDraft();leave(true);selectedDate=changed.date;currentMonth=new Date(changed.date+'T12:00:00');renderAll();updateNotice();
   const toast=el('div',t('세션 수정이 완료되었습니다.','Session updated.'),'save-toast');document.body.append(toast);setTimeout(()=>toast.remove(),2000);
  }catch(err){status.textContent=err.message;saveDraft(true);}finally{if(active){active.saving=false;saveDraft(true);}}
 }
 function leave(returnHome=false){const origin=entryOrigin;entryOrigin=null;active=null;editor.hidden=true;editor.replaceChildren();form.classList.remove('session-editing316');$('entryNoteSave').hidden=false;$('category').disabled=false;form.noValidate=false;$('cancelButton').hidden=true;window.deltaDraftEndSessionEdit?.();opening=true;try{if(returnHome)openPage(origin?.id||'home');resetForm();}finally{opening=false;}updateNotice();}
 function open(date,session,resume=false){
  session=String(session||'unassigned');const rows=workouts.filter(w=>w.date===date&&sessionKey(w)===session&&!w.meetId);if(!approved||!activeUser||!rows.length)return;
  const saved=getDraft();if(saved&&!resume&&saved.date===date&&saved.session===session){if(confirm(t('이 세션의 수정 임시저장을 이어서 작성할까요? 취소하면 기존 수정본 삭제 여부를 묻습니다.','Resume the saved edit of this session? Cancel to choose whether to discard it.')))resume=true;}
  if(saved&&!resume&&!confirm(t('기존 수정 임시저장을 삭제하고 새 세션 수정을 시작할까요? 원본 훈련 기록은 유지됩니다.','Discard the previous edit draft and start another session edit? Saved workouts are retained.')))return;
  if(resume&&(!saved||saved.date!==date||saved.session!==session))return;
  if(resume&&(rows.length!==saved.originals.length||rows.some(w=>!saved.originals.some(x=>String(x.id)===String(w.id)&&same(x,w))))){alert(t('원본 세션이 변경되어 수정 임시저장을 안전하게 복원할 수 없어요. 기존 원본과 임시저장은 유지됩니다.','Original records changed. The saved edit cannot be safely restored. Both are retained.'));return;}
  if(active&&resume)saveDraft(true);window.deltaDraftBeginSessionEdit?.();editingId=null;editingPartSet=null;continueWeightEntry=false;opening=true;
  try{
   if(resume){active=saved;active.saving=false;}else{
    const originals=clone(rows),locations=[...new Set(rows.map(w=>String(w.location||'')))],periods=[...new Set(rows.map(w=>w.sessionPeriod||'Morning'))],initialNote=readTrainingNote('session',date,session);
    active={owner:activeUser.id,date,session,originals,blocks:blocks(originals),index:0,initialLocation:locations.length===1?locations[0]:'',mixedLocation:locations.length>1,initialNote,initialPeriod:periods[0],shared:{date,sessionNumber:session,sessionPeriod:periods[0],trainingLocation:locations.length===1?locations[0]:'',entryTrainingNote:initialNote},saving:false};
   }
   openPage('entryPage');form.classList.add('session-editing316');focusGroup(active.index||0);saveDraft(true);
  }finally{opening=false;}
 }
 // The close button keeps a changed session as a draft. Never modify the original here.
 window.deltaCloseSessionEditor=()=>{
  if(!active||opening||active.saving)return;
  stash();
  const c=active.shared;
  const current=active.blocks.map(b=>b.originals.map(w=>String(w.id)));
  const original=blocks(active.originals).map(b=>b.originals.map(w=>String(w.id)));
  const changed=c.date!==active.date||c.sessionNumber!==active.session||c.sessionPeriod!==active.initialPeriod||
   c.trainingLocation!==active.initialLocation||c.entryTrainingNote!==active.initialNote||
   !same(current,original)||active.blocks.some(b=>!b.originals.length||b.state&&comparable(b.state)!==b.initial);
  if(changed){
   if(!confirm(t('수정 내용을 임시저장하고 나갈까? 기존 기록은 그대로 유지돼.','Save an edit draft and leave? The original session will stay unchanged.')))return;
   if(!saveDraft(true))return;
  }else clearDraft();
  const y=entryOrigin?.y||0;
  leave(true);
  requestAnimationFrame(()=>window.scrollTo({top:y,behavior:'instant'}));
 };
 window.deltaOpenSessionEditor=open;
 // 신규 입력 진입 전에 수정 초안을 보호한다. 사용자 확인 전에는 resetForm을 호출하지 않는다.
 function discardForNew(){if(active)saveDraft(true);if(!getDraft()&&!active)return true;if(!confirm(t('수정 중인 세션이 있어요. 수정 임시저장을 삭제하고 새 훈련을 입력할까요? 기존 훈련 기록은 유지됩니다.','A session edit is in progress. Discard the edit draft and start a new workout? Saved workouts are retained.')))return false;clearDraft();if(active)leave(false);updateNotice();return true;}
 window.deltaSessionGuardNew=()=>!(active||getDraft())||discardForNew();
 document.addEventListener('click',e=>{if(e.target.closest?.('#addWorkoutDate,.nav-button[data-page="entryPage"],#addCompetitionDate,#draftNotice button:first-of-type')&&!discardForNew()){e.preventDefault();e.stopImmediatePropagation();}},true);
 form.addEventListener('submit',e=>{if(active&&!opening){e.preventDefault();e.stopImmediatePropagation();finish(e);}},true);
 let noteBeforeDate=null;
 form.addEventListener('input',e=>{if(active&&!opening&&e.target.id==='date')noteBeforeDate=$('entryTrainingNote').value;},true);
 form.addEventListener('change',e=>{if(active&&!opening&&['date','sessionNumber'].includes(e.target.id))noteBeforeDate=$('entryTrainingNote').value;},true);
 function restoreSharedNote(e){if(active&&!opening&&['date','sessionNumber'].includes(e.target.id)&&noteBeforeDate!==null){$('entryTrainingNote').value=noteBeforeDate;noteBeforeDate=null;copyCommon();applyCommon();}}
 form.addEventListener('input',restoreSharedNote);form.addEventListener('change',restoreSharedNote);
 for(const ev of ['input','change','click'])form.addEventListener(ev,()=>{if(active&&!opening)queueMicrotask(()=>saveDraft());});
 window.addEventListener('pagehide',()=>saveDraft(true));document.addEventListener('visibilitychange',()=>{if(document.hidden)saveDraft(true);});
 let lastAccount=null;setInterval(()=>{if(key()!==lastAccount){if(active&&String(active.owner)!==String(activeUser?.id))leave(false);lastAccount=key();updateNotice();}if(active)saveDraft();},1000);
 document.addEventListener('DOMContentLoaded',()=>{
  const priorOpen=openPage;openPage=function(p){if(active&&!opening){if(p==='entryPage'){if(!discardForNew())return;}else{saveDraft(true);leave(false);}}return priorOpen(p);};
  const priorManual=$('manualDraft').onclick;$('manualDraft').onclick=e=>active?saveDraft(true):priorManual?.call($('manualDraft'),e);
  const priorCancel=$('cancelButton').onclick;$('cancelButton').onclick=e=>{if(!active)return priorCancel?.call($('cancelButton'),e);if(confirm(t('수정을 취소하고 임시저장을 삭제할까요? 기존 훈련은 유지됩니다.','Cancel editing and discard the draft? Saved records are retained.'))){clearDraft();leave(true);}};
  const priorNote=$('entryNoteSave').onclick;$('entryNoteSave').onclick=e=>active?saveDraft(true):priorNote?.call($('entryNoteSave'),e);
  const priorEdit=editWorkout;editWorkout=function(...a){if((active||getDraft())&&!discardForNew())return;return priorEdit(...a);};
  // 풀루트 이어쓰기는 날짜 화면의 지역 함수에서 deltaSessionGuardNew를 호출한다.
  const priorContinuePart=continuePart;continuePart=function(...a){if((active||getDraft())&&!discardForNew())return;return priorContinuePart(...a);};
  const priorAdd=addSelectedDate;addSelectedDate=function(...a){if((active||getDraft())&&!discardForNew())return;return priorAdd(...a);};
  updateNotice();
 });
 new MutationObserver(()=>{if(active&&!opening){applyCommon();paint();}updateNotice();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 function editButton(date,session){
  const b=button(t('세션 수정','Edit Session'),()=>open(date,session),'secondary-button delta-edit session-edit-button316');
  return b;
 }
 function hasTraining(date,session){return workouts.some(w=>w.date===date&&sessionKey(w)===session&&!w.meetId);}
 const prevDays=window.renderDayCards;
 window.renderDayCards=function(el,source,limit){
  prevDays(el,source,limit);
  for(const day of el.querySelectorAll('.recent-day')){
   const date=day.dataset.date;
   for(const group of day.querySelectorAll('.recent-session')){
    const session=group.dataset.session;if(!date||!session||!hasTraining(date,session))continue;
    const header=group.querySelector('h4');
    if(header)header.append(editButton(date,session));else group.prepend(editButton(date,session));
   }
  }
 };
 const previousCalendar=renderCalendar;
 renderCalendar=function(...args){
  const result=previousCalendar(...args);
  for(const heading of $('dailyWorkouts').querySelectorAll('.day-session')){
   const session=heading.dataset.session;
   if(session&&hasTraining(selectedDate,session))heading.append(editButton(selectedDate,session));
  }
  return result;
 };
 renderRecent();renderCalendar();
})();
