
// 3.9.4 프로필 하위 화면과 날짜순 총기록 집계
(()=>{const p=$('profile'),a=$('accountBox'),ko=()=>document.documentElement.lang==='ko',t=(x,y)=>ko()?x:y;const make=(tag,txt)=>{const e=document.createElement(tag);if(txt)e.textContent=txt;return e;};const btn=(txt,fn)=>{const b=make('button',txt);b.type='button';b.className='secondary-button';b.onclick=fn;return b;};const info=$('profileName').closest('.card'),pb=$('speedPB'),gear=$('deltaSettingsGear'),counts=$('profileCounts');const summary=a.querySelector(':scope > p');for(const b of a.querySelectorAll(':scope > button'))if(b!==gear)b.remove();a.append($('accountLogout'));$('accountLogout').textContent='↪';$('accountLogout').setAttribute('aria-label','Sign out');const identity=$('memberIdentity');if(summary){a.querySelector('.profile-photo-control').after(summary);summary.classList.add('profile-summary394');}const logoutButton=$('accountLogout'),originalLogout=logoutButton.onclick;logoutButton.onclick=e=>{if(confirm(t('로그아웃할까요?','Log out?')))originalLogout?.call(logoutButton,e);};$('accountName').style.display='none';// 메인 사진은 표시 전용. 편집 페이지에서만 파일을 선택한다.
const photoBadge=a.querySelector('.camera-badge');photoBadge.hidden=true;photoBadge.removeAttribute('for');
a.querySelector('.avatar-wrap').removeAttribute('for');
$('photoInput').hidden=true;$('photoInput').disabled=true;

const menu=make('div');menu.id='profileMenu392';a.after(menu);
const sub=make('section');sub.id='recordSubpage';sub.hidden=true;p.append(sub);
const content=make('div');content.id='archiveBody317';
const archiveNav=make('div'),archiveLayout=make('div');archiveNav.id='archiveNav317';archiveLayout.className='archive-layout317';archiveLayout.append(archiveNav,content);
const desktop=window.deltaDesktopProfile;let mode='',editing=null,recordSport='speed',weightEdit=null,archiveLevel='root';
const back=btn('',()=>close());const title=make('h1'),header=make('header');header.className='archive-header317';header.append(back,title);sub.append(header,archiveLayout);
const edit=btn('',()=>open('edit')),view=btn('',()=>open('view'));menu.append(edit,view);
// Delta Hub 소개 및 공개 프리뷰 진입점.
const hub=make('section');hub.id='deltaHubEntrance';hub.className='card';hub.setAttribute('translate','no');hub.setAttribute('aria-labelledby','deltaHubHeading');
const hubHead=make('header');hubHead.className='delta-hub-heading';const hubTitle=make('h2','Delta Hub');hubTitle.id='deltaHubHeading';hubHead.append(hubTitle);
const hubIntro=make('p');hubIntro.className='delta-hub-description';
const hubDetails=make('details');hubDetails.className='delta-hub-intro';const hubSummary=make('summary'),hubList=make('ul'),hubNote=make('p');
hubDetails.append(hubSummary,hubList,hubNote);const hubOpen=make('a');hubOpen.href='/hub/';hubOpen.target='_blank';hubOpen.rel='noopener';hubOpen.className='delta-hub-open340';hub.append(hubHead,hubIntro,hubOpen,hubDetails);menu.after(hub);
let hubLanguage='';
function refreshHub(){
 const lang=ko()?'ko':'en';if(hubLanguage===lang)return;hubLanguage=lang;
 hubIntro.textContent=t('다른 선수들의 기록이나 지난 대회 결과가 궁금할 때가 있죠? Delta Hub는 국내 스피드 클라이밍 대회 성적과 선수들의 기록을 한곳에서 쉽게 찾아볼 수 있도록 확인할 수 있는 공간이에요.','Curious about other athletes’ times or past competition results? Delta Hub lets you easily find domestic speed climbing results and athlete records in one place.');
 hubSummary.textContent=t('자세히 보기','Learn more');
 hubOpen.textContent=t('DELTA HUB ↗','Open DELTA HUB ↗');
 const items=[
 [t('대회 결과','Competition results'),t('대회별 순위와 예선·본선 기록을 한눈에 확인할 수 있어요.','Find rankings, qualification times and final results at a glance.')],
 [t('선수 기록','Athlete records'),t('선수별 대회 이력과 시즌별 기록이 어떻게 달라졌는지 살펴볼 수 있어요.','Explore athletes’ competition history and how their times change from season to season.')],
 [t('부문별 비교','Compare divisions'),t('일반부·고등부·중등부와 남녀별로 기록을 나누어 볼 수 있어요.','Explore results by senior, high school and middle school divisions and by gender.')],
 [t('데이터 다운로드','Download results'),t('공식 출처를 확인하고 대회 성적을 CSV로 내려받아 나만의 분석에 활용할 수 있어요.','Check official sources and download competition results as CSV for your own analysis.')]
 ];
 hubList.replaceChildren(...items.map(([name,desc])=>{const li=make('li');li.append(make('strong',name),make('p',desc));return li;}));
 hubNote.textContent=t('CLIVO 예비성적은 공식 결과 확인 전으로 표시합니다.','CLIVO preliminary results are marked pending official confirmation.');
}
refreshHub();
// 모바일 프로필 메뉴: PC는 사이드바 More에서 동일 핸들러를 사용한다.
const hamburger=btn('',()=>setActions(actions.hidden));hamburger.id='profileHamburger313';
hamburger.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>';
$('feedSettings315').append(hamburger.firstElementChild.cloneNode(true));
hamburger.setAttribute('aria-controls','profileActions313');hamburger.setAttribute('aria-expanded','false');
const actions=make('div');actions.id='profileActions313';actions.hidden=true;
a.append(hamburger,actions);actions.append(gear,logoutButton);if(deltaPreview){logoutButton.hidden=false;logoutButton.disabled=false;logoutButton.onclick=()=>alert(t('미리보기에서는 로그아웃을 실행하지 않습니다.','Log out is disabled in preview.'));}
function setActions(open){actions.hidden=!open;hamburger.setAttribute('aria-expanded',String(open));}
const gearOpen=gear.onclick;gear.onclick=e=>{setActions(false);gearOpen?.call(gear,e);};
const logOut=logoutButton.onclick;logoutButton.onclick=e=>{setActions(false);return logOut?.call(logoutButton,e);};
document.addEventListener('pointerdown',e=>{if(!actions.hidden&&!actions.contains(e.target)&&!hamburger.contains(e.target))setActions(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!actions.hidden){e.preventDefault();e.stopImmediatePropagation();setActions(false);hamburger.focus();}},true);
new MutationObserver(()=>{if(!p.classList.contains('delta-sheet')||p.classList.contains('settings-open')||p.classList.contains('record-subpage'))setActions(false);}).observe(p,{attributes:true,attributeFilter:['class']});
// DOM 참조가 필요한 기존 기록 카드 및 전략 메모는 제거하지 않고 프로필에서만 숨긴다.
for(const card of [info,pb,$('deltaSeason')?.closest('.card'),$('oneRMCard'),$('bodyHistory'),$('strategyNotes')?.closest('.card'),$('profileNetRecords')])if(card)card.dataset.profileHidden='';
for(const c of p.children)if(c.tagName==='H1'||c.tagName==='P')c.dataset.profileHidden='';

// 수동 기록과 실제 훈련 기록을 합쳐 매번 재계산. 원본은 삭제하지 않는다.
function rows(){return [...(profile.speedMarks||[]).filter(x=>x.metric==='time'&&eligibleSpeedMark(x)),...workouts.filter(w=>isFull(w)&&!w.failed&&!w.attemptCode&&!w.speedLoadMode&&w.time>0&&!excludedTime(w)).map(w=>({date:w.date,value:Number(w.time),kind:officialSpeedRecord(w)?'official':'training'}))].filter(x=>x.date&&Number(x.value)>0).sort((a,b)=>a.date.localeCompare(b.date)||a.value-b.value);}
function progression(list,k,year){let best=Infinity;return list.filter(x=>{if(x.kind!==k||(year&&!x.date.startsWith(year+'-'))||Number(x.value)>=best)return false;best=Number(x.value);return true;});}
window.deltaBestTiles=()=>[null,today().slice(0,4)].flatMap(y=>['official','training'].map(k=>{const x=progression(rows(),k,y).at(-1);return [x?Number(x.value).toFixed(2):'—',k.toUpperCase()+' '+(y?'SB':'PB')];}));
function save(fields){const next={...profile,...fields,speedBasis:'time'};try{accountStore.setItem('trainingProfile',JSON.stringify(next));profile=next;renderAll();return true;}catch(e){alert(t('저장 실패','Save failed'));return false;}}
function field(label,type,value){const l=make('label',label),i=make('input');i.type=type;i.value=value??'';l.append(i);content.append(l);return i;}
// 데이터 보관함은 PC에서 왼쪽 분류/오른쪽 내용, 모바일에서는 3단계 페이지로 탐색한다.
const modeName=key=>key==='view'?t('기록 조회','View Record'):t('기록 설정','Set Record');
const sportName=key=>key==='speed'?t('스피드','Speed'):t('웨이트','Weight');
function recordDepth(){const state=history.state;return state?.record392?1+(state.archiveMode317?1:0)+(state.archiveSport317?1:0):0;}
function resetRecordEditors(){editing=null;weightEdit=null;}
function close(pop=true){
 if(!mode||pop&&window.deltaProfileEditor.isBusy())return;
 if(pop&&mode!=='edit'&&!desktop.matches&&history.state?.archiveMode317){history.back();return;}
 if(mode==='edit')window.deltaProfileEditor.discard();
 const depth=recordDepth();mode='';archiveLevel='root';sub.hidden=true;p.classList.remove('record-subpage');window.scrollTo(0,0);
 if(pop&&depth){if(depth===1)history.back();else history.go(-depth);}
}
window.deltaRecordBack=()=>close();
window.deltaOpenIdentityEdit=()=>{if(!mode)open('edit');};
function open(m){
 mode=m;if(m==='edit')window.deltaProfileEditor.start();
 resetRecordEditors();recordSport='speed';archiveLevel=desktop.matches?'detail':'root';
 p.classList.add('record-subpage');sub.hidden=false;window.scrollTo(0,0);
 const state={...history.state,record392:true};delete state.archiveMode317;delete state.archiveSport317;history.pushState(state,'');draw();
}
function selectMode(key){
 mode=key;recordSport='speed';resetRecordEditors();
 if(desktop.matches){archiveLevel='detail';}
 else{archiveLevel='sports';const state={...history.state,archiveMode317:key};delete state.archiveSport317;history.pushState(state,'');}
 window.scrollTo(0,0);draw();
}
function selectSport(key,sport){
 mode=key;recordSport=sport;resetRecordEditors();archiveLevel='detail';
 if(!desktop.matches)history.pushState({...history.state,archiveMode317:key,archiveSport317:sport},'');
 window.scrollTo(0,0);draw();
}
function readArchiveHistory(){
 if(!mode||mode==='edit')return;
 if(desktop.matches){archiveLevel='detail';if(history.state?.archiveMode317)mode=history.state.archiveMode317;if(history.state?.archiveSport317)recordSport=history.state.archiveSport317;}
 else{const state=history.state;mode=state?.archiveMode317||'view';recordSport=state?.archiveSport317||'speed';archiveLevel=state?.archiveSport317?'detail':state?.archiveMode317?'sports':'root';}
 resetRecordEditors();window.scrollTo(0,0);draw();
}
window.addEventListener('popstate',()=>{if(mode&&!history.state?.record392)close(false);else if(mode&&mode!=='edit')readArchiveHistory();});
desktop.addEventListener?.('change',()=>{if(mode&&mode!=='edit')readArchiveHistory();});
const oldOpen=openPage;openPage=function(x){if(mode&&x!=='profile')close(false);return oldOpen(x);};
function archiveButton(label,fn,active=false,arrow=true){
 const b=btn('',fn);b.className='archive-list-button317';b.append(make('span',label));if(arrow){const chev=make('span','›');chev.className='archive-chevron317';chev.setAttribute('aria-hidden','true');b.append(chev);}
 b.setAttribute('aria-pressed',String(active));return b;
}
function draw(){
 content.replaceChildren();archiveNav.replaceChildren();window.deltaBackButton(back,t('뒤로','Back'));
 sub.classList.toggle('archive-mode317',mode!=='edit');
 if(mode==='edit'){title.textContent=t('프로필 수정','Edit Profile');archiveNav.hidden=true;content.hidden=false;window.deltaProfileEditor.draw(content,close);return;}

 if(desktop.matches){
  title.textContent=t('데이터 보관함','View Archive');archiveNav.hidden=false;content.hidden=false;
  for(const key of ['view','set']){
   const group=make('section');group.className='archive-group317';group.append(make('h2',modeName(key)));
   for(const sport of ['speed','weight'])group.append(archiveButton(sportName(sport),()=>selectSport(key,sport),mode===key&&recordSport===sport,false));
   archiveNav.append(group);
  }
  const detail=make('h2',modeName(mode)+' · '+sportName(recordSport));detail.className='archive-detail-title317';content.append(detail);
 }else if(archiveLevel==='root'){
  title.textContent=t('데이터 보관함','View Archive');archiveNav.hidden=false;content.hidden=true;
  for(const key of ['view','set'])archiveNav.append(archiveButton(modeName(key),()=>selectMode(key)));
  return;
 }else if(archiveLevel==='sports'){
  title.textContent=modeName(mode);archiveNav.hidden=false;content.hidden=true;
  for(const sport of ['speed','weight'])archiveNav.append(archiveButton(sportName(sport),()=>selectSport(mode,sport)));
  return;
 }else{
  title.textContent=modeName(mode)+' · '+sportName(recordSport);archiveNav.hidden=true;content.hidden=false;
 }
 if(recordSport==='weight'){drawWeight();return;}
if(mode==='view'){const select=make('select');for(const k of ['official','training'])for(const b of ['PB','SB'])select.add(new Option(k.toUpperCase()+' '+b,k+'-'+b));const year=make('select');for(const y of [...new Set([today().slice(0,4),...rows().map(x=>x.date.slice(0,4))])].sort().reverse())year.add(new Option(y,y));const result=make('div');select.setAttribute('aria-label',t('기록 종류','Record type'));year.setAttribute('aria-label',t('시즌','Season'));const filters=make('div');filters.className='archive-filters314';filters.append(select,year);content.append(filters,result);function show(){const [k,b]=select.value.split('-');year.hidden=b==='PB';const scope=rows().filter(x=>x.kind===k&&(b==='PB'||x.date.startsWith(year.value+'-')));const r=progression(scope,k,b==='SB'?year.value:null);result.replaceChildren();window.deltaArchiveChart(result,r,{unit:'s',digits:3,direction:'lower',label:(k==='official'?'Official':'Training')+' '+b,total:scope.length});}select.onchange=year.onchange=show;show();return;}
const marks=profile.speedMarks||[],x=editing;const d=field(t('달성 날짜','Date'),'date',x?.date||today()),k=make('select');k.add(new Option('TRAINING','training'));k.add(new Option('OFFICIAL','official'));k.value=x?.kind||'training';content.append(k);const v=field(t('총기록 (초)','Total time (s)'),'number',x?.value),rt=field(t('반응속도 (18 또는 184)','Reaction (18 or 184)'),'number',x?.reaction==null?'':Math.round(x.reaction*1000)),memo=field(t('메모','Memo'),'text',x?.memo);v.type='text';v.inputMode='decimal';const net=make('p');content.append(net);function calc(){const r=rt.value===''?null:rtSeconds(+rt.value);net.textContent=t('순기록','NET TIME')+' · '+(r!=null&&+v.value>r?(+v.value-r).toFixed(3):'—');}v.oninput=rt.oninput=calc;calc();content.append(btn(t('저장','SAVE'),()=>{const value=+v.value,r=rt.value===''?null:rtSeconds(+rt.value);if(!d.value||d.value>today()||!(Number.isFinite(value)&&value>0)||r!==null&&(!Number.isInteger(+rt.value)||r<0||r>=1||r>=value))return alert(t('날짜와 기록을 확인해주세요.','Check date and time.'));const next=marks.filter(z=>!(z.kind===k.value&&z.date===d.value)&&!(x&&z.kind===x.kind&&z.date===x.date));next.push({kind:k.value,date:d.value,metric:'time',value,reaction:r,netTime:r===null?null:+(value-r).toFixed(3),memo:memo.value});if(save({speedMarks:next})){editing=null;draw();}}));if(x)content.append(btn(t('취소','CANCEL'),()=>{editing=null;draw();}));for(const z of marks.filter(z=>z.metric==='time').sort((a,b)=>b.date.localeCompare(a.date))){const line=make('div');line.className='record-row';line.append(make('div',z.date+' · '+z.kind.toUpperCase()+' · '+Number(z.value).toFixed(3)),btn(t('수정','EDIT'),()=>{editing=z;draw();}),btn(t('삭제','DELETE'),()=>{if(confirm(t('수동 기록을 삭제할까요?','Delete manual record?'))&&save({speedMarks:marks.filter(q=>q.date!==z.date||q.kind!==z.kind)})){editing=null;draw();}}));content.append(line);}}
// 실제 1회 수행 기록과 기존 수동 1RM을 통합하여 날짜순으로 계산한다.
function weightRows(){const h=rmHistory(),out=[];for(const [key,rs] of Object.entries(h))for(const r of rs)if(r.source!=='auto'&&r.source!=='legacy'&&r.date&&Number(r.value)>0)out.push({...r,key,value:Number(r.value)});for(const w of workouts)if(singleRep315(w)&&Number(w.weight)>0&&w.date&&rmKey(w.exercise))out.push({key:rmKey(w.exercise),date:w.date,value:Number(w.weight),source:'workout'});return out.sort((a,b)=>a.date.localeCompare(b.date)||b.value-a.value);}
function drawWeight(){const all=weightRows(),keys=[...new Set([...Object.keys(rmHistory()),...workouts.filter(w=>w.category==='Weights').map(w=>rmKey(w.exercise)),...all.map(x=>x.key)])].filter(Boolean).sort();if(mode==='view'){const ex=make('select'),kind=make('select'),year=make('select'),result=make('div');for(const k of keys)ex.add(new Option(k,k));for(const k of ['PB','SB'])kind.add(new Option(k,k));for(const y of [...new Set([today().slice(0,4),...all.map(x=>x.date.slice(0,4))])].sort().reverse())year.add(new Option(y,y));ex.setAttribute('aria-label',t('운동','Exercise'));kind.setAttribute('aria-label',t('기록 종류','Record type'));year.setAttribute('aria-label',t('시즌','Season'));const filters=make('div');filters.className='archive-filters314';filters.append(ex,kind,year);content.append(filters,result);function show(){year.hidden=kind.value==='PB';let best=0;const scope=all.filter(x=>x.key===ex.value&&(kind.value==='PB'||x.date.startsWith(year.value+'-')));const r=scope.filter(x=>{if(x.value<=best)return false;best=x.value;return true;});result.replaceChildren();const current=rmAt(ex.value,today());if(current!=null)result.append(make('p',t('현재 1RM','Current 1RM')+' · '+current+' kg'));
const showHistory=()=>{const h=rmHistory()[ex.value]||[];if(!h.length)return;const details=make('details');details.className='archive-rm-history';details.append(make('summary',t('저장된 1RM 이력','Saved 1RM History')));for(const x of [...h].reverse())details.append(make('p',(x.source==='legacy'?t('날짜 미상','Unknown date'):x.date)+' · '+x.value+' kg · '+(x.source==='auto'?t('자동','Auto'):x.source==='legacy'?t('기존값','Legacy'):t('수동','Manual'))));result.append(details);};
if(!r.length){result.append(make('p',t('확인된 1RM 기록 없음','No verified 1RM records')));showHistory();return;}window.deltaArchiveChart(result,r,{unit:'kg',digits:2,direction:'higher',label:kind.value,total:scope.length});showHistory();}ex.onchange=kind.onchange=year.onchange=show;show();return;}
const x=weightEdit,n=field(t('운동명','Exercise'),'text',x?.key),d=field(t('달성 날짜','Date'),'date',x?.date||today()),v=field(t('실제 1RM (kg)','Actual 1RM (kg)'),'number',x?.value);v.type='text';v.inputMode='decimal';const dl=make('datalist');dl.id='recordWeightOptions394';for(const k of keys)dl.append(new Option(k,k));n.setAttribute('list',dl.id);content.append(dl,make('p',t('1회 수행한 추가 중량만 등록하세요.','Enter actual single-rep load; exclude body weight.')));function commit(h){try{saveRMHistory(h);renderAll();weightEdit=null;draw();}catch(e){alert(t('저장 실패','Save failed'));}}content.append(btn(t('저장','SAVE'),()=>{const k=rmKey(n.value);if(!k||!d.value||d.value>today()||!Number.isFinite(+v.value)||+v.value<=0)return alert(t('입력값을 확인해주세요.','Check values.'));const h=rmHistory();if((h[k]||[]).some(z=>z.date===d.value)&&!(x?.key===k&&x.date===d.value)&&!confirm(t('같은 날짜의 1RM을 교체할까요?','Replace 1RM on this date?')))return;if(x)h[x.key]=(h[x.key]||[]).filter(z=>z.date!==x.date);rmPut(h,k,d.value,+v.value,'manual');commit(h);}));if(x)content.append(btn(t('취소','CANCEL'),()=>{weightEdit=null;draw();}));for(const z of all.filter(z=>z.source!=='workout').reverse()){const row=make('div');row.className='record-row';row.append(make('div',z.key+' · '+z.date+' · '+z.value+' kg'),btn(t('수정','EDIT'),()=>{weightEdit=z;draw();}),btn(t('삭제','DELETE'),()=>{if(confirm(t('수동 1RM을 삭제할까요?','Delete manual 1RM?'))){const h=rmHistory();h[z.key]=(h[z.key]||[]).filter(q=>q.date!==z.date);commit(h);}}));content.append(row);}}
function refresh(){
 refreshHub();edit.textContent=t('프로필 수정','Edit Profile');view.textContent=t('데이터 보관함','View Archive');
 hamburger.setAttribute('aria-label',t('프로필 메뉴','Profile menu'));
 gear.setAttribute('aria-label',t('설정','Settings'));$('deltaGearLabel').textContent=t('설정','Settings');
 $('accountLogout').innerHTML='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 17l5-5-5-5m5 5H3m10-9h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></svg><span>'+t('로그아웃','Log Out')+'</span>';
 const weight=latestProfileWeight();
 if(summary){
   const fields=[[t('키','Height'),profile.height,'cm'],[t('몸무게','Weight'),weight,'kg']];
   summary.replaceChildren(...fields.map(([label,value,unit])=>{
     const item=make('span');
     const filled=value!==''&&value!=null;
     item.append(make('span',label),make('strong',filled?String(value):'—'));
     if(filled)item.append(make('small',unit));
     return item;
   }));
 }
 window.deltaIdentity.refresh();
 counts.replaceChildren(...window.deltaBestTiles().map(([v,k])=>{const d=make('div');d.append(make('strong',v),make('small',k));return d;}));
}
window.deltaProfileRefresh=refresh;
const old=renderAll;renderAll=function(...args){const r=old(...args);refresh();return r;};new MutationObserver(()=>{refresh();if(mode)draw();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});refresh();})();
