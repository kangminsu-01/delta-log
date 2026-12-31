// 날짜 상세, 이동 및 관련 훈련 표시 확장 (기존 실행 순서 유지)

var renderSpeedSummary;
// V35.4: 홈 캘린더에서 날짜별 요약으로 이동한다. 별도 하단 탭은 만들지 않는다.
(function(){
const dailyCard=$('dailyWorkouts').closest('.card');const dayPage=document.createElement('section');dayPage.id='dayOverview';dayPage.className='page';dayPage.className='card';dailyCard.before(dayPage);dayPage.append(dailyCard);$('dlMonthly').before(dayPage);const heading=document.createElement('div');heading.className='day-heading';const back=document.createElement('button');back.type='button';back.className='secondary-button';back.textContent='‹';back.setAttribute('aria-label','Back');heading.append(back,$('selectedDateTitle'));dailyCard.prepend(heading);let homeY=0;
// 날짜 상세에서 달력으로 돌아가지 않고 하루씩 이동 (월·연도 경계 포함)
function goDay(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return;const [y,m,d]=value.split('-').map(Number);const next=new Date(y,m-1,d,12);if(dateString(next)!==value)return;// 날짜 이동 시 페이지 전환 없이 달력과 일별 영역만 갱신한다.
const top=heading.getBoundingClientRect().top;const yBefore=window.scrollY;
selectedDate=value;currentMonth=new Date(y,m-1,1);renderCalendar();
// 월 경계에서 달력 높이가 달라져도 날짜 이동 버튼의 위치를 유지한다.
if(top>=0&&top<window.innerHeight)window.scrollBy(0,heading.getBoundingClientRect().top-top);
else if(window.scrollY!==yBefore)window.scrollTo(0,yBefore);}
function moveDay(offset){const [y,m,d]=selectedDate.split('-').map(Number);goDay(dateString(new Date(y,m-1,d+offset,12)));}
// 중앙 날짜를 누르면 날짜 선택창을 열고 선택한 날짜로 바로 이동한다.
const dateTitle=$('selectedDateTitle');dateTitle.setAttribute('role','button');dateTitle.tabIndex=0;dateTitle.style.cursor='pointer';
const picker=document.createElement('dialog');picker.id='dayDatePicker';picker.setAttribute('aria-labelledby','dayPickerTitle');picker.innerHTML='<div class="day-picker-header"><h2 id="dayPickerTitle"></h2><button type="button" data-cancel aria-label="Close">×</button></div><div class="day-picker-navigation"><button type="button" data-move="-1" aria-label="Previous month">‹</button><select data-year aria-label="Year"></select><select data-month aria-label="Month"></select><button type="button" data-move="1" aria-label="Next month">›</button></div><div class="day-picker-week"></div><div class="day-picker-grid"></div><div class="day-picker-footer"><button type="button" class="secondary-button" data-today></button><button type="button" class="primary" data-apply></button></div>';document.body.append(picker);
let pickDate='',pickYear=0,pickMonth=0,pickCallback=null;
const pickerText=(ko,en)=>document.documentElement.lang==='ko'?ko:en;
function pickerDays(year,month){const start=new Date(year,month,1,12),length=new Date(year,month+1,0,12).getDate();return Array.from({length:weekIndex315(start.getDay())+length},(_,i)=>i<weekIndex315(start.getDay())?null:dateString(new Date(year,month,i-weekIndex315(start.getDay())+1,12)));}
function renderPicker(){
 const ko=document.documentElement.lang==='ko',year=picker.querySelector('[data-year]'),month=picker.querySelector('[data-month]'),grid=picker.querySelector('.day-picker-grid'),week=picker.querySelector('.day-picker-week');
 picker.querySelector('h2').textContent=pickerText('날짜 선택','Select date');
 picker.querySelector('[data-cancel]').setAttribute('aria-label',pickerText('닫기','Close'));
 picker.querySelector('[data-move="-1"]').setAttribute('aria-label',pickerText('이전 달','Previous month'));
 picker.querySelector('[data-move="1"]').setAttribute('aria-label',pickerText('다음 달','Next month'));
 year.setAttribute('aria-label',pickerText('연도','Year'));month.setAttribute('aria-label',pickerText('월','Month'));
 year.replaceChildren(...Array.from({length:Math.max(2100,pickYear+20)-Math.min(1900,pickYear-20)+1},(_,i)=>{const v=Math.min(1900,pickYear-20)+i;return new Option(ko?v+'년':String(v),String(v));}));year.value=String(pickYear);
 month.replaceChildren(...Array.from({length:12},(_,i)=>new Option(ko?(i+1)+'월':new Intl.DateTimeFormat('en',{month:'short'}).format(new Date(2000,i,1)),String(i))));month.value=String(pickMonth);
 week.replaceChildren(...(weekLabels315(ko)).map(v=>{const el=document.createElement('span');el.textContent=v;return el;}));
 grid.replaceChildren(...pickerDays(pickYear,pickMonth).map(value=>{if(!value)return document.createElement('span');const b=document.createElement('button');b.type='button';b.dataset.date=value;b.textContent=String(+value.slice(-2));b.setAttribute('aria-label',value);b.setAttribute('aria-pressed',String(value===pickDate));b.classList.toggle('active',value===pickDate);b.classList.toggle('is-today',value===today());b.onclick=()=>{pickDate=value;renderPicker();};return b;}));
 picker.querySelector('[data-today]').textContent=pickerText('오늘','Today');
 picker.querySelector('[data-apply]').textContent=pickerText('선택','Select')+' · '+pickDate.replaceAll('-','/');
}
function openDayPicker(value=selectedDate,callback=goDay){pickDate=/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value+'T12:00:00'))?value:today();const [y,m]=pickDate.split('-').map(Number);pickYear=y;pickMonth=m-1;pickCallback=callback;renderPicker();if(!picker.open)picker.showModal();}
window.deltaOpenDatePicker=openDayPicker;
dateTitle.addEventListener('click',()=>openDayPicker());dateTitle.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openDayPicker();}});
picker.querySelector('[data-cancel]').onclick=()=>picker.close();
picker.querySelector('[data-year]').onchange=e=>{pickYear=Number(e.target.value);renderPicker();};
picker.querySelector('[data-month]').onchange=e=>{pickMonth=Number(e.target.value);renderPicker();};
picker.querySelectorAll('[data-move]').forEach(b=>b.onclick=()=>{const d=new Date(pickYear,pickMonth+Number(b.dataset.move),1,12);pickYear=d.getFullYear();pickMonth=d.getMonth();renderPicker();});
picker.querySelector('[data-today]').onclick=()=>{pickDate=today();const [y,m]=pickDate.split('-').map(Number);pickYear=y;pickMonth=m-1;renderPicker();};
picker.querySelector('[data-apply]').onclick=()=>{const cb=pickCallback,value=pickDate;picker.close();cb?.(value);};
// 수직 스크롤과 입력 조작은 유지하고 명확한 수평 스와이프만 날짜 이동으로 처리한다.
let swipeStart=null;dayPage.style.touchAction='pan-y pinch-zoom';dayPage.addEventListener('touchstart',e=>{swipeStart=null;if(e.touches.length!==1||e.target.closest('button,input,select,textarea,a,[role=button]'))return;const t=e.touches[0];swipeStart={x:t.clientX,y:t.clientY,id:t.identifier};},{passive:true});dayPage.addEventListener('touchcancel',()=>{swipeStart=null;},{passive:true});dayPage.addEventListener('touchend',e=>{const start=swipeStart;swipeStart=null;if(!start||e.touches.length)return;const t=[...e.changedTouches].find(t=>t.identifier===start.id);if(!t)return;const dx=t.clientX-start.x,dy=t.clientY-start.y;if(Math.abs(dx)>=65&&Math.abs(dx)>Math.abs(dy)*1.7){if(e.cancelable)e.preventDefault();moveDay(dx<0?1:-1);}},{passive:false});
const nextDay=document.createElement('button');nextDay.type='button';nextDay.className='secondary-button';nextDay.textContent='›';heading.append(nextDay);back.onclick=()=>moveDay(-1);nextDay.onclick=()=>moveDay(1);
function dayNavLabels(){const ko=document.documentElement.lang==='ko';setHomeNavArrow(back,'left',ko?'전날':'Previous day');setHomeNavArrow(nextDay,'right',ko?'다음날':'Next day');}dayNavLabels();new MutationObserver(dayNavLabels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
const originalSelect=selectDate;selectDate=function(d){goDay(d);};
// 입력 중 또는 다른 페이지에서는 날짜 단축키를 사용하지 않는다.
document.addEventListener('keydown',e=>{
 if(e.defaultPrevented||e.isComposing||e.keyCode===229||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey||document.querySelector('dialog[open]')||!$('home').classList.contains('active')||!dayPage.getClientRects().length||e.target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"])'))return;
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();moveDay(e.key==='ArrowLeft'?-1:1);}
 else if(e.key.toLowerCase()==='t'){e.preventDefault();goDay(today());}
 else if(e.key==='Enter'&&!e.repeat){
  const focused=e.target.closest?.('button,summary,a,[role=button]');
  if(focused&&!focused.matches('.day.selected'))return;
  const button=$('addWorkoutDate');if(!approved||!button||button.disabled||!button.getClientRects().length)return;
  e.preventDefault();button.click();
 }
});
// 풀루트 시도 추가 및 기존 번호 이어가기
function continueFull(w){if(window.deltaSessionGuardNew?.()===false)return;openPage('entryPage');resetForm(w.date,'Speed','full',w.speedSub||'',String(w.sessionNumber||'1'),w.sessionPeriod||'Morning');$('exercise').value=w.exercise;setSpeedLoad(w);continuedSpeedId=String(w.id);window.race44.loadAttempt(w);refreshFullLabels();}
function refreshFullLabels(){if($('category').value!=='Speed'||$('speedType').value!=='full')return;const w={meetId:$('meetChoice').value,...readSpeedLoad(),date:$('date').value,sessionNumber:$('sessionNumber').value,sessionPeriod:$('sessionPeriod').value,speedSub:$('speedSub').value,exercise:$('exercise').value};const old=workouts.find(x=>String(x.id)===String(editingId));const start=old?fullNumber(old):Math.max(0,...fullMembers(w).map(fullNumber))+1;$('firstAttemptNumber').textContent='ATTEMPT '+start;$('mainTimeLabel').textContent=start+' · Time (s)';[...$('queuedSpeed').children].forEach((r,i)=>{const n=old?Math.max(0,...fullMembers(w).map(fullNumber))+i+1:start+i+1;r.querySelector('.attempt-number').textContent='ATTEMPT '+n;r.querySelector('.attempt-time-label').textContent=n+' · Time (s)';});}
// 임시저장 복원에서 사용하는 풀루트 번호 갱신 인터페이스
window.deltaRefreshFullLabels=refreshFullLabels;
const reset52=resetForm;resetForm=function(...a){continuedSpeedId=null;reset52(...a);updatePartLabels();refreshFullLabels();};const edit52=editWorkout;editWorkout=function(...a){edit52(...a);refreshFullLabels();};const renumber52=renumberSpeedAttempts;renumberSpeedAttempts=function(){renumber52();refreshFullLabels();};$('workoutForm').addEventListener('change',refreshFullLabels);$('exercise').addEventListener('input',refreshFullLabels);
// 검색 및 최근 훈련에서도 같은 풀루트 기록을 한 카드로 묶는다. 개별 수정·삭제는 유지한다.
const render52=renderWorkouts;renderWorkouts=function(list,el){if(!list.some(isFull)){render52(list,el);return;}el.replaceChildren();const groups=new Map();for(const w of sorted(list)){const k=isFull(w)?'full:'+fullKey(w):isPartRecord(w)?'part:'+partTrainingKey(w):'id:'+w.id;if(!groups.has(k))groups.set(k,[]);groups.get(k).push(w);}for(const rows of groups.values()){const w=rows[0],body=document.createElement('div');if(el.id==='searchResults'||el.dataset.searchChild==='1')body.dataset.searchChild='1';if(!isFull(w)){el.append(body);render52(rows,body);continue;}const d=document.createElement('details');d.className='full-training-group';d.open=el.closest('#dayOverview')!==null||bulkMode;const h=document.createElement('summary');h.append(document.createTextNode(w.exercise+' · '),document.createTextNode(rows.length+' ATTEMPTS'),speedFailureBadge(rows));d.append(h,body);el.append(d);const ordered=[...rows].sort((a,b)=>fullNumber(a)-fullNumber(b));for(const x of ordered){const item=document.createElement('details');item.className='compact-set';item.dataset.speedRow=String(x.id);const label=document.createElement('summary');const result=x.failed?'F':['FS','N','S'].includes(x.attemptCode)?x.attemptCode:x.time==null?'N':fmt(x.time);label.innerHTML='<span class="compact-label">ATTEMPT '+fullNumber(x)+historicalBadge(x)+'</span><span class="compact-result result-'+(['F','FS'].includes(result)?'f':result==='S'?'s':'n')+'">'+esc(result)+'</span>';const row=document.createElement('div');row.dataset.searchChild=body.dataset.searchChild||'';if(window.race44){
 const info=document.createElement('span');
 info.className='attempt-info';
 if(x.time>0&&!excludedTime(x)&&x.reaction!=null)label.querySelector('.compact-result').textContent=result+'('+Math.round(x.reaction*100)+')';
 info.textContent=[excludedTime(x)?dlText('기준 초과','Over threshold'):'',x.netTime>0&&!excludedTime(x)?'NET '+fmt(x.netTime):'',race44.caption(x),race44.rate(x)].filter(v=>v&&v!=='—').join(' · ');
 if(info.textContent)label.append(info);
}
item.append(label,row);body.append(item);render52([x],row);}const b=document.createElement('button');b.type='button';b.className='speed-add-button';b.textContent='＋ Add attempt';b.onclick=()=>continueFull(w);d.append(b);if(el.closest('#dayOverview')||el.dataset.speedBlock==='1'){el.append(body,b);d.remove();}}};
// 홈과 날짜 상세가 동일한 번호, 제목, 세트 표시를 사용한다.
renderSpeedSummary=function(list,el,opened=new Set(),prefix=''){
    const rendered=[];
    for(const [i,{rows,key}] of speedBlocks(list).entries()){
        const w=rows[0], d=document.createElement('details'), head=document.createElement('summary');
        const body=document.createElement('div');
        d.className='fitness-card speed-summary-card';
        d.dataset.dayKey=prefix+'|'+key+'|'+w.id;
        d.open=opened.has(d.dataset.dayKey);
        body.dataset.speedBlock='1';
        const label={full:'FULL',partial:'PART',tempo:'TEMPO RUN'}[typeOf(w)]||'UNCLASSIFIED';
        const sets=isPartRecord(w)?new Set(rows.map(partSetKey)).size:0;
        const reps=sets&&rows.length%sets===0&&[...new Set(rows.map(partSetKey))].every(k=>rows.filter(x=>partSetKey(x)===k).length===rows.length/sets)?rows.length/sets:0;
        const count=sets?(reps?reps+' REPS × '+sets+' SETS':sets+' SETS · '+rows.length+' REPS'):(['full','partial','tempo'].includes(typeOf(w)))?rows.length+' ATTEMPTS':rows.length+' records';
        const failure=['full','partial','tempo'].includes(typeOf(w))?speedFailureMarkup(rows):'';
        const section=[label==='PART'||typeOf(w)==='tempo'?(w.speedSub||w.exercise):'',speedLoadText(w)].filter(Boolean).join(' · ');
        head.innerHTML='<span class="fitness-icon">'+fitnessIcon(w.category)+'</span><span class="recent-info"><strong>'+esc(label)+(rows.some(isHistorical)?historicalBadge(rows.find(isHistorical)):'')+'</strong><span class="recent-meta">'+(section?'<span class="workout-title">'+esc(section)+'</span> · ':'')+esc(count)+failure+'</span></span>';
        if(el.classList.contains('recent-session')||el.id==='dailyWorkouts'){
            head.innerHTML='<span class="fitness-icon">'+fitnessIcon(w.category)+'</span><span class="recent-info"><span class="recent-line"><strong>'+esc(label)+'</strong>'+(section?'<span class="recent-route workout-title">'+esc(section)+'</span>':'')+'<span class="recent-count">'+esc(count)+failure+'</span></span></span>';
        }
        if(w.meetId&&window.race44)head.querySelector('strong').textContent=race44.findMeet(w.meetId)?.name||label;
        d.append(head,body);el.append(d);
        renderWorkouts(rows,body);
        rendered.push({rows,card:d,head,body});
        if(el.classList.contains('recent-session'))window.addRecentDelete(body,rows);
    }
    window.deltaSpeedInline?.attachSaved(rendered);
};
const calendar52=renderCalendar;
const dayOpenStates=new Map();
renderCalendar=function(){
    const el=$('dailyWorkouts');
    const firstVisit=el.dataset.selected!==selectedDate;
    // 날짜별 펼침 상태를 기억한다. 처음 방문한 날짜는 기존처럼 펼친다.
    if(el.dataset.selected)dayOpenStates.set(el.dataset.selected,[...el.querySelectorAll('details')].map(d=>d.open));
    el.dataset.selected=selectedDate;const opened=new Set([...el.querySelectorAll('details[data-day-key][open]')].map(d=>d.dataset.dayKey));
    calendar52();
    window.race44?.calendar();
    if(typeof monthSummary==='function')monthSummary();
    const rows=workouts.filter(w=>w.date===selectedDate), r=sleepRecords[selectedDate];
    el.innerHTML='<div class="metrics daily-condition-metrics">'+metric('Sleep score',r?sleepBadge(r,'score'):'--')+metric('Fatigue',r?sleepBadge(r,'fatigue'):'--')+metric('Stress',r?sleepBadge(r,'stress'):'--')+metric('Sleep duration',r?sleepBadge(r,'sleep'):'--')+metric('Body weight',r?sleepBadge(r,'weight'):'--')+'</div>';
    window.deltaDailyBodyButton?.(el,selectedDate);
    for(const session of ['1','2','3','4','unassigned']){
        const items=rows.filter(w=>String(w.sessionNumber||'unassigned')===session);
        if(!items.length&&!readTrainingNote('session',selectedDate,session))continue;
        const heading=document.createElement('h3');
        heading.className='day-session';heading.dataset.session=session;
        heading.textContent=session==='unassigned'?'Unassigned session':'Session '+session+' · '+[...new Set(items.map(w=>w.sessionPeriod).filter(Boolean))].join(' / ');
        el.append(heading);
        appendSessionNotes(el,items,selectedDate,session,true);
        renderSpeedSummary(items.filter(w=>w.category==='Speed'),el,opened,selectedDate+'|'+session);
        for(const [key,activity] of window.deltaActivityGroups331(items)){
            const card=window.deltaRenderRecentActivity331(activity,el);
            card.dataset.dayKey=selectedDate+'|'+session+'|'+key;
            card.open=firstVisit||opened.has(card.dataset.dayKey);
        }
    }
    window.deltaSprintDayTotal331(el,rows);
    if(firstVisit)el.querySelectorAll('details.fitness-card').forEach(d=>d.open=true);
    const saved=dayOpenStates.get(selectedDate);if(saved)el.querySelectorAll('details').forEach((d,i)=>{if(i<saved.length)d.open=saved[i];});
    if(!rows.length)el.insertAdjacentHTML('beforeend','<p>No workouts recorded.</p>');
};
renderAll();
})();
