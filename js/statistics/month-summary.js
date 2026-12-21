
(()=>{
 const b=$('addNextWeight');
 function label(){
    b.textContent=dlText('＋ 종목 추가','＋ Add exercise');
    updatePeriodSummaryTitle();
 }
 label();
 new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
})();// 월별 요약은 최근 훈련과 같은 상세 카드와 필터를 사용한다.
function sportOptions(select){
    const old=select.value;
    select.replaceChildren(new Option(dlText('전체 종목','All sports'),''));
    const names=['스피드','웨이트','러닝','스프린트','볼더링&지구력','기타','플라이오메트릭'];
    categories.forEach((c,i)=>select.add(new Option(dlText(names[i],c),c)));
    select.value=old;
}
// 캘린더에서 보고 있는 연월만 집계한다. 펼친 상태로 달을 넘기면 내용도 갱신한다.
function updatePeriodSummaryTitle(){
 const title={day:['일간 요약','Daily summary'],week:['주간 요약','Weekly summary'],month:['월간 요약','Monthly summary'],year:['연간 요약','Yearly summary']}[calendarPeriod];
 $('dlMonthlyTitle').textContent=dlText(...title);
}
let summaryKey='',summaryLimit=31;
function monthSummary(){
    const panel=$('dlMonthly'),body=$('dlMonths'),range=calendarBounds();
    updatePeriodSummaryTitle();$('dlMonthDate').textContent=calendarRangeLabel();
    body.replaceChildren();
    if(!panel.open)return;
    const sport=$('monthSport').value,key=range.start+'|'+range.end+'|'+sport;
    if(key!==summaryKey){summaryKey=key;summaryLimit=31;}
    const rows=sorted(workouts.filter(w=>w.date>=range.start&&w.date<range.end&&(!sport||sport===w.category)));
    const days=new Set(rows.map(w=>w.date)).size;
    if(!days){body.textContent=dlText('기록 없음','No workouts');return;}
    const total=document.createElement('p');
    total.textContent=dlText('훈련 일수 '+days+'일','Training days · '+days);
    body.append(total);
    for(const c of categories){
        const subset=rows.filter(w=>w.category===c);
        if(!subset.length)continue;
        const count=new Set(subset.map(w=>w.date+'|'+(w.sessionNumber||1))).size;
        const line=document.createElement('p');
        line.innerHTML='<span class="dot" style="background:'+colors[c]+'"></span> '+esc(c)+' · '+count+dlText('회',count===1?' session':' sessions');
        if(c==='Weights')line.append(' · '+subset.reduce((n,w)=>n+weightVolume(w),0).toLocaleString()+' kg');
        body.append(line);
    }
    const log=document.createElement('div');body.append(log);
    renderDayCards(log,rows,summaryLimit);
    if(days>summaryLimit){const more=document.createElement('button');more.type='button';more.className='secondary-button';more.textContent=dlText('훈련 기록 더 보기','Show more training days');more.onclick=()=>{summaryLimit+=31;monthSummary();};body.append(more);}
}
$('dlMonthly').ontoggle=monthSummary;
function filterStats(){
    const sport=$('summarySport').value;
    for(const id of ['speedFilter','failureStats','errorSummary','loadStatMode','strengthExercise','volumeChart']){
        const card=$(id)?.closest('.card');
        if(card)card.hidden=!!sport&&sport!==(['strengthExercise','volumeChart'].includes(id)?'Weights':'Speed');
    }
    $('speedCharts').hidden=!!sport&&sport!=='Speed';
    const rows=filtered();
    const days=new Set(rows.map(w=>w.date)).size;
    const sessions=new Set(rows.map(w=>w.date+'|'+(w.sessionNumber||1))).size;
    $('dlStats').textContent=dlText(days+'일 · '+sessions+'세션',days+(days===1?' DAY · ':' DAYS · ')+sessions+(sessions===1?' SESSION':' SESSIONS'));
}
for(const id of ['monthSport','summarySport']){
    sportOptions($(id));
    $(id).onchange=()=>{monthSummary();renderStatistics();};
}
new MutationObserver(()=>{
    for(const id of ['monthSport','summarySport'])sportOptions($(id));
    monthSummary();
    renderStatistics();
}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
for(const k of ['weight','reps'])eaFlag($(k),k,true);
$('exercise').addEventListener('change',()=>{
    if($('category').value==='Weights')rememberEA($('exercise'),$('weight').closest('.row'));
});
$('supersetExercise').addEventListener('change',()=>rememberEA($('supersetExercise'),$('supersetRows')));
$('addNextWeight').onclick=()=>addExerciseCard();
monthSummary();
renderStatistics();

