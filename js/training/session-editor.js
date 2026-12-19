// 세션 전체 편집: 기존 ID·순서·슈퍼세트·오류분석·세트 식별자를 보존하며 변경 필드만 한 번 저장한다.
(function(){
 const t=(a,b)=>document.documentElement.lang==='ko'?a:b;
 const sessionKey=w=>String(w.sessionNumber||'unassigned');
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function el(tag,txt,cls){const n=document.createElement(tag);if(txt!=null)n.textContent=txt;if(cls)n.className=cls;return n;}
 function button(txt,fn,cls='secondary-button'){const b=el('button',txt,cls);b.type='button';b.onclick=fn;return b;}
 const entry=$('entryPage'),originalCard=$('formCard'),editor=el('section',null,'card');editor.id='sessionEditor316';editor.hidden=true;entry.prepend(editor);
 let active=null,opening=false;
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
  if(original.category==='Weights'){
   setNum('weight',{min:0});setNum('reps',{min:1,integer:true});setNum('sets',{min:1,integer:true});setNum('restSeconds',{integer:true,optional:true});setNum('maxPercent',{optional:true});
   for(const k of ['weightEA','repsEA'])if(has(k))next[k]=!!edits[k];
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
  }else if(original.category==='Running'){
   setNum('distance',{min:0.001});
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
 function addControl(box,record,views,key,label,opts={}){
  const l=el('label',label),input=el(opts.options?'select':opts.area?'textarea':'input');
  if(opts.options){for(const [value,text] of opts.options)input.add(new Option(text,value));}
  else if(!opts.area){
   input.type=opts.checkbox?'checkbox':opts.numeric?'number':'text';
   if(opts.numeric){input.inputMode=opts.integer?'numeric':'decimal';input.step=opts.integer?'1':'any';input.min=opts.min??0;}
  }
  if(opts.checkbox)input.checked=!!record[key];else input.value=opts.value??record[key]??'';
  if(opts.readonly)input.readOnly=true;
  if(key==='location')input.setAttribute('list','locationOptions');
  l.append(input);box.append(l);if(key==='location')installExerciseSuggestions(input,'location');
  if(!opts.readonly)views.set(key,{input,initial:opts.checkbox?input.checked:input.value,read:()=>opts.checkbox?input.checked:input.value});
  return input;
 }
 function addRpe(box,record,views){
  const wrap=el('div',null,'session-rpe316'),label=el('span','RPE'),row=el('div',null,'session-rpe-options316');
  const colors=['#86EFAC','#4ADE80','#22C55E','#14B8A6','#06B6D4','#0EA5E9','#2563EB','#4F46E5','#6D28D9','#581C87'];
  let value=record.rpe==null?'':String(record.rpe),initial=value;
  for(let i=1;i<=10;i++){const b=button(String(i),()=>{value=value===String(i)?'':String(i);for(const x of row.children)x.setAttribute('aria-pressed',String(x.textContent===value));});b.style.background=colors[i-1];b.style.color=i<6?'#102018':'#fff';b.setAttribute('aria-pressed',String(value===String(i)));row.append(b);}
  wrap.append(label,row);box.append(wrap);views.set('rpe',{initial,read:()=>value});
 }
 function titleFor(w){
  if(w.category==='Speed'){const type=typeOf(w);return (type==='partial'?t('부분훈련','Part'):type==='tempo'?t('템포런','Tempo run'):t('풀루트','Full run'))+(w.speedSub?' · '+w.speedSub:'');}
  return w.exercise||w.category;
 }
 function recordCard(record,container,index){
  const views=new Map(),box=el('article',null,'session-record316'),head=el('div',null,'session-record-heading316'),title=el('strong',titleFor(record));head.append(title,el('small',index));box.append(head);
  const inputs=el('div',null,'session-fields316'),full=el('div',null,'session-fields-wide316');box.append(inputs,full);
  const n=(key,k,e,opts={})=>addControl(inputs,record,views,key,t(k,e),{numeric:true,...opts});
  if(!['Speed','Running'].includes(record.category)&&!record.supersetId)addControl(full,record,views,'exercise',t('운동명','Exercise'));
  if(record.category==='Speed'){
   const result=record.failed?'F':record.attemptCode||((Number(record.time)>0)?'time':'N');
   const options=[['time',t('기록','Timed')],['F','F'],...(typeOf(record)==='full'||result==='FS'?[['FS','FS']]:[]),['N','N'],['S','S']];
   const code=addControl(inputs,record,views,'result',t('결과','Result'),{options,value:result});
   const time=n('time','총기록 (초)','Total time (s)',{value:record.time>0?record.time:'',min:0.001});
   const reaction=n('reactionMs','반응시간 (ms)','Reaction (ms)',{value:record.reaction==null?'':Number((record.reaction*1000).toFixed(3))});
   const show=()=>{time.disabled=reaction.disabled=code.value!=='time';};code.onchange=show;show();
   if(record.speedSupersetId)full.append(el('p',t('슈퍼세트','Superset')+' · SET '+record.speedSupersetRound+' · '+String.fromCharCode(64+record.speedSupersetOrder),'session-meta316'));
   const picker=el('div',null,'session-error-picker');full.append(picker);attachAttemptErrorPicker(picker,record.errors||[]);views.set('regionErrors',{initial:JSON.stringify(validErrors(record.errors)),read:()=>JSON.stringify(validErrors(picker.failureErrors))});
  }else if(record.category==='Weights'){
   n('weight','중량 (kg)','Weight (kg)');n('reps','반복','Reps',{integer:true,min:1});if(record.weightRole!=='main'||Number(record.sets)>1)n('sets','세트','Sets',{integer:true,min:1});
   n('maxPercent','1RM (%)','1RM (%)');
   const ea=el('div',null,'session-ea316');addControl(ea,record,views,'weightEA',t('중량 EA','Weight EA'),{checkbox:true});addControl(ea,record,views,'repsEA',t('반복 EA','Rep EA'),{checkbox:true});full.append(ea);
   if(record.weightRole==='main')addRpe(full,record,views);
   if(record.supersetId)full.append(el('p',t('슈퍼세트 연결 유지','Superset link retained'),'session-meta316'));
  }else if(record.category==='Running'){
   n('distance','거리 (m)','Distance (m)',{min:0.001});
   const code=addControl(inputs,record,views,'result',t('결과','Result'),{options:[['time',t('기록','Timed')],['N','N']],value:record.attemptCode==='N'?'N':'time'});
   const time=n('time','기록 (초)','Time (s)',{min:0.001,value:record.time>0?record.time:''});
   const show=()=>{time.disabled=code.value==='N';};code.onchange=show;show();
  }else if(record.category==='Plyometrics'){
   n('height','높이 (cm)','Height (cm)');n('distance','거리 (m)','Distance (m)');n('plyoWeight','중량 (kg)','Weight (kg)');n('reps','반복','Reps',{integer:true,min:1});n('sets','세트','Sets',{integer:true,min:1});
  }
  addControl(full,record,views,'location',t('훈련 장소','Training location'));
  addControl(full,record,views,'memo',t('메모','Notes'),{area:true});
  container.append(box);const row={record,views,box,removed:false};
  if(record.category==='Weights'&&record.weightRole==='main'){const remove=button('×',()=>{const sets=views.get('sets');if(!row.removed&&sets&&Number(sets.input.value)>1){sets.input.value=String(Number(sets.input.value)-1);return;}row.removed=!row.removed;box.classList.toggle('session-record-removed',row.removed);inputs.hidden=full.hidden=row.removed;remove.textContent=row.removed?t('복원','Undo'):'×';remove.setAttribute('aria-label',row.removed?t('세트 복원','Restore set'):t('세트 삭제','Remove set'));},'secondary-button weight-set-remove');remove.setAttribute('aria-label',t('세트 삭제','Remove set'));head.append(remove);}
  return row;
 }
 function changesFor(row){
  const out={};for(const [key,v] of row.views){const now=v.read();if(now!==v.initial&&!v.input?.disabled)out[key]=now;}
  return out;
 }
 function hasChanges(){return !!active&&(active.period.value!==active.initialPeriod||active.date?.value!==active.initialDate||active.session?.value!==active.initialSession||active.rows.some(r=>r.removed||Object.keys(changesFor(r)).length));}
 function clearEditor(){
  active=null;editor.hidden=true;originalCard.hidden=false;editor.replaceChildren();
 }
 function leave(){
  const origin=entryOrigin;entryOrigin=null;clearEditor();
  if(origin){selectedDate=origin.selectedDate;currentMonth=origin.currentMonth;openPage(origin.id);const page=$(origin.id);if(page)[...page.querySelectorAll('details')].forEach((d,i)=>{if(i<origin.details.length)d.open=origin.details[i];});requestAnimationFrame(()=>window.scrollTo(0,origin.y));}
  else openPage('home');
  window.deltaDraftEndSessionEdit?.();resetForm();
 }
 function cancel(){if(hasChanges()&&!confirm(t('변경 내용을 취소할까요?','Discard session changes?')))return;leave();}
 function save(e){
  e.preventDefault();if(!active||active.saving)return;
  if(!approved||activeUser?.id!==active.owner){active.status.textContent=t('계정을 확인해 주세요.','Check your account.');return;}
  let changes=new Map(),removed=new Set();
  try{
   if(active.date&&!validDate(active.date.value))throw Error(t('날짜를 확인해 주세요.','Check the date.'));
   for(const row of active.rows){
    if(row.removed){removed.add(String(row.record.id));continue;}
    const patch=changesFor(row);
    if(active.date&&active.date.value!==active.initialDate)patch.date=active.date.value;
    if(active.session&&active.session.value!==active.initialSession)patch.sessionNumber=active.session.value==='unassigned'?'':active.session.value;
    if(active.period.value!==active.initialPeriod&&active.period.value)patch.sessionPeriod=active.period.value;
    if(!Object.keys(patch).length)continue;
    try{changes.set(String(row.record.id),editPatch(row.record,patch));}
    catch(err){row.box.scrollIntoView({block:'center',behavior:'smooth'});throw Error(titleFor(row.record)+' · '+err.message);}
   }
   // 슈퍼세트의 한쪽을 삭제한 경우 남은 운동의 연결만 해제한다.
   for(const w of active.originals){if(removed.has(String(w.id))||!w.supersetId)continue;if(active.originals.some(x=>x.supersetId===w.supersetId&&removed.has(String(x.id)))){const next={...(changes.get(String(w.id))||w)};delete next.supersetId;delete next.supersetOrder;delete next.supersetPartner;changes.set(String(w.id),next);}}
   const next=mergeSession(workouts,active.originals,changes,removed);
   if(removed.size&&!confirm(t(removed.size+'개 세트 기록을 삭제할까요?','Delete '+removed.size+' set records?')))return;
   if(changes.size||removed.size){
    active.saving=true;
    if(!persist(next)){active.status.textContent=t('저장하지 못했어요. 다시 시도해 주세요.','Unable to save. Try again.');active.saving=false;return;}
   }
   const moved=active.date&&active.date.value!==active.initialDate?active.date.value:null;
   const destinationDate=active.date?.value||active.initialDate,destinationSession=active.session?.value||active.initialSession;
   // 세션 전체 이동에 세션 메모를 동반한다. 도착지 메모가 있다면 합쳐서 보존한다. 일일 메모는 해당 날짜에 남는다.
   if((destinationDate!==active.initialDate||destinationSession!==active.initialSession)&&!moveSessionNote(active.initialDate,active.initialSession,destinationDate,destinationSession))
    alert(t('훈련은 수정됐지만 세션 메모는 이전 날짜에 유지됐어요.','Workout updated; session note remains on its original date.'));
   leave();if(moved){selectedDate=moved;currentMonth=new Date(moved+'T12:00:00');}renderAll();
   document.querySelector('.save-toast')?.remove();const toast=el('div',t('세션 수정이 완료되었습니다.','Session updated.'),'save-toast');toast.setAttribute('role','status');document.body.append(toast);setTimeout(()=>toast.remove(),2400);
  }catch(err){if(active){active.saving=false;active.status.textContent=err.message;}}
 }
 function open(date,session){
  const rows=workouts.filter(w=>w.date===date&&sessionKey(w)===session&&!w.meetId);
  if(!rows.length||!approved||!activeUser)return;
  const originals=rows.map(w=>JSON.parse(JSON.stringify(w)));
  window.deltaDraftBeginSessionEdit?.();editingId=null;editingPartSet=null;continueWeightEntry=false;
  opening=true;try{openPage('entryPage');}finally{opening=false;}
  editor.replaceChildren();editor.hidden=false;originalCard.hidden=true;
  const header=el('header',null,'session-header316'),back=button('',cancel);window.deltaBackButton(back,t('뒤로','Back'));header.append(back,el('h2',t('세션 수정','Edit session')));editor.append(header);
  const sessionLabel=session==='unassigned'?t('미지정 세션','Unassigned session'):t('세션 ','Session ')+session;
  editor.append(el('p',date+' · '+sessionLabel+' · '+rows.length+t('개 기록',' records'),'session-meta316'));
  const form=el('form');form.id='sessionForm316';form.noValidate=true;editor.append(form);
  const periods=[...new Set(rows.map(w=>w.sessionPeriod||''))],initialPeriod=periods.length===1?periods[0]:'';
  const common=el('div',null,'session-common316'),periodLabel=el('label',t('훈련 시간대','Time of day')),period=el('select');
  const options=[['',t('기존 값 유지','Keep existing')],['Morning',t('오전','Morning')],['Afternoon',t('오후','Afternoon')],['Evening',t('저녁','Evening')]];
  if(initialPeriod&&!options.some(x=>x[0]===initialPeriod))options.push([initialPeriod,initialPeriod]);
  for(const [value,label] of options)period.add(new Option(label,value));period.value=initialPeriod;periodLabel.append(period);
  const dateLabel=el('label',t('훈련 날짜','Workout date')),dateInput=el('input');dateInput.type='date';dateInput.value=date;dateInput.required=true;dateLabel.append(dateInput);
  const sessionLabelInput=el('label',t('세션','Session')),sessionInput=el('select');for(const value of [...new Set(['1','2','3','4',session])])sessionInput.add(new Option(value==='unassigned'?t('미지정','Unassigned'):value,value));sessionInput.value=session;sessionLabelInput.append(sessionInput);
  common.append(dateLabel,sessionLabelInput,periodLabel);form.append(common);
  const group=el('div',null,'session-records316');form.append(group);
  const categoryNames={Speed:t('스피드','Speed'),Weights:t('웨이트','Weights'),Running:t('러닝','Running'),Plyometrics:t('플라이오메트릭','Plyometrics'),Bouldering:t('볼더링','Bouldering'),Other:t('기타','Other')};
  const grouped=new Map();for(const w of originals){if(!grouped.has(w.category))grouped.set(w.category,[]);grouped.get(w.category).push(w);}
  const editors=[];
  for(const [cat,records] of grouped){
   const section=el('section',null,'session-category316');section.append(el('h3',categoryNames[cat]||cat));group.append(section);
   // 스피드 번호와 웨이트 순서는 기존 저장값을 사용한다. 원본 배열의 순서는 바꾸지 않는다.
   const sortedRows=cat==='Speed'?speedBlocks(records).flatMap(block=>block.rows):cat==='Weights'?[...records].sort((a,b)=>Number(a.exerciseOrder||0)-Number(b.exerciseOrder||0)||Number(a.eaSaved||0)-Number(b.eaSaved||0)):records;
   const counts=new Map();
   for(const w of sortedRows){
    const key=w.category+'|'+w.exercise,number=(counts.get(key)||0)+1;counts.set(key,number);
    const setLabel=t('세트 ','Set '),repLabel=t('반복 ','Rep '),attemptLabel=t('시도 ','Attempt '),runLabel=t('질주 ','Run ');
    const role=cat==='Weights'?(w.weightRole==='main'?t('메인','Main'):w.weightRole==='accessory'?t('보조','Accessory'):''):'';
    const index=cat==='Speed'?(w.partSet!=null?setLabel+w.partSet+' · '+repLabel+(w.partRep||1):attemptLabel+(w.fullAttempt||number)):cat==='Running'?runLabel+number:cat==='Weights'||cat==='Plyometrics'?(role?role+' · ':'')+setLabel+number:'#'+number;
    editors.push(recordCard(w,section,index));
   }
  }
  const status=el('p',null,'session-status316');status.setAttribute('role','status');form.append(status);
  const actions=el('div',null,'session-actions316'),submit=el('button',t('변경 사항 저장','Save changes'),'primary');submit.type='submit';actions.append(button(t('취소','Cancel'),cancel),submit);form.append(actions);
  form.onsubmit=save;form.addEventListener('keydown',e=>{if(e.key!=='Enter'||e.isComposing)return;if(e.metaKey&&!e.ctrlKey&&!e.altKey){e.preventDefault();form.requestSubmit();}else if(e.target.tagName==='INPUT')e.preventDefault();});
  active={owner:activeUser.id,originals,period,initialPeriod,date:dateInput,initialDate:date,session:sessionInput,initialSession:session,rows:editors,status,saving:false};window.scrollTo(0,0);
 }
 window.deltaOpenSessionEditor=open;
 // 다른 탭으로 이동할 경우에만 실제 세션 편집을 종료한다. 기존 신규 임시저장은 건드리지 않는다.
 const previousOpen=openPage;
 openPage=function(page){
  if(active&&!opening){
   if(hasChanges()&&!confirm(t('변경 내용을 취소하고 이동할까요?','Discard session changes and leave?')))return;
   clearEditor();entryOrigin=null;
   if(page==='entryPage'){window.deltaDraftEndSessionEdit?.();resetForm();}
   const result=previousOpen(page);
   if(page!=='entryPage'){window.deltaDraftEndSessionEdit?.();resetForm();}
   return result;
  }
  return previousOpen(page);
 };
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
