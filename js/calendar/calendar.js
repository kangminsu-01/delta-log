// 캘린더 기본 렌더링 및 날짜 이동 (기존 동작 유지)
/* ========================================
   25. Calendar
======================================== */
// 캘린더 월 이동
// 기존 화살표와 통계 화살표가 같은 선택 날짜 및 기간을 이동한다.
function changeMonth(n){setCalendarAnchor(calendarShift(selectedDate,calendarPeriod,n));}
function selectDate(d){setCalendarAnchor(d);}
function addSelectedDate() {
    if (editingId && !confirm('Discard current edits?'))
        return;
    resetForm(selectedDate);
    syncSleep();
    openPage('entryPage');
}
function goToday(){setCalendarAnchor(today());}

// 대회 날짜별 순위 표기. 기록되지 않은 순위를 추측하지 않는다.
function meetDays315(event,attempts,hub){
 const inRange=d=>d>=event.start&&d<=event.end?d:null;
 const latest=matches=>attempts.filter(w=>matches.test(String(w.round||''))).map(w=>w.date).filter(d=>d>=event.start&&d<=event.end).sort().at(-1);
 const q=inRange(event.qualificationDate)||latest(/^q[1-4]$/i)||inRange(hub?.qualificationDate);
 const f=inRange(event.finalsDate)||latest(/^(r32|r16|qf|sf|bronze|final)$/i)||inRange(hub?.finalsDate);
 const single=event.start===event.end;
 return {q:q||(single?event.start:null),f:f||(single?event.start:null),resultDay:f||q||event.start,uncertain:!single&&!f&&!q};
}
function competitionCalendarResult(event,date,rows,hub){
 const {q,f,resultDay}=meetDays315(event,rows.filter(w=>w.meetId===event.id),hub);
 const rank=v=>Number.isInteger(Number(v))&&Number(v)>0?Number(v):null;
 const overall=rank(event.rank)||hub?.rank;
 if(event.hubEventId){
  const qual=rank(event.qualificationRank)||hub?.qualificationRank;
  if(date===resultDay){
   const label=overall?'#'+overall:qual&&(!q||q===date)?'Q#'+qual:'';
   return {label,best:hub?.best};
  }
  if(date===q)return {label:qual?'Q#'+qual:'',best:hub?.qualificationBest};
  return {};
 }
 const nameKey=v=>String(v||'').normalize('NFC').trim().replace(/\s+/g,' ').toUpperCase();
 const ownNames=[profile.name,profile.englishName].map(nameKey).filter(Boolean);
 const own=(event.results||[]).filter(r=>[r.name,r.englishName].map(nameKey).some(n=>n&&ownNames.includes(n)));
 const qual=rank(event.qualificationRank)||(own.length===1?rank(own[0].qualificationRank):null);
 if((event.start===event.end&&date===event.start)||f===date)return {label:overall?'#'+overall:''};
 if(q===date)return {label:qual?'Q#'+qual:''};
 return {};
}
// 캘린더 날짜별 기록 표시
function renderCalendar() {
 const anchor=calendarDate(selectedDate),y=anchor.getFullYear(),m=anchor.getMonth(),range=calendarBounds();
 // 기존에 별도 변경된 currentMonth 역시 선택 날짜에 일치시킨다.
 currentMonth=new Date(y,m,1,12);
 const ko=document.documentElement.lang==='ko',grid=$('calendarGrid');
 grid.dataset.period=calendarPeriod;grid.dataset.mode=calendarMode;
 $('monthTitle').textContent=calendarPeriod==='month'?anchor.toLocaleDateString(ko?'ko-KR':'en-US',{month:'long',year:'numeric'}):calendarRangeLabel();
 const events=(profile.speedMeets||[]).filter(e=>e.participated!==false);
 const byDate=new Map();
 // 동일 세션과 종목의 시도는 한 아이콘, 다른 세션은 같은 종목도 따로 표시한다.
 for(const w of [...workouts].reverse()){if(w.meetId)continue;if(!byDate.has(w.date))byDate.set(w.date,new Map());const session=String(w.sessionNumber||'unassigned'),sessions=byDate.get(w.date);if(!sessions.has(session))sessions.set(session,new Set());sessions.get(session).add(w.category);}
 const iconPaths={Speed:'speed',Weights:'weights',Running:'running',Sprint:'sprint',Plyometrics:'plyometrics',Bouldering:'bouldering'};
 const categoryMarks=d=>{const icons=[...(byDate.get(d)||[])].sort(([a],[b])=>a.localeCompare(b,undefined,{numeric:true})).flatMap(([session,categories])=>[...categories].map(c=>'<span class="calendar-training-icon" data-session="'+esc(session)+'" title="'+esc((ko?'세션 ':'Session ')+session+' · '+c)+'">'+(iconPaths[c]?'<img src="./assets/category-'+iconPaths[c]+'.png" alt="">':'…')+'</span>'));
  const compact=calendarPeriod==='month'||calendarPeriod==='week';
  return '<span class="calendar-icon-grid">'+(compact?icons.slice(0,4):icons).join('')+(compact&&icons.length>4?'<span class="calendar-icon-overflow">+'+(icons.length-4)+'</span>':'')+'</span>';};

 const weekdays=weekLabels315(ko);
 const marks=d=>{
  if(calendarMode!=='training')return sleepRecords[d]?sleepBadge(sleepRecords[d],calendarMode):'';
  const competitions=events.filter(e=>e.start<=d&&d<=e.end);
  return competitions.map(e=>{
   const hub=window.deltaAthleteLinkImport?.resultFor(e);
   const {label:rank,best}=competitionCalendarResult(e,d,workouts,hub);
   return '<span class="calendar-comp-name">'+esc(e.shortName||e.name||'Comp')+'</span>'+
    (rank?'<span class="calendar-comp-rank">'+esc(rank)+'</span>':'')+
    (best>0?'<span class="calendar-comp-rank calendar-comp-time">'+Number(best).toFixed(2)+'</span>':'');
  }).join('')+
  categoryMarks(d);
 };
 const individual=(date,label)=>`<button type="button" class="day ${date===today()?'today ':''}${date===selectedDate?'selected':''}" aria-label="${date}" onclick="selectDate('${date}')"><span class="calendar-day-number">${esc(String(label))}</span><small>${marks(date)}</small></button>`;
 const monthDays=month=>new Date(y,month+1,0).getDate();
 const weekHeader=()=>weekdays.map(d=>'<div class="weekday">'+d+'</div>').join('');
 let h='';
 if(calendarPeriod==='year'){
  // 12개 월의 실제 날짜를 축소 표시하고, 월을 누르면 월간으로 진입한다.
  for(let month=0;month<12;month++){
   const first=new Date(y,month,1,12),date=dateString(first),title=first.toLocaleDateString(ko?'ko-KR':'en-US',{month:'short'});
   h+=`<button type="button" class="calendar-mini-month${month===m?' current':''}" aria-label="${esc(first.toLocaleDateString(ko?'ko-KR':'en-US',{year:'numeric',month:'long'}))}" onclick="setCalendarAnchor('${date}','month')"><strong>${esc(title)}</strong><span class="calendar-mini-grid">`+weekdays.map(d=>'<span class="mini-weekday">'+esc(ko?d:d[0])+'</span>').join('')+'<span></span>'.repeat(weekIndex315(first.getDay()));
   for(let i=1;i<=monthDays(month);i++){const d=dateString(new Date(y,month,i,12)),has=calendarMode==='training'?byDate.has(d)||events.some(e=>e.start<=d&&d<=e.end):dailyValue(sleepRecords[d],calendarMode)!=null;
    h+='<span class="mini-day'+(has?' has-record':'')+(d===today()?' today':'')+(d===selectedDate?' selected':'')+'">'+i+'</span>';}
   h+='</span></button>';
  }
 }else if(calendarPeriod==='day'){
  h=individual(selectedDate,anchor.toLocaleDateString(ko?'ko-KR':'en-US',{weekday:'long',day:'numeric',month:'short'}));
 }else if(calendarPeriod==='week'){
  h=weekHeader();for(let i=0;i<7;i++){const d=calendarShift(range.start,'day',i);h+=individual(d,calendarDate(d).getDate());}
 }else{
  h=weekHeader()+'<div></div>'.repeat(weekIndex315(new Date(y,m,1).getDay()));
  for(let i=1;i<=monthDays(m);i++)h+=individual(dateString(new Date(y,m,i,12)),i);
 }
 grid.innerHTML=h;
 $('sleepLegend').innerHTML=calendarPeriod==='year'?(ko?(calendarMode==='training'?'● 기록이 있는 날짜':'● 선택한 기록이 있는 날짜'):(calendarMode==='training'?'● Days with records':'● Days with selected records')):['training','weight'].includes(calendarMode)?'':(calendarMode==='fatigue'||calendarMode==='stress'?['1–3','4–6','7–8','9–10']:calendarMode==='score'?['90–100','80–89','70–79','0–69']:['8h or more','7–<8h','6–<7h','<6h']).map((t,i)=>'<span class="sleep-tone tone-'+i+'">'+t+'</span>').join('');
 $('selectedDateTitle').textContent=selectedDate;
 refreshHomeCalendarChrome();
 window.deltaRenderHomePeriod?.();
 const el=$('dailyWorkouts'),r=sleepRecords[selectedDate],list=workouts.filter(w=>w.date===selectedDate);
 el.innerHTML=`<p>Sleep score: ${r?sleepBadge(r,'score'):'--'} · Sleep duration: ${r?sleepBadge(r,'sleep'):'--'}</p>`;
 if(calendarMode!=='training')return;
 for(const session of ['1','2','3','4','unassigned']){
 const sessionItems=list.filter(w=>String(w.sessionNumber||'unassigned')===session); if(!sessionItems.length)continue;
 const section=document.createElement('details'), title=document.createElement('summary'), sessionBody=document.createElement('div'); section.open=true; title.textContent=session==='unassigned'?'Unassigned session':`Session ${session} · ${[...new Set(sessionItems.map(w=>w.sessionPeriod).filter(Boolean))].join(' / ')}`; section.append(title,sessionBody);el.append(section);
 const listForSession=sessionItems;
 for(const [name,items] of [['FULL RUN',listForSession.filter(w=>w.category==='Speed'&&typeOf(w)==='full')],['PART',listForSession.filter(w=>w.category==='Speed'&&typeOf(w)==='partial')],['TEMPO RUN',listForSession.filter(w=>w.category==='Speed'&&typeOf(w)==='tempo')],['Unclassified',listForSession.filter(w=>w.category==='Speed'&&typeOf(w)==='unknown')],['Weights',listForSession.filter(w=>w.category==='Weights')],['Running',listForSession.filter(w=>w.category==='Running')],['Sprint',listForSession.filter(w=>w.category==='Sprint')],['Other',listForSession.filter(w=>!['Speed','Weights','Running','Sprint'].includes(w.category))]]){
 if(!items.length)continue; const d=document.createElement('details'),head=document.createElement('summary'),body=document.createElement('div');head.textContent=`${name} · ${items.length} records`;d.append(head,body);sessionBody.append(d);if(name==='Weights'){for(const [role,label] of [['main','Main'],['accessory','Accessory'],['unknown','Unclassified']]){const subset=items.filter(w=>(['main','accessory'].includes(w.weightRole)?w.weightRole:'unknown')===role);if(!subset.length)continue;const heading=document.createElement('h3');heading.textContent=label;heading.className='weight-role-heading';body.append(heading);const groups=new Map();for(const w of subset){const key=w.exercise.trim().replace(/\s+/g,' ').toUpperCase();if(!groups.has(key))groups.set(key,[]);groups.get(key).push(w);}for(const [key,records] of groups){const sub=document.createElement('details'),title=document.createElement('summary'),content=document.createElement('div');title.textContent=`${key} · ${records.reduce((n,w)=>n+Number(w.sets||0),0)} sets`;sub.append(title,content);body.append(sub);renderWorkouts(records,content);}}}else renderWorkouts(items,body);
 }
 }
 if(!list.length)el.insertAdjacentHTML('beforeend','<p>No workouts recorded.</p>');
}

