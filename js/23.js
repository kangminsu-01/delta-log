
$('calendarGrid').closest('.card').insertAdjacentHTML('beforebegin','<details id="meetHome" class="card race-details" translate="no"><summary id="meetCountdown"></summary><button type="button" id="meetNew" class="secondary-button"><span data-ko44="＋ 대회 등록" data-en44="＋ Add event">＋ Add event</span></button><div id="meetList"></div></details>');
// 3.9.4 대회 일정은 프로필에, 개별 라운드와 레인은 해당 시도에 저장한다.
const raceLog=(()=>{
 const t=dlText;
 const meets=()=>(profile.speedMeets||[]).filter(m=>m.participated!==false);
 const findMeet=id=>meets().find(m=>m.id===id);
 const stages=()=>({
   p1:t('연습 1','Practice 1'),p2:t('연습 2','Practice 2'),
   q1:t('예선 1','Qualification 1'),q2:t('예선 2','Qualification 2'),q3:t('예선 3','Qualification 3'),q4:t('예선 4','Qualification 4'),
   r32:t('32강','Round of 32'),r16:t('16강','Round of 16'),qf:t('8강','Quarterfinal'),
   sf:t('준결승','Semifinal'),bronze:t('3·4위전','Small final'),final:t('결승','Final')
 });
 const knockout=k=>['r32','r16','qf','sf','bronze','final'].includes(k);
 const kind=w=>officialSpeedRecord(w)?'official':'training';
 // 대회 전용 진입 화면: 기존 대회 ID와 시도 저장 구조를 그대로 사용한다.
 const chooser=document.createElement('dialog');
 chooser.id='competitionChooser'; chooser.setAttribute('translate','no');
 chooser.innerHTML='<h2 data-en44="Competition entry" data-ko44="대회 기록 입력"></h2><p data-en44="Select an event for this date, or register a new one." data-ko44="선택한 날짜의 대회를 선택하거나 새 대회를 등록해."></p><div id="competitionChoices"></div><button type="button" class="primary" id="competitionCreate" data-en44="Register new event" data-ko44="새 대회 등록"></button><button type="button" class="secondary-button" id="competitionClose" data-en44="Cancel" data-ko44="취소"></button>';
 document.body.append(chooser);
 const entry=document.createElement('div');entry.id='competitionEntry';entry.setAttribute('translate','no');
 entry.innerHTML='<label class="competition-toggle"><input type="checkbox" id="competitionCheck"><span data-en44="Competition" data-ko44="대회 기록"></span></label><div id="competitionSelected" hidden></div><button type="button" class="secondary-button" id="competitionChange" hidden data-en44="Change event" data-ko44="대회 변경"></button>';
 $('date').closest('label').after(entry);
 function chooseEvent(){
   const date=$('date').value;
   if(!date){alert(t('날짜를 먼저 선택해 줘.','Select a date first.'));syncForm();return;}

   const list=$('competitionChoices');list.replaceChildren();
   for(const m of meets().filter(m=>m.start<=date&&date<=m.end).sort((a,b)=>b.start.localeCompare(a.start))){
     const b=document.createElement('button');b.type='button';b.className='secondary-button';b.textContent=m.name+' · '+m.start+(m.start===m.end?'':' – '+m.end);
     b.onclick=()=>{activateEvent(m.id);chooser.close();syncForm();};list.append(b);
   }
   if(!list.children.length){const p=document.createElement('p');p.textContent=t('이 날짜에 등록된 대회가 없어.','No event registered for this date.');list.append(p);}
   chooser.showModal();
 }
 $('competitionCheck').onchange=()=>{if($('competitionCheck').checked)chooseEvent();else{$('meetChoice').value='';$('trainingLocation').value='';syncForm();}};
 $('competitionChange').onclick=chooseEvent;
 $('competitionCreate').onclick=()=>{chooser.close();editMeet();};
 $('competitionClose').onclick=()=>chooser.close();
 chooser.addEventListener('close',syncForm);
 // 대회 전용 입력: 기존 저장 형식은 유지하고 불필요한 선택지만 숨긴다.
 const phases={practice:['p1','p2'],qualification:['q1','q2','q3','q4'],finals:['r32','r16','qf','sf','bronze','final']};
 const phaseOf=r=>Object.keys(phases).find(k=>phases[k].includes(r));
 const timeBox=document.createElement('div');timeBox.id='competitionTimes';timeBox.hidden=true;
 timeBox.innerHTML=Object.keys(phases).map((k,i)=>`<label><span data-ko44="${['연습 시작 시각','예선 시작 시각','본선 시작 시각'][i]}" data-en44="${['Practice start','Qualification start','Finals start'][i]}"></span><input type="time" id="compTime_${k}"></label>`).join('');
 $('meetBar').after(timeBox);
 let timeContext='';
 function activateEvent(id){
   $('category').value='Speed';$('speedType').value='full';$('speedLoadMode').value='';
   $('category').dispatchEvent(new Event('change'));$('speedType').dispatchEvent(new Event('change'));$('speedLoadMode').dispatchEvent(new Event('change'));
   $('meetChoice').value=id;syncForm();
 }
 function syncTimes(event){
   const key=event?event.id+'|'+$('date').value:'';
   if(key!==timeContext){timeContext=key;for(const k of Object.keys(phases))$('compTime_'+k).value=event?(workouts.find(w=>w.meetId===event.id&&w.date===$('date').value&&phaseOf(w.round)===k&&w.roundStart)?.roundStart||''):'';}
   timeBox.hidden=!event;
 }
 function place(m){return [m.country,m.region,m.venue].filter(Boolean).join(' · ')||m.location||'';}
 function placeOptions(){
   for(const [key,id,list] of [['name','meetName','raceNames'],['country','meetCountry','raceCountries'],['region','meetRegion','raceRegions'],['venue','meetVenue','raceVenues']]){
     const items=meets().filter(m=>key==='region'?(!$('meetCountry').value||m.country===$('meetCountry').value):key==='venue'?((!$('meetCountry').value||m.country===$('meetCountry').value)&&(!$('meetRegion').value||m.region===$('meetRegion').value)):true);
     $(list).replaceChildren(...[...new Set(items.map(m=>m[key]||(key==='venue'?m.location:'')).filter(Boolean))].map(v=>new Option(v,v)));
   }
 }
 $('meetCountry').addEventListener('input',placeOptions);$('meetRegion').addEventListener('input',placeOptions);
 const full=()=>$('category').value==='Speed'&&$('speedType').value==='full';
 const basis=()=>'time';
 const pbName=k=>k==='official'?t('공식 PB','Official PB'):t('훈련 PB','Training PB');
 const seconds=n=>Number(n)>0?Number(n).toFixed(3)+' s':'—';
 function saveProfileFields(fields){
   const next={...profile,...fields};
   try{accountStore.setItem('trainingProfile',JSON.stringify(next));}
   catch{alert(t('저장 실패. 로그인과 저장 공간을 확인해 줘.','Check your login and available storage.'));return false;}
   profile=next;
   renderAll();
   return true;
 }
 function select(el,items,value){
   el.replaceChildren(...Object.entries(items).map(([k,v])=>new Option(v,k)));
   if(Object.hasOwn(items,value))el.value=value;
 }
 // 날짜별 PB 이력. 삭제·수정한 기록은 다음 집계에서 자동 반영한다.
 function measured(w,metric){
   if(w.failed||w.attemptCode||w.speedLoadMode||!(w.time>0&&!excludedTime(w)))return null;
   return metric==='net'?w.netTime:w.time;
 }
 let history=[];
 function recordEntries331(){
   const entries=(profile.speedMarks||[]).filter(x=>eligibleSpeedMark(x)&&x.date&&x.date<=today());
   for(const w of workouts){
     if(!isFull(w)||!w.date||w.date>today())continue;
     for(const metric of ['time','net']){
       const value=measured(w,metric);
       if(value>0)entries.push({date:w.date,kind:kind(w),metric,value,source:w.id});
     }
   }
   return entries;
 }
 function rebuild(){
   const entries=recordEntries331();
   entries.sort((a,b)=>a.date.localeCompare(b.date)||a.value-b.value);
   const best=new Map();
   history=entries.filter(x=>{
     const key=x.kind+x.metric;
     if(best.has(key)&&best.get(key)<=x.value)return false;
     best.set(key,x.value);
     return true;
   });
 }
 function bestAt(k,date,metric=basis()){
   return history.findLast(x=>x.kind===k&&x.metric===metric&&x.date<=date)?.value;
 }
 function rate(w,editing=false){
   const value=measured(w,basis());
   if(!(value>0))return '—';
   const candidates=['training','official'].map(k=>bestAt(k,w.date)).filter(v=>v>0);const best=candidates.length?Math.min(...candidates):null;
   if(!best)return editing?'—':'100.0%';
   return (100*best/value).toFixed(1)+'%';
 }
 function caption(w){
   if(!w.meetId)return '';
   return [stages()[w.round],w.lane,w.outcome].filter(Boolean).join(' · ');
 }
 let statisticsSeason331=today().slice(0,4),lastStatisticsPB331='';
 // Imported meets can have published times without any dated workouts.
 // Include these in bests only. Do not create training rows or change historical PB ratios.
 function statsEntries331(){
   const items=recordEntries331(),byMeet=new Map();
   for(const w of workouts)if(w.meetId){
     if(!byMeet.has(w.meetId))byMeet.set(w.meetId,[]);
     byMeet.get(w.meetId).push(w);
   }
   for(const meet of meets()){
     const hub=window.deltaAthleteLinkImport?.resultFor(meet);
     if(!hub||!validSpeedLimitDate(meet.start))continue;
     const end=meet.end||meet.start,rows=byMeet.get(meet.id)||[];
     const {resultDay}=meetDays315(meet,rows,hub);
     const known=d=>validSpeedLimitDate(d)&&d>=meet.start&&d<=end;
     const times=[];
     function add(value,date){
       value=Number(value);
       if(!Number.isFinite(value)||value<=0)return;
       times.push(value);
       const exact=known(date)?date:meet.start===end?meet.start:null;
       if((exact||end)>today())return;
       if(!exact&&withinStatsPeriod([{date:meet.start},{date:end}]).length!==2)return;
       items.push({date:exact||meet.start,value,kind:'official',metric:'time',
         ...(!exact?{until:end,target:resultDay}:{})});
     }
     const q=meet.qualificationDate||hub.qualificationDate;
     for(const [round,value] of Object.entries(hub.readings||{})){
       if(!/^q[1-4]$/.test(round)&&!knockout(round))continue;
       const local=rows.find(w=>w.round===round&&Number(w.time)===Number(value)&&!w.failed&&!w.attemptCode);
       const day=local?.date||hub.roundDates?.[round]||(/^q[1-4]$/.test(round)?q:meet.finalsDate||hub.finalsDate);
       add(value,day);
     }
     if(!Object.entries(hub.readings||{}).some(([r,v])=>/^q[1-4]$/.test(r)&&Number(v)===Number(hub.qualificationBest)))add(hub.qualificationBest,q);
     if(!times.includes(Number(hub.best)))add(hub.best,null);
   }
   return withinStatsPeriod(items);
 }
 function bestEntries331(entries,year){
   const best={trainingPB:null,trainingSB:null,officialPB:null,officialSB:null};
   for(const x of entries){
     const value=Number(x.value);
     if(x.metric!=='time'||!['training','official'].includes(x.kind)||!Number.isFinite(value)||value<=0)continue;
     for(const suffix of ['PB','SB']){
       if(suffix==='SB'&&(!x.date.startsWith(year+'-')||x.until&&!x.until.startsWith(year+'-')))continue;
       const key=x.kind+suffix,prev=best[key];
       if(!prev||value<prev.value||value===prev.value&&
          (prev.until&&!x.until||!!prev.until===!!x.until&&x.date<prev.date)){
         best[key]={value,date:x.date,until:x.until,target:x.target||x.date};
       }
     }
   }
   return best;
 }
 window.deltaPerformanceRecords331=(entries,year)=>Object.fromEntries(
   Object.entries(bestEntries331(entries,year)).map(([k,x])=>[k,x?.value??null]));
 function renderPBStats331(){
   const box=$('pbStats');if(!box)return;
   box.hidden=$('speedFilter').value!=='full'||!['','Speed'].includes($('summarySport').value);
   if(box.hidden)return;
   const limited=!!(period||customRange),items=statsEntries331(),years=[...new Set([today().slice(0,4),...items.map(x=>x.date.slice(0,4))])].filter(y=>/^\d{4}$/.test(y)).sort().reverse();
   if(!years.includes(statisticsSeason331))statisticsSeason331=years[0];
   const best=bestEntries331(items,statisticsSeason331);const signature=JSON.stringify([document.documentElement.lang,period,customRange,statisticsSeason331,years,best]);if(signature===lastStatisticsPB331)return;lastStatisticsPB331=signature;
   const head=document.createElement('div');head.className='pb-stat-heading331';
   const heading=document.createElement('h3');heading.textContent=limited?t('풀루트 기간 최고기록','Full-route period bests'):t('풀루트 최고기록','Full-route bests');
   const year=document.createElement('select');year.id='pbStatsSeason331';year.setAttribute('aria-label',t('시즌 선택','Season'));
   year.replaceChildren(...years.map(y=>new Option(y,y)));year.value=statisticsSeason331;year.onchange=()=>{statisticsSeason331=year.value;renderPBStats331();};head.append(heading);if(!limited)head.append(year);
   const grid=document.createElement('div');grid.className='pb-stat-tiles331';
   for(const [k,label] of limited?[['trainingPB',t('훈련 최고','Training best')],['officialPB',t('공식 최고','Official best')]]:[['trainingPB','TRAINING PB'],['trainingSB','TRAINING SB'],['officialPB','OFFICIAL PB'],['officialSB','OFFICIAL SB']]){
     const tile=document.createElement('div');tile.className='metric';tile.dataset.recordKind=k;
     const entry=best[k],name=document.createElement('small'),number=document.createElement('strong');
     name.textContent=label;number.textContent=seconds(entry?.value);tile.append(name);
     if(entry){
       const link=document.createElement('button'),day=document.createElement('small');
       link.type='button';link.className='pb-date-link';
       day.textContent=entry.date.replaceAll('-','/')+(entry.until?' – '+entry.until.replaceAll('-','/'):'');
       const action=entry.until?t('대회 기간 · 결과 보기','Event dates · View result'):t('날짜로 이동','Go to date');
       link.setAttribute('aria-label',[label,number.textContent,day.textContent,action].join(' · '));
       link.append(number,day);
       link.onclick=()=>{
         openPage('home');selectDate(entry.target);
         requestAnimationFrame(()=>$('dayOverview')?.scrollIntoView({block:'start',behavior:'instant'}));
       };
       tile.append(link);
     }else tile.append(number);
     grid.append(tile);
   }
   const caption=document.createElement('small');if(limited)grid.classList.add('selected-range');caption.textContent=limited?(customRange?customRange.join(' – '):t('최근 '+period+'일','Last '+period+' days')):t('PB · 역대 최고 / SB · 선택 연도 최고','PB · All-time best / SB · Selected season best');caption.className='pb-stat-caption331';box.replaceChildren(head,grid,caption);
 }
 function stats(){renderPBStats331();
   const box=$('raceStats');
   box.hidden=!!$('summarySport').value&&$('summarySport').value!=='Speed';
   const year=$('meetYear'),type=$('meetFilter');
   const years=[...new Set(meets().map(m=>m.start.slice(0,4)))].sort().reverse();
   const types=[...new Set(meets().map(m=>m.type).filter(Boolean))];
   select(year,{'':t('전체 연도','All years'),...Object.fromEntries(years.map(y=>[y,y]))},year.value);
   select(type,{'':t('전체 분류','All categories'),...Object.fromEntries(types.map(y=>[y,y]))},type.value);
   const list=meets().filter(m=>(!year.value||m.start.startsWith(year.value))&&(!type.value||type.value===m.type));
   const ids=new Set(list.map(m=>m.id));
   const races=workouts.filter(w=>ids.has(w.meetId)&&knockout(w.round)&&['W','L'].includes(w.outcome));
   const ranked=list.map(m=>Number(m.rank)||window.deltaAthleteLinkImport?.resultFor(m)?.rank).filter(n=>n>0);
   const wins=races.filter(w=>w.outcome==='W').length;
   const average=ranked.length?(ranked.reduce((n,r)=>n+r,0)/ranked.length).toFixed(1):'—';
   const medals=[1,2,3].map(n=>ranked.filter(r=>r===n).length);
   $('raceNumbers').textContent=t('평균 순위 ','Avg rank ')+average+' · '+t('승률 ','Win rate ')+(races.length?(wins*100/races.length).toFixed(1)+'%':'—')+' ('+wins+'/'+races.length+')';
   $('medals').textContent=t('금 · 은 · 동  ','Gold · Silver · Bronze  ')+medals.join(' / ');
   $('raceResults').replaceChildren();
   for(const m of list.sort((a,b)=>b.start.localeCompare(a.start)))meetDetail(m,$('raceResults'));
 }
 function meetDetail(m,parent,inline=false){
   const d=document.createElement(inline?'div':'details'),h=document.createElement('summary');
   d.className='meet315';d.setAttribute('translate','no');
   const attempts=workouts.filter(w=>w.meetId===m.id).sort((a,b)=>a.date.localeCompare(b.date)||Object.keys(stages()).indexOf(a.round)-Object.keys(stages()).indexOf(b.round));
   const hub=window.deltaAthleteLinkImport?.resultFor(m);
   const rank=Number(m.rank)||hub?.rank,qual=Number(m.qualificationRank)||hub?.qualificationRank;
   const days=meetDays315(m,attempts,hub);
   const day=parent.id==='raceDay'?competitionCalendarResult(m,selectedDate,attempts,hub):null;
   const label=day?day.label:rank?'#'+rank:qual?'Q#'+qual:'';
   h.textContent=[m.shortName||m.name,label,day?.best?seconds(day.best):!day&&hub?.best?seconds(hub.best):''].filter(Boolean).join(' · ');
   if(!inline)d.append(h);parent.append(d);
   function buildDetails(){
    if(!inline&&(!d.open||d.children.length>1))return;
    const make=(parent,tag,cls,text)=>{
     const el=document.createElement(tag);el.className=cls;
     if(text!=null)el.textContent=text;
     parent.append(el);return el;
    };
    const date=v=>v?.replaceAll('-','.')||'';
    const result=n=>n?n+t('위',''):'—';
    const clock=v=>Number(v)>0?seconds(v):v||'—';
    if(!inline){
    const title=make(d,'div','meet-title315');
    make(title,'strong','',m.name);
    if(m.hubEventId)make(title,'small','',m.hubLocallyEdited?t('개인 수정됨','Personal edit'):'DELTA HUB');
    make(d,'p','meet-info315',[date(m.start)+(m.end!==m.start?' – '+date(m.end):''),place(m),m.participants?m.participants+t('명',' athletes'):''].filter(Boolean).join(' · '));
    }
    if(days.uncertain&&m.hubEventId)make(d,'p','meet-info315',t('경기일 미확인 · 달력에는 시작일에 순위를 표시해.','Race date unknown · rank shown on the start date.'));
    if(m.start!==m.end&&(days.q||days.f)){
     const list=make(d,'div','meet-days315');
     for(const day of [...new Set([m.start,days.q,days.f,m.end].filter(Boolean))].sort()){
      const chip=make(list,'div',day===days.resultDay?'race-day315':'');
      make(chip,'b','',date(day).slice(5));
      const labels=[];
      if(day===days.q)labels.push(t('예선','Qual.')+(qual?' '+result(qual):''));
      if(day===days.resultDay&&rank)labels.push(t('최종 ','Final ')+result(rank));
      else if(day===days.f)labels.push(t('본선','Finals'));
      make(chip,'span','',labels.join(' · ')||(day===m.end?t('대회 종료','End'):t('대회 시작','Start')));
     }
    }
    const official=attempts.filter(w=>kind(w)==='official'),valid=official.filter(w=>measured(w,'time')!==null);
    const best=hub?.best||(valid.length?Math.min(...valid.map(w=>w.time)):null);
    const stats=make(d,'div','meet-stats315');
    for(const [key,value] of [[t('최종 순위','Overall'),result(rank)],[t('예선 순위','Qualification'),result(qual)],[t('최고 기록','Best'),clock(best)]]){
     const cell=make(stats,'div','');make(cell,'span','',key);make(cell,'strong','',value);
    }
    const all=attempts.slice(),saved=new Set(attempts.map(w=>w.round));
    for(const [round,v] of Object.entries(hub?.readings||{})){
     if(v!=null&&!saved.has(round))all.push({round,time:v,date:knockout(round)?days.f:days.q});
    }
    const sequence=Object.keys(stages());
    all.sort((a,b)=>sequence.indexOf(a.round)-sequence.indexOf(b.round));
    const isQ=w=>/^q[1-4]$/.test(w.round);
    const groups=[[t('예선','Qualification'),days.q,qual,all.filter(isQ)],[t('본선','Finals'),days.f,rank,all.filter(w=>knockout(w.round))],[t('연습','Practice'),null,null,all.filter(w=>!isQ(w)&&!knockout(w.round))]];
    for(const [name,when,position,rows] of groups){
     if(!rows.length&&!position)continue;
     const section=make(d,'details','meet-phase315'),head=make(section,'summary','');
     make(head,'strong','',name);make(head,'span','',date(when));make(head,'b','',position?result(position):'');
     if(!rows.length)make(section,'p','meet-info315',t('시도별 기록 미확인','No attempt details available'));
     const times=rows.filter(w=>!w.attemptCode&&!w.failed&&w.time>0).map(w=>Number(w.time));
     for(const w of rows){
      const card=make(section,w.id?'button':'div','meet-attempt315');
      if(w.id){card.type='button';card.onclick=()=>window.dlEditCompetition(m.id,w.date);}
      const pair=hub?.pairs?.[w.round],lane=w.lane||pair?.lane;
      const opp=w.opponents?.length?w.opponents:pair?.opponents||[];
      const stage=isQ(w)?t('시도 ','Attempt ')+w.round.slice(1):stages()[w.round]||w.round;
      make(card,'span','meet-heat315',[stage,w.date&&w.date!==when?date(w.date):'',w.roundStart,w.outcome].filter(Boolean).join(' · '));
      function line(lane,who,time,best){
       const r=make(card,'span','meet-player315');
       make(r,'small','',window.deltaCompetitionRoute.normalize(lane)||'—');
       make(r,'span','',who);make(r,'b',best?'meet-best315':'',(best?'BEST  ':'')+clock(time));
      }
      line(lane,t('나','Me'),w.attemptCode||(w.failed?'F':w.time),!w.attemptCode&&!w.failed&&Number(w.time)===Math.min(...times));
      for(const a of opp)line(a.lane,a.name||t('상대 선수','Opponent'),a.attemptCode||a.time,false);
      if(!opp.length&&(isQ(w)||knockout(w.round)))make(card,'span','meet-extra315',t('상대 선수 미확인','Opponent unavailable'));
      const extra=[w.reaction!=null?'RT '+seconds(w.reaction):'',w.netTime>0?'NET '+seconds(w.netTime):'',w.memo].filter(Boolean);
      if(extra.length)make(card,'span','meet-extra315',extra.join(' · '));
     }
    }
    if(m.memo)make(d,'p','meet-info315',m.memo);
    if(inline)return;
    const edit=make(d,'button','secondary-button meet-edit315',t('대회 수정','Edit event'));
    edit.type='button';edit.onclick=()=>window.dlEditCompetition(m.id,parent.id==='raceDay'?selectedDate:null);
    window.dlAthletes?.eventResults(m,d);
   }
   if(inline)buildDetails();else d.addEventListener('toggle',buildDetails);
 }
 // 기존 대회 일정 편집도 팝업 대신 일반 페이지로 표시한다.
 const oldMeetDialog=$('meetDialog'), meetPage=document.createElement('section');
 meetPage.id='meetDialog';meetPage.className='page';oldMeetDialog.id='retiredMeetDialog';
 const meetCard=document.createElement('div');meetCard.className='card';meetPage.append(meetCard);
 while(oldMeetDialog.firstChild)meetCard.append(oldMeetDialog.firstChild);
 $('entryPage').after(meetPage);oldMeetDialog.remove();
 let meetOrigin='home';
 meetPage.showModal=()=>{meetOrigin=document.querySelector('.page.active')?.id||'home';openPage(meetPage.id);};
 meetPage.close=()=>{openPage(meetOrigin);meetPage.dispatchEvent(new Event('close'));};
 const meetBack=document.createElement('button');meetBack.type='button';meetBack.className='secondary-button';meetBack.textContent='‹ '+t('뒤로','Back');meetBack.onclick=()=>meetPage.close();meetCard.prepend(meetBack);
 let editingMeet=null;
 function editMeet(m){
   editingMeet=m?.id||null;
   const date=$('entryPage').classList.contains('active')?$('date').value:selectedDate;
   $('meetName').value=m?.name||'';
   $('meetStart').value=m?.start||date||today();
   $('meetEnd').value=m?.end||$('meetStart').value;
   $('meetType').value=m?.type||'';
   $('meetCountry').value=m?.country||'';$('meetRegion').value=m?.region||'';$('meetVenue').value=m?.venue||m?.location||'';placeOptions();
   $('meetRank').value=m?.rank||'';
   $('meetDelete').hidden=!m;
   $('meetDialog').showModal();
 }
 $('meetStart').onchange=()=>{if($('meetEnd').value<$('meetStart').value||!editingMeet)$('meetEnd').value=$('meetStart').value;};
 $('meetForm').onsubmit=e=>{
   e.preventDefault();
   const m={...meets().find(x=>x.id===editingMeet),id:editingMeet||newWeightId(),name:$('meetName').value.trim(),start:$('meetStart').value,end:$('meetEnd').value,type:$('meetType').value.trim(),country:$('meetCountry').value.trim(),region:$('meetRegion').value.trim(),venue:$('meetVenue').value.trim(),location:[$('meetCountry').value,$('meetRegion').value,$('meetVenue').value].map(x=>x.trim()).filter(Boolean).join(' · '),rank:Number($('meetRank').value)||null};
   if(!m.name||m.start>m.end)return alert(t('대회명과 날짜를 확인해 줘.','Check the event name and dates.'));
   if(workouts.some(w=>w.meetId===m.id&&(w.date<m.start||w.date>m.end)))return alert(t('기존 대회 기록 날짜를 포함해 줘.','Include the dates of existing attempts.'));
   if(saveProfileFields({speedMeets:[...(profile.speedMeets||[]).filter(x=>x.id!==m.id),m]})){
     openPage('home');
   }
 };
 $('meetDelete').onclick=()=>{
   if(workouts.some(w=>w.meetId===editingMeet))return alert(t('연결된 시도를 먼저 수정해 줘.','Reassign linked attempts first.'));
   if(confirm(t('대회 일정을 삭제할까?','Delete this event?'))&&saveProfileFields({speedMeets:(profile.speedMeets||[]).filter(m=>m.id!==editingMeet)}))$('meetDialog').close();
 };
 $('meetCancel').onclick=()=>$('meetDialog').close();
 $('meetDialog').addEventListener('close',syncForm);
 $('meetHome').style.display='none';$('meetNew').onclick=$('raceNew').onclick=()=>editMeet();
 $('meetYear').onchange=$('meetFilter').onchange=stats;
 function calendar(){
   const list=meets().filter(m=>m.end>=today()).sort((a,b)=>a.start.localeCompare(b.start));
   const m=list[0],days=m?Math.round((Date.parse(m.start)-Date.parse(today()))/86400000):0;
   $('meetCountdown').textContent=m?(days>0?'D−'+days:days===0?'D-DAY':t('진행 중','In progress'))+' · '+m.name:t('대회 일정','Competitions');
   $('meetList').replaceChildren();
   for(const item of [...meets()].sort((a,b)=>b.start.localeCompare(a.start)))meetDetail(item,$('meetList'));
   for(const day of document.querySelectorAll('#calendarGrid .day')){
     const date=day.getAttribute('onclick')?.match(/\d{4}-\d{2}-\d{2}/)?.[0];
     const names=meets().filter(m=>m.start<=date&&date<=m.end).map(m=>m.name);
     day.classList.toggle('meet-day',names.length>0);
     day.title=names.join(' · ');
   }
   const todayEvents=meets().filter(m=>m.start<=selectedDate&&selectedDate<=m.end);
   $('raceDay').replaceChildren();
   for(const item of todayEvents)meetDetail(item,$('raceDay'));
 }


 // 첫 시도와 추가 시도 모두 같은 네 칸과 대회 선택지를 사용한다.
 function makeFields(row,first=false){
   const grid=first?$('timeRow'):row.querySelector('.row');
   grid.classList.add('race-grid');
   const rateBox=document.createElement('label');
   rateBox.className='race-percent';
   rateBox.innerHTML='%<output>—</output>';
   grid.append(rateBox);
   const controls=document.createElement('div');
   controls.className='race-round';
   controls.innerHTML='<select data-race="round"></select><select data-race="lane"></select><select data-race="outcome"></select>';
   if(first)for(const el of controls.children)el.id='race'+el.dataset.race;
   grid.before(controls);
   const prev=first?null:row.previousElementSibling||$('timeFields');
   const previous=prev?.querySelector('[data-race=round]')?.value;
   const keys=Object.keys(stages());
   const next=keys[keys.indexOf(previous)+1]||'p1';
   select(controls.children[0],stages(),next);
   const lastLane=prev?.querySelector('[data-race=lane]')?.value;
   select(controls.children[1],{A:'A',B:'B'},lastLane==='A'?'B':'A');
   select(controls.children[2],{'':'—',W:'W',L:'L'},'');
   for(const [i,el] of [...grid.querySelectorAll('input')].entries()){
     const label=el.parentElement;
     const short=document.createElement('span');
     short.className='race-abbr';
     short.textContent=['TIME','RT','NET TIME'][i];
     label.prepend(short);
     el.setAttribute('aria-label',['Time (s)','RT (0.01 s)','Net time (s)'][i]);
   }
 }
 function rows(){return [$('timeFields'),...$('queuedSpeed').children];}
 function meta(row){
   const get=k=>row.querySelector('[data-race='+k+']').value;
   if(!$('meetChoice').value)return {};
   return {meetId:$('meetChoice').value,round:get('round'),lane:get('lane'),outcome:knockout(get('round'))?get('outcome'):'',roundStart:$('compTime_'+phaseOf(get('round')))?.value||null};
 }
 function preview(){
   if(!full())return;
   for(const row of rows()){
     const fields=row.querySelector('.race-grid');
     if(!fields)continue;
     const [time,rt]=fields.querySelectorAll('input');
     const raw=speedValue(time.value),reaction=rt.value.trim()?rtSeconds(Number(rt.value)):null;
     const w={...meta(row),category:'Speed',speedType:$('speedType').value,date:$('date').value,time:raw,netTime:reaction!=null&&reaction>=0?raw-reaction:null,speedLoadMode:loadMode()};
     const out=fields.querySelector('output');
     out.textContent=rate(w,true);
     out.title=pbName(kind(w))+' · '+seconds(bestAt(kind(w),w.date));
   }
 }
 function syncForm(){
   const active=full();
   $('workoutForm').classList.toggle('full44',active);
   $('meetBar').hidden=!active;
   const event=findMeet($('meetChoice').value);
   entry.hidden=true;
   $('workoutForm').classList.toggle('competition-mode',!!event);syncTimes(event);
   if(event){$('trainingLocation').value=place(event);}
   $('meetBar').hidden=!active||!!event;
   $('competitionCheck').checked=!!event;
   $('competitionSelected').hidden=!event;
   $('competitionChange').hidden=!event;
   $('competitionSelected').textContent=event?event.name+' · '+event.start+(event.start===event.end?'':' – '+event.end):'';
   entry.classList.toggle('competition-active',!!event);
   for(const row of rows()){
     const controls=row.querySelector('.race-round');
     if(!controls)continue;
     controls.hidden=!active||!$('meetChoice').value;
     controls.children[2].hidden=!knockout(controls.children[0].value);
     for(const [i,el] of [...controls.children].entries())el.setAttribute('aria-label',[t('라운드','Round'),t('레인','Lane'),t('승패','Outcome')][i]);
     const inputs=row.querySelectorAll('.race-grid input');
     inputs[0].placeholder=active?'5.450':'5.450 / F / N / S';
     inputs[2].placeholder=active?'—':t('자동 계산','Auto-calculated');
   }
   $('basisNote').textContent=t('수행률 기준 · ','PB basis · ')+(basis()==='net'?'NET TIME':'TIME');
   preview();
 }
 function loadAttempt(w){
   $('meetChoice').value=w?.meetId||'';
   $('raceround').value=w?.round||'p1';
   $('racelane').value=w?.lane||'A';
   $('raceoutcome').value=w?.outcome||'';
   timeContext='';syncForm();
 }
 function assign(batch){
   const id=$('meetChoice').value;
   if(!id)return true;
   const m=findMeet(id),date=$('date').value;
   if(!m||date<m.start||date>m.end||loadMode()){
     alert(t('대회 기간 내 날짜와 일반 스피드 모드를 선택해 줘.','Use a date within the event and normal speed mode.'));
     return false;
   }
   const inputs=rows();
   batch.forEach((w,i)=>Object.assign(w,meta(inputs[i]),{rpe:null,sessionNumber:'1',sessionPeriod:'Morning'}));
   return true;
 }
 function showPB(){
   const box=$('pbList');
   box.replaceChildren();
   for(const k of ['training','official']){
     const d=document.createElement('details'),h=document.createElement('summary');
     h.textContent=pbName(k)+' · '+seconds(bestAt(k,today()));
     d.append(h);
     const data=history.filter(x=>x.kind===k&&x.metric===basis()&&x.source);
     const manual=(profile.speedMarks||[]).filter(x=>x.kind===k&&x.metric===basis());
     for(const x of [...data,...manual].sort((a,b)=>b.date.localeCompare(a.date))){
       const line=document.createElement('div');
       line.className='mark-row';
       line.textContent=x.date+' · '+seconds(x.value)+(x.reaction!=null?' ('+Math.round(x.reaction*100)+')':'')+(x.netTime!=null?' · NET '+seconds(x.netTime):'');
       if(!x.source){
         const del=document.createElement('button');
         del.type='button';del.className='secondary-button';del.textContent=t('삭제','Delete');
         del.onclick=()=>{if(confirm(t('직접 등록한 PB를 삭제할까?','Remove this manual PB?')))saveProfileFields({speedMarks:profile.speedMarks.filter(y=>y!==x&&!(x.reaction!=null&&y.date===x.date&&y.kind===x.kind&&y.reaction===x.reaction))});};
         line.append(del);
       }
       d.append(line);
     }
     box.append(d);
   }
   $('speedBasis').value=basis();
   $('markDate').value ||= today();

 }
 $('speedBasis').onchange=()=>{if(!saveProfileFields({speedBasis:$('speedBasis').value}))$('speedBasis').value=basis();};
 $('markSave').onclick=()=>{
   const value=Number($('markValue').value),date=$('markDate').value,k=$('markKind').value;
   if(!(Number.isFinite(value)&&value>0)||!date||date>today())return alert(t('날짜와 양수 기록을 확인해 줘.','Check the date and a positive time.'));
   const raw=$('markReaction').value, rt=raw===''?null:Number(raw)/100; if(rt!==null&&(!Number.isInteger(Number(raw))||rt<0||rt>=1||rt>=value))return alert('Check reaction time'); const marks=(profile.speedMarks||[]).filter(x=>x.date!==date||x.kind!==k); const net=rt===null?null:Number((value-rt).toFixed(3)); marks.push({kind:k,metric:'time',value,date,reaction:rt,netTime:net}); if(net!==null)marks.push({kind:k,metric:'net',value:net,date,reaction:rt,time:value}); if(saveProfileFields({speedMarks:marks})){ $('markValue').value='';$('markReaction').value='';$('markNet').value=''; }
 };
 function refresh(){
   rebuild();
   for(const x of document.querySelectorAll('[data-en44]'))x.textContent=t(x.dataset.ko44,x.dataset.en44);
   const options={'':t('일반 훈련','Training')};
   for(const m of [...meets()].sort((a,b)=>b.start.localeCompare(a.start)))options[m.id]=m.start+' · '+m.name;
   select($('meetChoice'),options,$('meetChoice').value);
   $('raceTypes').replaceChildren(...[...new Set(meets().map(m=>m.type).filter(Boolean))].map(v=>new Option(v,v)));
   for(const row of rows()){
     const stage=row.querySelector('[data-race=round]');
     if(stage)select(stage,stages(),stage.value);
   }
   showPB();calendar();stats();syncForm();
 }
 makeFields($('timeFields'),true);
 $('workoutForm').addEventListener('input',preview);
 $('workoutForm').addEventListener('change',syncForm);
 $('addSpeedAttempt').addEventListener('click',syncForm);
 new MutationObserver(()=>{refresh();renderRecent();renderCalendar();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 return {refresh,assign,loadAttempt,makeFields,syncForm,calendar,stats,caption,rate,findMeet,rebuild,meetDetail};
})();
window.race44=raceLog;
raceLog.refresh();
renderAll();

