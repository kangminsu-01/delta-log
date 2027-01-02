// 스피드 슈퍼세트: 한 묶음의 종목(2~5개)은 독립 설정, 세트는 수행 순서대로 저장.
// 각 시도는 기존 Speed 레코드 형식을 유지하므로 PB/SB·통계에 중복 없이 반영된다.
(function(){
const form=$('workoutForm'), t=(ko,en)=>document.documentElement.lang==='ko'?ko:en;
const toggle=document.createElement('button');toggle.type='button';toggle.id='speedSupersetToggle';toggle.className='secondary-button speed-add-button';
const panel=document.createElement('section');panel.id='speedSupersetPanel';panel.hidden=true;panel.setAttribute('translate','no');
$('speedTypeFields').before(panel);
const extra= document.createElement('div');extra.id='speedExtraExercises';extra.setAttribute('translate','no');
const actions=document.createElement('div');actions.id='speedExerciseActions';actions.setAttribute('translate','no');
const addExercise=document.createElement('button');addExercise.type='button';addExercise.id='addNextSpeed';addExercise.className='secondary-button delta-add';actions.append(addExercise,toggle);
const anchor=$('entrySessionNoteControls')||form.querySelector('.dl-action-bar')||$('speedTypeFields');anchor.before(extra,actions);
let enabled=false, resetInProgress=false, previousNoValidate=form.noValidate, mobilePanelOpen=true, mobileRound=0;
const groupId=()=>newWeightId(), letter=i=>String.fromCharCode(65+i);
const blankAttempt=()=>({time:'',reaction:'',memo:'',status:'unknown',errors:[]});
const blankConfig=(type='full')=>({type,mode:'',sub:type==='partial'?speedGroups.partial[0]:type==='tempo'?speedGroups.tempo[0]:'',kg:'',kind:'weight',band:'medium'});
const blankRound=configs=>configs.map(()=>({rest:'',attempts:[blankAttempt()]}));
const defaultState=()=>{const configs=[blankConfig($('speedType').value==='partial'?'partial':$('speedType').value==='tempo'?'tempo':'full'),blankConfig($('speedType').value==='partial'?'full':'partial')];configs[0].mode=$('speedLoadMode').value;const partRow=configs[0].type==='partial'?$('partRows').firstElementChild:null;configs[0].kg=partRow?.querySelector('[data-k=loadkg]')?.value??$('fullLoadKg').value;configs[0].kind=$('speedResistanceType').value;configs[0].band=partRow?.querySelector('[data-k=bandlevel]')?.value??$('speedBandLevel').value;if(configs[0].type!=='full')configs[0].sub=partRow?.querySelector('[data-k=sub]')?.value||$('speedSub').value||configs[0].sub;return {schema:1,configs,rounds:[blankRound(configs)]};};
function element(tag,cls,txt){const e=document.createElement(tag);if(cls)e.className=cls;if(txt!==undefined)e.textContent=txt;return e;}
function button(label,fn,cls='secondary-button'){const b=element('button',cls,label);b.type='button';b.onclick=fn;if(b.classList.contains('ss-remove')){b.setAttribute('aria-label',label);b.setAttribute('translate','no');b.classList.add('entry-minus');b.textContent='−';}return b;}
function field(label,k,options,value,attrs={}){
 const l=element('label','',label),input=element(options?'select':'input');input.dataset.ssField=k;
 if(options)for(const [v,n] of options)input.add(new Option(n,v));
 else for(const [key,val] of Object.entries(attrs))input.setAttribute(key,val);
 input.value=value??'';l.append(input);return l;
}
function resistanceConfig(card,c,change){
 if(c.mode==='weighted'){
  const kind=field(t('저항 종류','Resistance type'),'kind',[['weight',t('중량','Weight')],['band',t('밴드','Band')]],c.kind||'weight');
  const select=kind.querySelector('select');attachThreeChoices(select,resistanceChoices,['저항 종류','Resistance type']);
  select.onchange=change;card.append(kind);
 }
 if(c.mode==='weighted'&&c.kind==='band')card.append(field(t('밴드 저항 강도','Band intensity'),'band',bandLevels.map(b=>[b[0],t(b[1],b[2])]),c.band||'medium'));
 else if(c.mode)card.append(field(c.mode==='accelerate'?t('보조 중량 (kg)','Assisted weight (kg)'):t('추가 중량 (kg)','Added weight (kg)'),'kg',null,c.kg,{type:'number',min:'0',step:'any',inputmode:'decimal'}));
}
function modeName(v){return v==='accelerate'?t('엑셀','Accelerate'):v==='weighted'?t('저항','Resistance'):t('일반','Normal');}
function typeName(v){return v==='partial'?t('파트','Part'):v==='tempo'?t('템포','Tempo'):t('풀루트','Full Route');}
function name(c){return typeName(c.type)+(c.sub?' · '+c.sub:'')+' / '+(speedLoadText(loadFields(c.mode,c.kind,c.kg,c.band))||modeName(c.mode));}
function setEnabled(value){
 if(value&&!enabled){previousNoValidate=form.noValidate;mobilePanelOpen=true;mobileRound=0;}enabled=value;panel.hidden=!enabled;form.classList.toggle('speed-superset-active',enabled);form.noValidate=enabled?true:previousNoValidate;$('category').disabled=enabled;
 // 기존 표준 입력란은 그대로 유지한다. 숨긴 필수 운동명은 검증 대상에서 제외한다.
 $('exercise').required=!enabled&&$('category').value!=='Speed';
 toggle.textContent=enabled?t('슈퍼세트 취소','Cancel superset'):t('+ 슈퍼세트 추가','+ Add superset');
 toggle.setAttribute('aria-pressed',String(enabled));refreshToggle();
}
function refreshToggle(){const hide=$('category').value!=='Speed'||!!editingId||!!$('meetChoice')?.value;toggle.hidden=hide;actions.hidden=hide;extra.hidden=hide;addExercise.textContent=t('+ 운동 추가','+ Add exercise');if(enabled&&hide&&!resetInProgress){setEnabled(false);panel.replaceChildren();}}
function data(){if(!enabled)return null;
 const configs=[...panel.querySelectorAll('.ss-config')].map(c=>Object.fromEntries([...c.querySelectorAll('[data-ss-field]')].map(e=>[e.dataset.ssField,e.value])));
 const rounds=[...panel.querySelectorAll('.ss-round')].map(r=>[...r.querySelectorAll('.ss-member')].map(m=>({
  rest:m.querySelector('[data-ss-field=rest]')?.value||'',
  attempts:[...m.querySelectorAll('.ss-attempt')].map(readAttempt)
 })));
 return {schema:1,configs,rounds};
}
function normalize(d){
 if(!d||d.schema!==1||!Array.isArray(d.configs)||d.configs.length<2||d.configs.length>5||!Array.isArray(d.rounds)||!d.rounds.length)throw Error(t('슈퍼세트 구성 오류','Invalid superset structure'));
 return d;
}
function rerender(fn){const d=data();fn(d);render(d);}
function readAttempt(row){
 const get=k=>row.querySelector('[data-field='+k+']')?.value||'';
 return {originalId:row.dataset.sessionOriginalId||null,time:get('time'),reaction:get('reaction'),memo:get('memo'),status:get('status')||'unknown',errors:(row.failureErrors||[]).map(x=>({...x}))};
}
// Keep each input node in place. A count edit only changes the tail of this list.
function bindAttempts(parent,c,initial,host,count=null){
 const part=c.type==='partial',rows=[];
 const partNote=part?bindPartSetNote(()=>rows,'[data-field=memo]'):null;
 const add=button(part?'+ REP':t('+ 시도 추가','+ Add attempt'),()=>{
  append(blankAttempt());sync();
 },'speed-add-button rep-add');
 host.append(add);
 function sync(){
  rows.forEach((row,i)=>{
   const head=row.firstElementChild;
   head.firstElementChild.textContent=(part?'REP ':'ATTEMPT ')+(i+1);
   const remove=head.querySelector('.ss-remove');
   if(rows.length===1)remove?.remove();
   else if(!remove)head.append(button(t('삭제','Remove'),()=>{
    const index=rows.indexOf(row);
    if(index<0||rows.length===1)return;
    partNote?.beforeRemove([row]);
    rows.splice(index,1);row.remove();sync();
   },'secondary-button ss-remove'));
  });
  partNote?.refresh();
  if(!count)return;
  {
   const limit=Math.max(100,rows.length);
   if(count.length>limit)count.length=limit;
   while(count.length<limit){const n=count.length+1;count.add(new Option(n,n));}
  }
  count.value=String(rows.length);
 }
 function append(a){
  const row=attemptCard(c,a);
  parent.insertBefore(row,parent===host?add:null);
  rows.push(row);
 }
 if(count)count.onchange=()=>{
  const n=Number(count.value);
  if(!Number.isInteger(n)||n<1||n>Math.max(100,rows.length))return sync();
  const entered=rows.slice(n).some(row=>row.dataset.sessionOriginalId||row.failureErrors?.length||
   ['time','reaction','memo'].some(k=>row.querySelector('[data-field='+k+']')?.value.trim()));
  if(entered&&!confirm(t('초과한 시도 기록을 삭제할까?','Remove trailing entries?')))return sync();
  if(rows.length>n)partNote?.beforeRemove(rows.slice(n));
  while(rows.length>n)rows.pop().remove();
  while(rows.length<n)append(blankAttempt());
  sync();
 };
 for(const a of initial)append(a);
 if(!rows.length)append(blankAttempt());
 sync();
}
function attemptCard(c,a){
 const row=element('div','ss-attempt');if(a.originalId)row.dataset.sessionOriginalId=String(a.originalId);
 const top=element('div','ss-head');top.append(element('strong'));row.append(top);
 const timing=element('div','ss-timing');
 if(c.type==='partial'){timing.innerHTML='<div class="row"><label>'+t('시간 (초)','Time (s)')+'<input data-field="time" type="text" inputmode="decimal" placeholder="F / N / S"></label></div>';}
 else timing.innerHTML=fullAttemptTimingMarkup();
 row.append(timing);
 if(c.type!=='partial'){const labels=timing.querySelectorAll('label');labels[0].firstElementChild.textContent=t('총기록 (초)','Time (s)');labels[1].firstChild.textContent=t('반응 (0.01초)','Reaction (0.01 s)');labels[2].firstChild.textContent=t('순기록 (초)','Net time (s)');}
 const get=k=>row.querySelector('[data-field='+k+']');
 const timeInput=get('time');
 timeInput.value=a.time||(c.type==='partial'&&!a.originalId?'N':'');
 if(c.type==='partial')timeInput.addEventListener('focus',()=>{if(speedCode(timeInput.value))timeInput.select();});
 if(get('reaction'))get('reaction').value=a.reaction||'';
 const controls=element('div','speed-code-buttons ss-codes');
 for(const v of c.type==='full'?['F','FS','N','S']:['F','N','S']){const b=button(v,()=>{get('time').value=v;get('time').dispatchEvent(new Event('input',{bubbles:true}));},'');b.dataset.ssCode=v;b.setAttribute('aria-pressed','false');controls.append(b);}
 row.append(controls);
 function update(){const input=get('time'),r=get('reaction'),code=speedCode(input.value);if(code)input.value=code;
  for(const b of controls.children){const on=b.dataset.ssCode===code;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}
  if(r){r.disabled=!!code;if(code)r.value='';const seconds=Number(input.value),reaction=r.value.trim()?rtSeconds(Number(r.value)):null;get('net').value=!code&&seconds>0&&reaction!=null&&reaction>=0&&seconds>reaction?(seconds-reaction).toFixed(3):'';}
 }
 get('time').addEventListener('input',update);get('reaction')?.addEventListener('input',update);update();
 {
 const failure=element('div','ss-failure');
 failure.innerHTML='<input type="hidden" data-field="location"><select hidden data-field="status"><option value="unknown">Not analyzed</option><option value="clean">No errors</option><option value="recorded">Failure location</option></select><div data-field="errorDetails" class="error-log-expanded"><div class="error-log-heading">'+t('실수 분석','Error log')+' (<span data-field="errorCount">0</span>)</div><div class="error-wall" data-field="wall"></div><ul data-field="errors"></ul></div>';
 row.append(failure);get('status').value=a.status||'unknown';setupQueuedFailure(row);
 row.failureErrors=(a.errors||[]).map(x=>({...x}));row.renderFailure();
 }
 if(c.type==='partial'){
  const saved=element('input');saved.type='hidden';saved.dataset.field='memo';saved.value=a.memo||'';row.append(saved);return row;
 }
 const memo=element('label','',t('시도 메모','Attempt notes')),textarea=element('textarea');textarea.dataset.field='memo';textarea.rows=2;textarea.value=a.memo||'';memo.append(textarea);row.append(memo);return row;
}
function render(d){
 normalize(d);const content=document.createDocumentFragment();
 const title=element('h3','ss-desktop-title',t('슈퍼세트 구성','Superset setup'));content.append(title);
 const compactHeader=button(t('슈퍼세트','Superset')+' · '+d.configs.length+t('개 운동',' exercises')+' · '+d.rounds.length+' SET',()=>{mobilePanelOpen=!mobilePanelOpen;applyCompact();},'secondary-button ss-mobile-toggle');
 content.append(compactHeader);
 const body=element('div','ss-panel-body');content.append(body);
 const configurations=element('div','ss-configurations');body.append(configurations);
 function applyCompact(){
  panel.classList.toggle('ss-panel-collapsed',!mobilePanelOpen);
  compactHeader.setAttribute('aria-expanded',String(mobilePanelOpen));
  for(const [i,card] of [...body.querySelectorAll('.ss-round')].entries()){const open=mobileRound===i;card.classList.toggle('ss-collapsed',!open);card.querySelector('.ss-round-toggle')?.setAttribute('aria-expanded',String(open));}
 }
 d.configs.forEach((c,ci)=>{
  const card=element('div','weight-extra ss-config'),head=element('div','ss-head');head.append(element('strong','',t('운동 ','Exercise ')+letter(ci)));
  if(d.configs.length>2)head.append(button(t('삭제','Remove'),()=>rerender(next=>{next.configs.splice(ci,1);for(const r of next.rounds)r.splice(ci,1);}), 'secondary-button ss-remove'));card.append(head);
  const mode=field(t('스피드 유형','Speed mode'),'mode',[['',t('일반','Normal')],['accelerate',t('엑셀','Accelerate')],['weighted',t('저항','Resistance')]],c.mode);
  attachThreeChoices(mode.querySelector('select'),speedModeChoices,['스피드 모드','Speed mode']);
  const type=field(t('훈련 구간','Training section'),'type',[['full',t('풀루트','Full Route')],['partial',t('파트','Part')],['tempo',t('템포','Tempo')]],c.type);
  attachThreeChoices(type.querySelector('select'),[['full','풀루트','Full route'],['partial','파트','Part'],['tempo','템포','Tempo']],['스피드 훈련 종류','Speed training type']);
  card.append(mode,type);
  if(c.type!=='full'){const values=[...new Set([...(speedGroups[c.type]||[]),c.sub].filter(Boolean))];const subField=field(t('세부 구간','Subtype'),'sub',values.map(v=>[v,v]),c.sub||values[0]);if(c.type==='tempo')setTempoChoices331(subField.querySelector('select'),true);card.append(subField);}
  else {const sub=element('input');sub.type='hidden';sub.dataset.ssField='sub';sub.value='';card.append(sub);}
  resistanceConfig(card,c,()=>rerender(()=>{}));
  mode.querySelector('select').onchange=()=>rerender(next=>{if(!next.configs[ci].mode)next.configs[ci].kg='';});
  type.querySelector('select').onchange=()=>rerender(next=>{const cfg=next.configs[ci];cfg.sub=speedGroups[cfg.type]?.[0]||'';for(const r of next.rounds){for(const a of r[ci].attempts){if(cfg.type!=='full'&&a.time==='FS')a.time='';if(cfg.type==='partial'){a.reaction='';a.status='unknown';a.errors=[];}}}});
  card.querySelector('[data-ss-field=sub]')?.addEventListener('change',()=>{const now=data();panel.querySelectorAll('.ss-member[data-col="'+ci+'"] .ss-member-label').forEach(e=>e.textContent=letter(ci)+'. '+name(now.configs[ci]));});
  configurations.append(card);
 });
 const add=button(t('+ 운동 추가','+ Add exercise'),()=>rerender(next=>{next.configs.push(blankConfig('partial'));for(const r of next.rounds)r.push({rest:'',attempts:[blankAttempt()]});}),'speed-add-button');add.hidden=d.configs.length>=5;body.append(add);
 const rounds=element('div','ss-rounds');body.append(rounds);
 d.rounds.forEach((r,ri)=>{
  const card=element('section','weight-extra ss-round'),head=element('div','ss-head');head.append(element('strong','ss-desktop-title','SET '+(ri+1)));
  head.append(button('SET '+(ri+1)+' · '+r.length+t('개 운동',' exercises'),()=>{mobileRound=mobileRound===ri?-1:ri;applyCompact();},'secondary-button ss-mobile-toggle ss-round-toggle'));
  if(d.rounds.length>1)head.append(button(t('삭제','Remove'),()=>rerender(next=>{next.rounds.splice(ri,1);if(mobileRound===ri)mobileRound=Math.min(ri,next.rounds.length-1);else if(mobileRound>ri)mobileRound--;} ),'secondary-button ss-remove'));card.append(head);rounds.append(card);
  r.forEach((m,ci)=>{
   const c=d.configs[ci],member=element('div','ss-member');member.dataset.col=ci;member.append(element('h4','ss-member-label',letter(ci)+'. '+name(c)));card.append(member);
   const attempts=element('div','ss-attempts');member.append(attempts);
   let repCount=null;
   if(c.type==='partial'){
    const label=element('label','attempt-count','REP');
    repCount=element('select');repCount.dataset.repCount='';label.append(repCount);attempts.before(label);
   }
   bindAttempts(attempts,c,m.attempts,member,repCount);
   const rest=element('input');rest.type='hidden';rest.dataset.ssField='rest';rest.value=m.rest||'';member.append(rest);
  });
 });
 body.append(button(t('+ 세트 추가','+ Add SET'),()=>rerender(next=>{const prev=next.rounds.at(-1);next.rounds.push(prev.map(m=>({rest:m.rest,attempts:m.attempts.map(()=>blankAttempt())})));mobileRound=next.rounds.length-1;}),'speed-add-button'));
 applyCompact();panel.replaceChildren(content);
}
function start(){if(enabled){if(!confirm(t('입력한 슈퍼세트 내용을 취소할까요?','Discard the current superset?')))return;setEnabled(false);panel.replaceChildren();return;}const populated=$('time')?.value||$('memo')?.value||$('queuedSpeed')?.children.length||[...($('partRows')?.querySelectorAll('[data-k=time]')||[])].some(x=>x.value);if(populated&&!confirm(t('첫 운동을 슈퍼세트로 전환할까요? 기존 일반 입력은 저장 대상에서 제외됩니다.','Switch the first exercise to a superset? Existing regular inputs will not be saved.')))return;const d=defaultState();setEnabled(true);render(d);panel.scrollIntoView?.({block:'start',behavior:'smooth'});}
toggle.onclick=start;
$('category').addEventListener('change',refreshToggle);$('workoutForm').addEventListener('change',refreshToggle);
const oldReset=resetForm;resetForm=function(...a){resetInProgress=true;try{setEnabled(false);panel.replaceChildren();extra.replaceChildren();return oldReset(...a);}finally{resetInProgress=false;refreshToggle();}};
const oldEdit=editWorkout;editWorkout=function(...a){setEnabled(false);panel.replaceChildren();extra.replaceChildren();const out=oldEdit(...a);refreshToggle();return out;};
const oldUpdateFields=updateFields;updateFields=function(...a){const out=oldUpdateFields(...a);refreshToggle();return out;};
// 직접 저장 시에도 장소 대소문자/공백 중복 방지. 원래 한글 표기는 그대로 보존.
window.deltaCanonicalLocation=function(value){const v=String(value||'').trim().replace(/\s+/g,' ');const normalized=trainingVenue({location:v});return upperPlace(workouts.map(w=>trainingVenue(w).replace(/\s+/g,' ')).find(n=>n.toUpperCase()===normalized.toUpperCase())||normalized);};
// DOM과 별개로 그룹 레코드를 생성한다. 2~5개, 모든 세트·시도 검증 후에만 원자적으로 저장.
function records(d,base,makeId=groupId,existing=workouts,independent=false){
 if(independent){if(!d||d.configs?.length!==1||!d.rounds?.length)throw Error(t('운동 구성을 확인해 줘.','Check exercise configuration.'));}else normalize(d);const group=makeId(),out=[];const numeric=(v)=>v===''||v==null?null:Number(v);
 const fail=()=>{throw Error(t('슈퍼세트의 기록, 중량 또는 휴식 시간을 확인해 줘.','Check the exercise times and loads.'));};
 for(const c of d.configs){if(!['full','partial','tempo'].includes(c.type)||!['','accelerate','weighted'].includes(c.mode)||c.type!=='full'&&!c.sub||!validLoad(loadFields(c.mode,c.kind,c.kg,c.band)))fail();}
 const fullCounts=new Map();
 for(const [ri,round] of d.rounds.entries()){
  if(round.length!==d.configs.length)fail();
  for(const [ci,m] of round.entries()){
   const c=independent&&d.configs[ci].type==='partial'&&m.sub?{...d.configs[ci],sub:m.sub}:d.configs[ci],exercise=c.type==='full'?'FULL RUN':c.sub,sub=c.type==='full'?'':c.sub,rest=numeric(m.rest);
   if(!m.attempts?.length||rest!==null&&(!Number.isInteger(rest)||rest<0))fail();
   const memberId=makeId(),[partStart,partEnd]=sub.split('-');
   for(const [ai,a] of m.attempts.entries()){
    const raw=String(a.time||'').trim().toUpperCase(),code=speedCode(raw)||(!raw?'N':null),seconds=code?null:Number(raw),reaction=code||c.type==='partial'||a.reaction===''||a.reaction==null?null:rtSeconds(Number(a.reaction));
    const errors=validErrors(a.errors||[]),status=errors.length?'recorded':'clean';
    if(code==='FS'&&c.type!=='full'||!code&&(!Number.isFinite(seconds)||seconds<=0)||reaction!==null&&(!Number.isFinite(reaction)||reaction<0||reaction>=seconds)||status==='recorded'&&!errors.length)fail();
    const w={...base,id:makeId(),category:'Speed',exercise,speedType:c.type,speedSub:sub,...loadFields(c.mode,c.kind,c.kg,c.band),time:code==='F'?0:seconds,reaction,netTime:seconds!==null&&reaction!==null?Number((seconds-reaction).toFixed(3)):null,attemptCode:code,failed:code==='F',failurePosition:code==='F'?errorRegionText(errors):'',errors,errorStatus:status,memo:a.memo||'',restSeconds:rest,weight:0,reps:0,sets:0,speedSupersetId:group,speedSupersetRound:ri+1,speedSupersetOrder:ci+1,speedBlockId:memberId};
    if(independent){delete w.speedSupersetId;delete w.speedSupersetRound;delete w.speedSupersetOrder;w.speedBlockId=group;}
    if(c.type==='partial')Object.assign(w,{partGroup:memberId,partSet:ri+1,partRep:ai+1,partStart,partEnd});
    if(c.type==='full'){const n=(fullCounts.get(ci)||0)+1;fullCounts.set(ci,n);w.fullAttempt=n;}
    if(a.originalId&&typeof window.deltaSessionBatchCapture==='function')w.sessionOriginalId=a.originalId;
    out.push(w);
   }
  }
 }
 return out;
}
function save(e){e.preventDefault();if(!enabled||editingId||$('category').value!=='Speed'||$('meetChoice').value)return;
 const base={date:$('date').value,sessionNumber:$('sessionNumber').value,sessionPeriod:$('sessionPeriod').value,location:window.deltaCanonicalLocation($('trainingLocation').value)};
 if(!base.date||!['1','2','3','4'].includes(base.sessionNumber)||!['Morning','Afternoon','Evening'].includes(base.sessionPeriod))return alert(t('날짜와 세션을 확인해 줘.','Check the date and session.'));
 let batch;try{batch=records(data(),base);}catch(err){return alert(err.message);}
 // 기존 기록을 수정하거나 삭제하지 않고, 새 그룹 전체를 수행 순서대로 한 번에 저장한다.
 if(!persist([...batch,...workouts]))return;
 selectedDate=base.date;currentMonth=new Date(base.date+'T12:00:00');
 resetForm(base.date,'Speed','full','',base.sessionNumber,base.sessionPeriod);renderAll();
}
// 일반 추가 운동: 첫 입력을 그대로 두고 독립 블록을 아래에 붙인다.
// 기존 슈퍼세트와 달리 각 종목의 세트·시도 수는 독립적이다.
function readExtraCard(card){
 const c=Object.fromEntries([...card.querySelectorAll('.ss-config [data-ss-field]')].map(x=>[x.dataset.ssField,x.value]));
 const rounds=[...card.querySelectorAll('.ss-round')].map(set=>[{
  rest:'',sub:set.querySelector('[data-segment]')?.value||c.sub,
  attempts:[...set.querySelectorAll('.ss-attempt')].map(readAttempt)
 }]);
 return {schema:1,configs:[c],rounds};
}
function extraData(){return [...extra.children].map(readExtraCard);}
function numberExtras(){
 [...extra.children].forEach((card,i)=>{card.firstElementChild.firstElementChild.textContent=t('운동 ','Exercise ')+(i+2);});
}
function renderExtra(list){extra.replaceChildren(...list.map(makeExtraCard));numberExtras();}
function makeExtraCard(d){
 const c=d.configs[0],card=element('section','weight-extra speed-extra-card'),head=element('div','ss-head');
 const mutate=fn=>{
  const next=readExtraCard(card);fn(next);
  card.replaceWith(makeExtraCard(next));numberExtras();
 };
 head.append(element('strong'),button('×',()=>{card.remove();numberExtras();},'secondary-button weight-set-remove'));
 card.append(head);
 const config=element('div','ss-config');
 const mode=field(t('스피드 유형','Speed mode'),'mode',[['',t('일반','Normal')],['accelerate',t('엑셀','Accelerate')],['weighted',t('저항','Resistance')]],c.mode);
 attachThreeChoices(mode.querySelector('select'),speedModeChoices,['스피드 모드','Speed mode']);
 const type=field(t('훈련 구간','Training section'),'type',[['full',t('풀루트','Full Route')],['partial',t('파트','Part')],['tempo',t('템포','Tempo')]],c.type);
 attachThreeChoices(type.querySelector('select'),[['full','풀루트','Full route'],['partial','파트','Part'],['tempo','템포','Tempo']],['스피드 훈련 종류','Speed training type']);
 config.append(mode,type);
 const subOptions=[...new Set([...(speedGroups[c.type]||[]),c.sub].filter(Boolean))];
 if(c.type==='tempo'){const subField=field(t('세부 구간','Subtype'),'sub',subOptions.map(x=>[x,x]),c.sub||subOptions[0]);if(c.type==='tempo')setTempoChoices331(subField.querySelector('select'),true);config.append(subField);}
 else{const sub=element('input');sub.type='hidden';sub.dataset.ssField='sub';sub.value=c.type==='partial'?(c.sub||subOptions[0]):'';config.append(sub);}
 resistanceConfig(config,c,()=>mutate(()=>{}));
 mode.querySelector('select').onchange=()=>mutate(x=>{if(!x.configs[0].mode)x.configs[0].kg='';});
 type.querySelector('select').onchange=()=>mutate(x=>{const cfg=x.configs[0];cfg.sub=speedGroups[cfg.type]?.[0]||'';for(const [m] of x.rounds)m.sub=cfg.sub;if(cfg.type!=='partial'&&x.rounds.length>1)x.rounds=[[{rest:'',attempts:x.rounds.flatMap(r=>r[0].attempts)}]];for(const r of x.rounds)for(const a of r[0].attempts){if(cfg.type!=='full'&&a.time==='FS')a.time='';if(cfg.type==='partial'){a.reaction='';a.errors=[];a.status='unknown';}}});
 card.append(config);
 const part=c.type==='partial';
 const addSet=button(t('+ 세트 추가','+ Add SET'),()=>{
  const last=addSet.previousElementSibling;
  const sub=last.querySelector('[data-segment]').value;
  appendSet({sub,attempts:Array.from(last.querySelectorAll('.ss-attempt'),()=>blankAttempt())});
  numberSets();
 },'speed-add-button');
 if(part)card.append(addSet);
 function numberSets(){
  if(!part)return;
  const sets=card.querySelectorAll('.ss-round');
  sets.forEach((set,i)=>{
   const head=set.firstElementChild;
   head.firstElementChild.textContent='SET '+(i+1);
   const remove=head.querySelector('button');
   if(sets.length===1)remove?.remove();
   else if(!remove)head.append(button('×',()=>{set.remove();numberSets();},'secondary-button weight-set-remove'));
  });
 }
 function appendSet(m){
  const set=element('section','ss-round');
  card.insertBefore(set,part?addSet:null);
  if(part){
   const heading=element('div','ss-head');heading.append(element('strong'));set.append(heading);
  }
  const bar=element('div',part?'part-config-row':'attempt-count');
  if(part){
   const segment=field(t('파트 구간','Part section'),'segment',subOptions.map(v=>[v,v]),m.sub||c.sub);
   segment.querySelector('select').dataset.segment='';bar.append(segment);
  }
  const label=element('label','',part?'REP':t('시도 횟수','Attempts')),count=element('select');
  count.dataset.repCount='';
  count.setAttribute('aria-label',part?'REP':t('시도 횟수','Attempts'));
  label.append(count);bar.append(label);set.append(bar);
  bindAttempts(set,c,m.attempts,set,count);
 }
 for(const [m] of d.rounds)appendSet(m);
 numberSets();
 return card;
}
addExercise.onclick=()=>{
 const type=extra.lastElementChild?.querySelector('[data-ss-field=type]')?.value||$('speedType').value;
 const cfg=blankConfig(type),card=makeExtraCard({schema:1,configs:[cfg],rounds:[blankRound([cfg])]});
 extra.append(card);numberExtras();
 card.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
};
$('category').addEventListener('change',e=>{if(extra.children.length&&$('category').value!=='Speed'){if(!confirm(t('추가한 스피드 운동을 취소할까요?','Discard added speed exercises?'))){$('category').value='Speed';e.stopImmediatePropagation();}else extra.replaceChildren();}},true);
// 전체 폼의 검증과 저장 경로를 재사용한다. 추가 블록이 유효하지 않으면 첫 종목도 저장하지 않는다.
function extraRecords(list,base,primary,existing,makeId=groupId){
 const added=[],prior=[...existing,...primary];
 for(const d of list){
  if(d.configs[0].type==='full'&&d.rounds.some(([m])=>m.attempts.length>1&&m.attempts.some(a=>!String(a.time||'').trim())))throw Error(t('모든 시도의 기록 또는 코드를 입력해 줘.','Complete all attempts.'));
  const rows=records(d,base,makeId,prior,true),w=rows[0];
  if(w.speedType==='full'){
   const offset=Math.max(0,...prior.filter(x=>isFull(x)&&fullKey(x)===fullKey(w)).map(x=>Number(x.fullAttempt)||(typeof fullNumber==='function'?fullNumber(x):0)));
   rows.forEach((x,j)=>x.fullAttempt=offset+j+1);
  }else if(w.speedType==='partial'){
   const offset=Math.max(0,...prior.filter(x=>isPartRecord(x)&&partTrainingKey(x)===partTrainingKey(w)).map(x=>Number(x.partSet)||0));
   rows.forEach(x=>x.partSet+=offset);
  }
  added.push(...rows);prior.push(...rows);
 }
 return added;
}
const originalExtraPersist=persist;
persist=function(next){
 if(typeof submitActive!=='undefined'&&submitActive&&extra.children.length&&$('category').value==='Speed'&&!editingId){
  const existingIds=new Set(workouts.map(w=>String(w.id))),primary=next.filter(w=>!existingIds.has(String(w.id)));
  if(primary.length){
   const base={date:$('date').value,sessionNumber:$('sessionNumber').value,sessionPeriod:$('sessionPeriod').value,location:window.deltaCanonicalLocation($('trainingLocation').value)};
   let added;try{added=extraRecords(extraData(),base,primary,workouts);}catch(err){alert(err.message);return false;}
   // 신규 블록은 첫 운동 바로 뒤에 기록한다. 기존 데이터 순서는 유지한다.
   const idx=next.reduce((n,w,i)=>!existingIds.has(String(w.id))?i+1:n,0);
   next=[...next.slice(0,idx),...added,...next.slice(idx)];
  }
 }
 return originalExtraPersist(next);
};
window.deltaSpeedExtra={snapshot:extraData,restore(d){renderExtra(Array.isArray(d)?d:[]);},records:extraRecords};
window.deltaSpeedSuperset={active:()=>enabled,snapshot:data,restore(d){if(!d){setEnabled(false);panel.replaceChildren();return;}setEnabled(true);render(normalize(d));},save,records};
setEnabled(false);
// 최근 훈련 및 검색에 하나의 접을 수 있는 그룹으로 표시한다. 기존 상세 편집/삭제 버튼은 재사용.
const priorSummary=renderSpeedSummary, priorRender=renderWorkouts;
const groupKey=w=>w.category==='Speed'&&w.speedSupersetId&&!w.meetId?JSON.stringify([w.date,w.sessionNumber,w.speedSupersetId]):null;
function chunks(list){const order=speedOrderIndex(),rows=[...list].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||(order.get(String(a.id))??0)-(order.get(String(b.id))??0)),result=[],groups=new Map();for(const w of rows){const k=groupKey(w);if(k){if(!groups.has(k)){const c={key:k,rows:[]};groups.set(k,c);result.push(c);}groups.get(k).rows.push(w);}else{const last=result.at(-1);if(last&&!last.key)last.rows.push(w);else result.push({key:null,rows:[w]});}}return result;}
function displayGroup(chunk,el,opened,prefix,summaryMode){
 const rows=chunk.rows,first=rows[0],d=element('details','fitness-card speed-summary-card speed-super-group'),h=element('summary');
 d.dataset.dayKey=prefix+'|superset|'+first.speedSupersetId;d.open=opened?.has(d.dataset.dayKey)||bulkMode;
 const orders=[...new Map(rows.map(w=>[w.speedSupersetOrder,w])).values()].sort((a,b)=>a.speedSupersetOrder-b.speedSupersetOrder);
 const rounds=[...new Set(rows.map(w=>w.speedSupersetRound))].sort((a,b)=>a-b);
 const info=element('span','recent-info'),strong=element('strong','',t('슈퍼세트','Superset')),meta=element('span','recent-meta',orders.map(w=>typeName(typeOf(w))+(w.speedSub?' '+w.speedSub:'')).join(' + ')+' · '+rounds.length+' SET'+(rounds.length===1?'':'S'));
 info.append(strong,meta);const icon=element('span','fitness-icon');icon.innerHTML=fitnessIcon('Speed');h.append(icon,info);d.append(h);const body=element('div','ss-saved');d.append(body);el.append(d);
 for(const n of rounds){const set=element('section','ss-saved-round');set.append(element('h4','','SET '+n));body.append(set);for(const order of orders){const members=rows.filter(x=>x.speedSupersetRound===n&&x.speedSupersetOrder===order.speedSupersetOrder);if(!members.length)continue;const w=members[0],detail=element('details','compact-set');detail.append(element('summary','',letter(w.speedSupersetOrder-1)+'. '+typeName(typeOf(w))+(w.speedSub?' · '+w.speedSub:'')+' · '+speedLoadText(w)));const child=element('div','ss-saved-detail');child.dataset.speedBlock='1';if(el.id==='searchResults'||el.dataset.searchChild==='1')child.dataset.searchChild='1';detail.append(child);set.append(detail);priorRender(members,child);}}
 if(summaryMode&&el.classList.contains('recent-session'))window.addRecentDelete(body,rows);
}
renderSpeedSummary=function(list,el,opened=new Set(),prefix=''){if(!list.some(groupKey))return priorSummary(list,el,opened,prefix);for(const c of chunks(list)){if(c.key)displayGroup(c,el,opened,prefix,true);else priorSummary(c.rows,el,opened,prefix);}};
renderWorkouts=function(list,el){if(!list.some(groupKey))return priorRender(list,el);el.replaceChildren();for(const c of chunks(list)){if(c.key)displayGroup(c,el,new Set(),'',false);else {const child=element('div');if(el.id==='searchResults'||el.dataset.searchChild==='1')child.dataset.searchChild='1';el.append(child);priorRender(c.rows,child);}}};
if(approved)renderAll();
new MutationObserver(()=>{if(enabled){const d=data();if(d)render(d);}const list=extraData();if(list.length)renderExtra(list);refreshToggle();toggle.textContent=enabled?t('슈퍼세트 취소','Cancel superset'):t('+ 슈퍼세트 추가','+ Add superset');}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();
