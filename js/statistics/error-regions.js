// 실수 구간 설정 화면 및 과거 시도의 도달/실수 편집. 계정 프로필 외에는 설정을 저장하지 않는다.
function regionElement(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e;}
function regionButton(text,fn,cls='secondary-button'){const b=regionElement('button',text,cls);b.type='button';b.onclick=fn;return b;}
function regionDialog(title){
 const d=regionElement('dialog',undefined,'error-region-dialog');d.setAttribute('translate','no');d.append(regionElement('h2',title));document.body.append(d);d.addEventListener('close',()=>d.remove(),{once:true});return d;
}
function refreshRegionControls(){
 $('errorRegionSettings').textContent=$('errorRegionSettingsInput').textContent=errorT('구간 설정','Region settings');
 $('errorHeading').textContent=errorT('실수 구간','Error regions');$('errorLegacyTitle').textContent=errorT('이전 구간 및 홀드 기록','Previous regions and hold records');
 renderDraftErrors();document.querySelectorAll('#queuedSpeed > div,.ss-attempt,#partRows [data-reps] > div').forEach(row=>row.renderFailure?.());renderErrorHeat();
}
// 웨이트/스피드와 같은 그립, iOS 터치 및 PC 포인터 드래그, 키보드 순서 변경도 지원.
function regionGrip(row,list,reorder){
 const h=regionButton('⠿',()=>{},'dl-grip region-grip');h.setAttribute('aria-label',errorT('길게 눌러 순서 변경','Hold to reorder'));h.title=h.getAttribute('aria-label');
 const index=()=>[...list.children].indexOf(row);
 h.onkeydown=e=>{if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const i=index(),j=i+(e.key==='ArrowUp'?-1:1);if(j>=0&&j<list.children.length)reorder(i,j);};
 h.onpointerdown=e=>{
  if(e.button!==0||e.isPrimary===false)return;e.preventDefault();let target=row,active=false,done=false;const origin=e.clientY;
  try{h.setPointerCapture(e.pointerId);}catch{}
  const timer=setTimeout(()=>{active=true;row.classList.add('dl-moving');},300);
  h.onpointermove=ev=>{
   if(!active){if(Math.abs(ev.clientY-origin)>10)clearTimeout(timer);return;}
   let best=Infinity;for(const r of list.children){const b=r.getBoundingClientRect(),dist=Math.abs(ev.clientY-b.top-b.height/2);if(dist<best){best=dist;target=r;}}
   for(const r of list.children)r.classList.toggle('dl-target',r===target&&r!==row);
   const d=list.closest('dialog'),b=d?.getBoundingClientRect();if(b&&ev.clientY<b.top+45)d.scrollTop-=20;else if(b&&ev.clientY>b.bottom-45)d.scrollTop+=20;
  };
  function end(ev){if(done)return;done=true;clearTimeout(timer);row.classList.remove('dl-moving');for(const r of list.children)r.classList.remove('dl-target');h.onpointermove=h.onpointerup=h.onpointercancel=h.onlostpointercapture=null;if(active&&ev.type==='pointerup'&&target!==row)reorder(index(),[...list.children].indexOf(target));}
  h.onpointerup=h.onpointercancel=h.onlostpointercapture=end;
 };
 return h;
}
function moveRegionDraft(draft,i,j){if(i!==j&&i>=0&&j>=0&&j<draft.length)draft.splice(j,0,...draft.splice(i,1));}
function openErrorRegionSettings(){
 const d=regionDialog(errorT('실수 구간 설정','Error region settings')),list=regionElement('div',undefined,'region-config-list');
 const draft=errorRegions().map(r=>({...r,name:errorRegionLabel(r.id)}));let serial=0;
 const instructions=regionElement('p',errorT('최대 10개. 위에서 아래 순서대로 버튼이 표시돼. 삭제한 구간의 기존 기록은 그대로 보존돼.','Up to 10 regions. Buttons follow this order. Existing records for removed regions are kept.'));
 const counter=regionElement('p'),add=regionButton(errorT('+ 구간 추가','+ Add region'),()=>{read();if(draft.length>=10)return;draft.push({id:'region:'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+(serial++)),ko:'',en:'',name:''});draw();list.lastElementChild?.querySelector('input')?.focus();});
 function read(){[...list.children].forEach((row,i)=>{draft[i].name=row.querySelector('[data-name]').value;});}
 function draw(){list.replaceChildren();draft.forEach((r,i)=>{
  const row=regionElement('div',undefined,'region-config-row region-config-single');
  const input=regionElement('input');input.dataset.name='label';input.value=r.name;input.type='text';input.maxLength=24;input.placeholder=errorT('구간 이름','Region name');input.setAttribute('aria-label',input.placeholder+' '+(i+1));
  const grip=regionGrip(row,list,(from,to)=>{read();moveRegionDraft(draft,from,to);draw();});
  const del=regionButton('×',()=>{read();draft.splice(i,1);draw();});del.setAttribute('aria-label',errorT('삭제','Remove'));
  row.append(grip,input,del);list.append(row);
 });counter.textContent=draft.length+' / 10';add.disabled=draft.length>=10;}
 const save=regionButton(errorT('저장','Save'),()=>{
  read();if(!draft.length)return alert(errorT('구간을 하나 이상 추가해 줘.','Add at least one region.'));
  const nextRegions=draft.map(r=>{const name=r.name.trim(),old=errorKo()?r.ko||r.en:r.en||r.ko;return {id:r.id,ko:name===old?r.ko:name,en:name===old?r.en:name};});
  if(nextRegions.some(r=>!r.ko||!r.en||r.ko.length>24||r.en.length>24))return alert(errorT('구간 이름을 확인해 줘.','Check region names.'));
  for(const lang of ['ko','en'])if(new Set(nextRegions.map(r=>r[lang].toLocaleLowerCase())).size!==nextRegions.length)return alert(errorT('같은 구간 이름은 중복해서 사용할 수 없어.','Region names must be unique.'));
  const next={...profile,errorRegions:nextRegions};try{accountStore.setItem('trainingProfile',JSON.stringify(next));}catch{return alert(errorT('구간 설정을 저장하지 못했어.','Could not save regions.'));}
  profile=next;d.close();refreshRegionControls();
 },'primary');
 d.append(instructions,counter,list,add,save,regionButton(errorT('취소','Cancel'),()=>d.close(),'cancel-button'));draw();d.showModal();
}
function openRegionHeatEditor(){
 const w=workouts.find(x=>String(x.id)===$('heatAttempt').value);if(!w)return;
 const d=regionDialog(errorT('도달 및 실수 기록','Reach and error records')),reached=new Set(Array.isArray(w.heatReached)?w.heatReached:[]),errors=validErrors(w.errors);
 const active=errorRegions().map(r=>r.id),legacy=[...new Set([...reached,...errors.map(e=>e.hold)])].filter(id=>!active.includes(id)&&(isErrorRegion(id)||errorPoints.some(p=>p.id===id)));
 const reachBox=regionElement('div'),choiceBox=regionElement('div');let currentErrors=errors;
 
 function rows(box,chosen,fn){
  const a=makeErrorRegionRow(active,chosen,fn,{},currentErrors);box.replaceChildren(a);
  if(legacy.length){const details=regionElement('details');details.open=box===choiceBox&&legacy.some(id=>chosen.has(id));details.append(regionElement('summary',errorT('이전 구간 및 홀드 기록','Previous regions and hold records')),makeErrorRegionRow(legacy,chosen,fn,{},currentErrors));box.append(details);}
 }
 function toggleReach(id){if(reached.has(id)){if(currentErrors.some(e=>e.hold===id))return alert(errorT('실수 구간을 먼저 해제해 줘.','Deselect the error region first.'));reached.delete(id);}else reached.add(id);drawReach();}
 function toggle(id){currentErrors=toggleErrorRegion(currentErrors,id);if(currentErrors.some(e=>e.hold===id)){reached.add(id);}drawReach();drawChoice();}
 function drawReach(){rows(reachBox,reached,toggleReach);}
 function drawChoice(){rows(choiceBox,new Set(currentErrors.map(e=>e.hold)),toggle);}
 const save=regionButton(errorT('저장','Save'),()=>{
  if(currentErrors.some(e=>!reached.has(e.hold)))return alert(errorT('실수가 기록된 구간의 도달 여부도 선택해 줘.','Select reached regions for recorded errors.'));
  const next={...w,heatReached:[...reached],errors:currentErrors,errorStatus:currentErrors.length?'recorded':'clean'};
  if(persist(workouts.map(x=>x===w?next:x))){d.close();renderAll();}
 },'primary');
 d.append(regionElement('h3',errorT('도달 구간','Reached regions')),regionElement('p',errorT('실제로 도달한 구간만 선택해 줘.','Select only the regions actually reached.')),reachBox,regionElement('h3',errorT('실수 구간','Error region')),choiceBox,save,regionButton(errorT('취소','Cancel'),()=>d.close(),'cancel-button'));drawReach();drawChoice();d.showModal();
}
$('errorRegionSettings').onclick=$('errorRegionSettingsInput').onclick=openErrorRegionSettings;
for(const id of ['errorRegionSettings','errorRegionSettingsInput','errorLegacyTitle'])$(id).setAttribute('translate','no');
// 번역 변경 시 구간명도 다시 표시한다. 초기화 이후에만 실행한다.
new MutationObserver(()=>{if($('errorInputWall').classList.contains('error-region-wall'))refreshRegionControls();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});

