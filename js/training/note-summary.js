// 날짜·세션 메모는 계정의 기존 profile JSON 내부에 독립 저장한다.
// 개별 운동 기록 수정/삭제뿐 아니라 기존 백업과 계정 동기화에서도 원본 메모를 보존한다.
function trainingNoteText(v){return typeof v==='string'?v:'';}
function sessionNoteKey(date,session){return JSON.stringify([String(date),String(session||'unassigned')]);}
function noteMap(p){const n=p?.trainingNotes||{};return {days:{...(n.days||{})},sessions:{...(n.sessions||{})}};}
// 이전 일일 메모는 삭제하지 않고 해당 날짜 첫 세션에만 연결해 표시한다.
function legacyNoteSession(date){return [...new Set(workouts.filter(w=>w.date===date&&!w.meetId).map(w=>String(w.sessionNumber||'unassigned')))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}))[0]||'unassigned';}
function readTrainingNote(kind,date,session,p=profile){
 const n=noteMap(p);if(kind==='day')return trainingNoteText(n.days[date]);
 const current=trainingNoteText(n.sessions[sessionNoteKey(date,session)]),legacy=String(session)===legacyNoteSession(date)?trainingNoteText(n.days[date]):'';
 if(legacy&&current&&('\n'+current.replace(/\r\n?/g,'\n').trim()+'\n').includes('\n'+legacy.replace(/\r\n?/g,'\n').trim()+'\n'))return current;
 return [legacy,current].filter((v,i,a)=>v&&a.indexOf(v)===i).join('\n\n');
}
function withTrainingNotes(p,date,session,values,consumeLegacy=true){
 const n=noteMap(p);
 for(const kind of ['day','session'])if(Object.prototype.hasOwnProperty.call(values,kind)){
  const map=kind==='day'?n.days:n.sessions,key=kind==='day'?date:sessionNoteKey(date,session),text=trainingNoteText(values[kind]).trim();
  if(text)map[key]=text;else delete map[key];if(consumeLegacy&&kind==='session'&&String(session)===legacyNoteSession(date))delete n.days[date];
 }
 return {...p,trainingNotes:n};
}
function moveSessionNoteProfile(p,date,session,toDate,toSession){
 const from=sessionNoteKey(date,session),to=sessionNoteKey(toDate,toSession);
 if(from===to)return p;const notes=noteMap(p),source=trainingNoteText(notes.sessions[from]);if(!source)return p;
 const dest=trainingNoteText(notes.sessions[to]);notes.sessions[to]=dest&&dest!==source?dest+'\n\n'+source:source;
 delete notes.sessions[from];return {...p,trainingNotes:notes};
}
function saveTrainingNoteProfile(next){
 try{accountStore.setItem('trainingProfile',JSON.stringify(next));profile=next;return true;}catch{return false;}
}
function moveSessionNote(date,session,toDate,toSession){
 const next=moveSessionNoteProfile(profile,date,session,toDate,toSession);
 if(next===profile)return true;return saveTrainingNoteProfile(next);
}
function noteT(ko,en){return document.documentElement.lang==='ko'?ko:en;}
function noteEl(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node;}
// 파트는 SET마다 입력칸 하나만 이동한다. 수정 전에는 기존 REP별 원문과 연결을 유지한다.
function bindPartSetNote(getRows,selector){
 const label=noteEl('label',undefined,'part-set-note'),caption=noteEl('span'),input=noteEl('textarea');
 label.setAttribute('translate','no');input.rows=2;input.dataset.partNote='';label.append(caption,input);
 const field=row=>row.querySelector(selector);
 function store(rows){
  // 첫 REP에 한 번만 저장하면 뒤쪽 REP 수를 바꿔도 메모가 유지된다.
  rows.forEach((row,i)=>{field(row).value=i===0?input.value:'';});
 }
 input.addEventListener('input',()=>store(getRows()));
 function refresh(){
  const rows=getRows(),last=rows.at(-1);
  if(!last)return;
  if(label.parentNode!==last)last.append(label);
  caption.textContent=noteT('시도 메모 (선택)','Attempt note (optional)');
  const notes=rows.map((row,i)=>({rep:i+1,text:field(row).value})).filter(n=>n.text);
  const value=notes.length>1?notes.map(n=>'REP '+n.rep+'. '+n.text).join('\n'):notes[0]?.text||'';
  if(input.value!==value)input.value=value;
 }
 function beforeRemove(removed){
  if(removed.some(row=>field(row).value))store(getRows().filter(row=>!removed.includes(row)));
 }
 return {refresh,beforeRemove};
}
function noteButton(text,fn,cls='secondary-button'){const b=noteEl('button',text,cls);b.type='button';b.onclick=fn;return b;}
function noteHeading(kind){return kind==='day'?noteT('일일 메모','Daily note'):noteT('훈련 메모','Training note');}
function openTrainingNote(date,session,kinds=['session']){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(date))||!approved||!activeUser)return;
 const owner=activeUser.id;
 const d=noteEl('dialog',undefined,'training-note-dialog');d.setAttribute('translate','no');
 const head=noteEl('h2',kinds.length===1?noteHeading(kinds[0]):noteT('일일·훈련 메모','Daily and session notes'));
 const fields=new Map(),meta=noteEl('p',date+(kinds.includes('session')?' · '+(session==='unassigned'?noteT('미지정 세션','Unassigned session'):noteT('세션 ','Session ')+session):''));
 d.append(head,meta);
 for(const kind of kinds){const label=noteEl('label',noteHeading(kind)+' · '+noteT('선택','Optional')),input=noteEl('textarea');input.rows=4;input.value=readTrainingNote(kind,date,session);label.append(input);d.append(label);fields.set(kind,input);}
 const status=noteEl('p');status.setAttribute('role','status');
 const save=noteButton(noteT('저장','Save'),()=>{
  if(!approved||activeUser?.id!==owner){status.textContent=noteT('계정을 다시 확인해 줘.','Check your account.');return;}
  const values=Object.fromEntries([...fields].map(([kind,el])=>[kind,el.value]));
  if(!saveTrainingNoteProfile(withTrainingNotes(profile,date,session,values))){status.textContent=noteT('저장하지 못했어. 내용을 유지했으니 다시 시도해 줘.','Could not save. Your text is retained; try again.');return;}
  d.close();renderRecent();renderCalendar();refreshTrainingNoteEntry();
 },'primary');
 d.append(status,save,noteButton(noteT('취소','Cancel'),()=>d.close(),'cancel-button'));d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);d.showModal();
}
// 시도·세트의 원본 메모를 번호와 함께 표시한다. 같은 메모라도 다른 시도는 각각 표시한다.
function sessionNoteTexts(rows){
 const order=typeof speedOrderIndex==='function'?speedOrderIndex():new Map();
 const original=[...(Array.isArray(rows)?rows:[])].reverse(), ranked=new Map(original.map((w,i)=>[String(w.id),i]));
 const speed=original.filter(w=>w.category==='Speed').sort((a,b)=>(order.get(String(a.id))??ranked.get(String(a.id)))-(order.get(String(b.id))??ranked.get(String(b.id))));
 const ordered=[...speed,...original.filter(w=>w.category!=='Speed')],counters=new Map(),partSets=new Map(),notes=[];
 for(const w of ordered){
  let label='',metrics='';if(w.category==='Speed'){
   const type=typeOf(w);
   if(type==='partial'){const key=partSetKey(w),group=partTrainingKey(w);if(!partSets.has(key)){const set=(counters.get(group)||0)+1;counters.set(group,set);partSets.set(key,Number(w.partSet)||set);}label=noteT('파트 ','Part ')+partSets.get(key)+' Set · '+(w.partRep||1)+noteT('회차',' Rep')+(w.speedSub?' · '+w.speedSub:'');}
   else if(type==='full'){
    label=noteT('풀 ','Full ')+fullNumber(w);
    const result=w.failed?'F':['FS','N','S'].includes(w.attemptCode)?w.attemptCode:((Number(w.time)>0)?Number(w.time).toFixed(3):'N');
    const rt=typeof w.reaction==='number'&&Number.isFinite(w.reaction)&&w.reaction>=0?' ('+w.reaction.toFixed(3)+')':'';
    const net=Number(w.netTime)>0&&!excludedTime(w)?'NET '+Number(w.netTime).toFixed(3):'';
    const rate=window.race44?.rate(w,true)||'';
    metrics=[String(result)+(Number(w.time)>0?rt:''),net,rate==='—'?'':rate].filter(Boolean).join(' · ');
   }
   else {const k='speed:'+type,n=(counters.get(k)||0)+1;counters.set(k,n);label=noteT('템포 ','Tempo ')+n;}
  }else{const k=w.category+'|'+w.exercise,n=(counters.get(k)||0)+1;counters.set(k,n);label=(w.exercise||w.category)+' · '+(w.category==='Bouldering'?(['endurance','lead'].includes(w.boulderType)?'SET '+(w.boulderSet||1)+' · REP '+(w.boulderRep||1):'ATTEMPT '+n):(w.category==='Sprint'?'REP ':noteT('세트 ','Set '))+n);}
  const text=trainingNoteText(w.memo).trim();if(text)notes.push({label,text,...(metrics?{metrics}:{})});
 }
 return notes;
}
function appendNoteCard(container,kind,date,session,canAdd=false){
 const value=readTrainingNote(kind,date,session);if(!value&&!canAdd)return null;
 const box=noteEl('section',undefined,'session-note-summary');box.setAttribute('translate','no');
 const head=noteEl('div',undefined,'training-note-head');head.append(noteEl('h4',noteHeading(kind)),noteButton(value?noteT('수정','Edit'):noteT('+ 추가','+ Add'),()=>openTrainingNote(date,session,[kind]),'secondary-button note-edit-button'));
 box.append(head);if(value)box.append(noteEl('p',value));container.append(box);return box;
}
function appendSessionNotes(container,rows,date,session,canAdd=false){
 appendNoteCard(container,'session',date,session,canAdd);
 const notes=sessionNoteTexts(rows);if(!notes.length)return;
 const box=noteEl('section',undefined,'session-note-summary');box.setAttribute('translate','no');box.append(noteEl('h4',noteT('기록 메모','Record notes')));
 for(const {label,text,metrics} of notes){const item=noteEl('div',undefined,'record-note-item');item.append(noteEl('strong',label));if(metrics)item.append(noteEl('div',metrics,'record-note-metrics318'));item.append(noteEl('p',text));box.append(item);}container.append(box);
}
// 훈련 입력 화면 안에서 세션별 메모를 직접 작성한다. 저장 완료 시 해당 세션에만 반영된다.
let entryNoteContext='';
function formatTrainingDate(date){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date||''))return 'YYYY/MM/DD';
 const d=new Date(date+'T12:00:00'),weekday=new Intl.DateTimeFormat(document.documentElement.lang==='ko'?'ko-KR':'en-US',{weekday:'short'}).format(d);
 return date.replaceAll('-','/')+' ('+weekday+')';
}
function refreshTrainingNoteEntry(force=false){
 const root=$('entrySessionNoteControls');if(!root)return;
 const fullSpeed=$('category').value==='Speed'&&$('speedType').value!=='partial';
 // 풀루트/템포 시도 1의 메모는 시간·실수 입력과 같은 카드에 둔다. 다른 종목에서는 원래 공통 위치로 복원한다.
 const wrap=$('recordMemoWrap315'),home=$('recordMemoHome315'),target=fullSpeed?$('timeFields'):home;
 if(wrap&&target&&wrap.parentElement!==target)target.append(wrap);
 if(wrap){wrap.hidden=!fullSpeed;$('memo').disabled=!fullSpeed;if(!fullSpeed)$('memo').value='';}
 for(const label of document.querySelectorAll('#queuedSpeed .attempt-memo-label315,#workoutForm .part-set-note > span')){
  const text=noteT('시도 메모 (선택)','Attempt note (optional)');if(label.textContent!==text)label.textContent=text;
 }

 const label=$('recordMemoLabel');if(label){label.setAttribute('translate','no');label.textContent=fullSpeed?noteT('시도 메모 (선택)','Attempt note (optional)'):noteT('운동 메모 (선택)','Exercise note (optional)');$('memo').placeholder=noteT('메모 (선택)','Notes (optional)');}
 const date=$('date').value,session=$('sessionNumber').value||'unassigned',key=sessionNoteKey(date,session);
 let input=$('entryTrainingNote');if(!input){
  const l=noteEl('label'),heading=noteEl('span');heading.id='entryTrainingNoteLabel';input=noteEl('textarea');input.id='entryTrainingNote';input.rows=3;l.append(heading,input);
  const save=noteButton('',()=>{const d=$('date').value,s=$('sessionNumber').value||'unassigned';if(!d||!approved)return;if(saveTrainingNoteProfile(withTrainingNotes(profile,d,s,{session:input.value}))){$('entryNoteStatus').textContent=noteT('저장되었습니다.','Saved.');renderRecent();renderCalendar();}else $('entryNoteStatus').textContent=noteT('저장하지 못했어. 다시 시도해 줘.','Unable to save. Try again.');});save.id='entryNoteSave';
  const status=noteEl('small');status.id='entryNoteStatus';status.setAttribute('role','status');root.append(l,save,status);input.addEventListener('input',()=>status.textContent='');
 }
 $('entryTrainingNoteLabel').textContent=noteT('훈련 메모 (선택)','Training note (optional)');input.placeholder=noteT('이 세션에서 느낀 점','Notes for this session');$('entryNoteSave').textContent=noteT('메모 저장','Save note');
 if(force||key!==entryNoteContext){entryNoteContext=key;input.value=readTrainingNote('session',date,session);$('entryNoteStatus').textContent='';}
 const display=$('trainingDateDisplay');if(display)display.textContent=formatTrainingDate(date);
}
document.addEventListener('DOMContentLoaded',()=>{
 const date=$('date'),wrap=noteEl('span',undefined,'training-date-wrap'),shown=noteEl('span',undefined,'training-date-display');shown.id='trainingDateDisplay';shown.setAttribute('aria-hidden','true');shown.setAttribute('translate','no');date.before(wrap);wrap.append(shown,date);
 const choose=noteEl('button',undefined,'training-date-tap');choose.type='button';choose.setAttribute('aria-label',noteT('훈련 날짜 선택','Select workout date'));choose.onclick=e=>{e.preventDefault();e.stopPropagation();window.deltaOpenDatePicker?.(date.value,value=>{date.value=value;date.dispatchEvent(new Event('input',{bubbles:true}));date.dispatchEvent(new Event('change',{bubbles:true}));});};wrap.append(choose);
 new MutationObserver(()=>choose.setAttribute('aria-label',noteT('훈련 날짜 선택','Select workout date'))).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});

 refreshTrainingNoteEntry(true);
 for(const id of ['date','sessionNumber','category','speedType'])$(id).addEventListener('change',()=>refreshTrainingNoteEntry());
 date.addEventListener('input',()=>refreshTrainingNoteEntry());
 new MutationObserver(()=>refreshTrainingNoteEntry()).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 const originalReset=resetForm;resetForm=function(...a){const result=originalReset(...a);refreshTrainingNoteEntry(true);return result;};
 const originalOpen=openPage;openPage=function(...a){const result=originalOpen(...a);if(a[0]==='entryPage')refreshTrainingNoteEntry();return result;};
 const originalEdit=editWorkout;editWorkout=function(...a){const result=originalEdit(...a);refreshTrainingNoteEntry(true);return result;};
 const form=$('workoutForm'),submit=form.onsubmit;
 form.onsubmit=function(e){
  const date=$('date').value,session=$('sessionNumber').value||'unassigned',text=$('entryTrainingNote').value,prior=readTrainingNote('session',date,session);
  const legacy=trainingNoteText(noteMap(profile).days[date]),consumeLegacy=!legacy||prior.includes(legacy);
  submitSaved=false;const result=submit.call(this,e);
  if(submitSaved&&text!==prior){if(!saveTrainingNoteProfile(withTrainingNotes(profile,date,session,{session:text},consumeLegacy))){$('entryTrainingNote').value=text;alert(noteT('훈련은 저장됐지만 메모 저장에 실패했어. 메모 저장을 다시 눌러 줘.','Workout saved, but note failed. Save the note again.'));}else{refreshTrainingNoteEntry(true);renderRecent();renderCalendar();}}
  return result;
 };
});