// 파트 구간 설정: 시작점과 끝점을 나눠 입력한다. 기존 records는 수정하지 않는다.
function openPartSegmentSettings(){
 const d=regionDialog(errorT('파트 구간 설정','Part segment settings')),list=regionElement('div',undefined,'region-config-list');
 let draft=partSegments().map(v=>v.split('-'));
 function read(){draft=[...list.children].map(row=>[row.querySelector('[data-part=start]').value,row.querySelector('[data-part=end]').value]);}
 function draw(){list.replaceChildren();draft.forEach(([start,end],i)=>{
  const row=regionElement('div',undefined,'region-config-row');
  const a=regionElement('input'),b=regionElement('input');
  for(const [input,key,val,label] of [[a,'start',start,errorT('시작 구간','Start')],[b,'end',end,errorT('종료 구간','End')]]){input.type='text';input.dataset.part=key;input.value=val;input.placeholder=label;input.maxLength=40;input.setAttribute('aria-label',label+' '+(i+1));}
  const grip=regionGrip(row,list,(from,to)=>{read();moveRegionDraft(draft,from,to);draw();});
  const del=regionButton('×',()=>{read();draft.splice(i,1);draw();});del.setAttribute('aria-label',errorT('삭제','Remove'));
  row.append(grip,a,b,del);list.append(row);
 });}
 const add=regionButton(errorT('+ 구간 추가','+ Add segment'),()=>{read();draft.push(['','']);draw();list.lastElementChild?.querySelector('input')?.focus();});
 const reset=regionButton(errorT('기본 구간 복원','Restore defaults'),()=>{if(confirm(errorT('현재 설정 목록을 기본값으로 되돌릴까요?','Restore the default list?'))){draft=defaultPartSegments().map(v=>v.split('-'));draw();}});
 const save=regionButton(errorT('저장','Save'),()=>{
  read();if(!draft.length||draft.some(([a,b])=>!a.trim()||!b.trim()||/[-–—]/.test(a)||/[-–—]/.test(b)))return alert(errorT('시작과 끝을 모두 입력해 줘. 구간 이름에 하이픈은 사용할 수 없어.','Enter both endpoints without hyphens.'));
  const raw=draft.map(([a,b])=>a.trim()+'-'+b.trim()), nextSegments=normalizePartSegments(raw);
  if(nextSegments.length!==raw.length)return alert(errorT('중복 구간 또는 시작과 끝이 같은 구간을 확인해 줘.','Check duplicate segments and matching endpoints.'));
  const next={...profile,partSegments:nextSegments};try{accountStore.setItem('trainingProfile',JSON.stringify(next));}catch{return alert(errorT('파트 구간을 저장하지 못했어.','Could not save part segments.'));}
  profile=next;d.close();renderStatistics();
 },'primary');
 const columns=regionElement('div',undefined,'region-config-row region-config-columns');columns.append(regionElement('span'),regionElement('strong',errorT('시작 지점','Start point')),regionElement('strong',errorT('끝 지점','End point')),regionElement('span'));
 d.append(regionElement('p',errorT('시작과 종료를 설정하면 파트·슈퍼세트·추가 운동에서 선택할 수 있어. 과거 기록은 변경하지 않아.','Set start and end for Part, supersets and added exercises. Past results are unchanged.')),columns,list,add,reset,save,regionButton(errorT('취소','Cancel'),()=>d.close(),'cancel-button'));draw();d.showModal();
}
