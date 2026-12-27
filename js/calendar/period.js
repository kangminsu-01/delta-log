function mondayFirst315(){return deltaProdLocal.getItem('deltaWeekStart')==='1';}
function weekIndex315(day){return (day+7-Number(mondayFirst315()))%7;}
function weekLabels315(ko){
 const labels=ko?['일','월','화','수','목','금','토']:['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
 if(mondayFirst315())labels.push(labels.shift());
 return labels;
}
// 홈 캘린더·통계의 공통 기간 상태. 날짜 이동과 계산은 현지 날짜(자정/시간대 오류 방지)를 기준으로 한다.
let calendarPeriod='month';
function calendarDate(value){
 const [year,month,day]=String(value).split('-').map(Number);
 return new Date(year,month-1,day,12);
}
function calendarBounds(value=selectedDate,mode=calendarPeriod){
 const anchor=calendarDate(value),start=new Date(anchor),end=new Date(anchor);
 if(mode==='week'){start.setDate(start.getDate()-weekIndex315(start.getDay()));end.setTime(start.getTime());end.setDate(end.getDate()+7);}
 else if(mode==='month'){start.setDate(1);end.setTime(start.getTime());end.setMonth(end.getMonth()+1);}
 else if(mode==='year'){start.setMonth(0,1);end.setTime(start.getTime());end.setFullYear(end.getFullYear()+1);}
 else end.setDate(end.getDate()+1);
 const last=new Date(end);last.setDate(last.getDate()-1);
 return {start:dateString(start),end:dateString(end),last:dateString(last),days:Math.round((Date.UTC(end.getFullYear(),end.getMonth(),end.getDate())-Date.UTC(start.getFullYear(),start.getMonth(),start.getDate()))/86400000)};
}
function calendarShift(value,mode,amount){
 const d=calendarDate(value);
 if(mode==='month'||mode==='year'){
  const day=d.getDate();d.setDate(1);
  if(mode==='month')d.setMonth(d.getMonth()+amount);else d.setFullYear(d.getFullYear()+amount);
  d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));
 }else d.setDate(d.getDate()+amount*(mode==='week'?7:1));
 return dateString(d);
}
function calendarRangeLabel(mode=calendarPeriod,value=selectedDate){
 const r=calendarBounds(value,mode);
 return mode==='year'?r.start.slice(0,4):mode==='month'?r.start.slice(0,7):mode==='day'?r.start:r.start+' – '+r.last;
}
function setCalendarAnchor(value,mode=calendarPeriod){
 if(!['day','week','month','year'].includes(mode)||!/^\d{4}-\d{2}-\d{2}$/.test(value)||dateString(calendarDate(value))!==value)return;
 calendarPeriod=mode;selectedDate=value;currentMonth=new Date(calendarDate(value).getFullYear(),calendarDate(value).getMonth(),1,12);
 renderCalendar();
}
function setCalendarPeriod(mode){setCalendarAnchor(selectedDate,mode);}
// 홈의 기간/날짜 이동 버튼에 같은 꼬리형 화살표 SVG 사용.
function setHomeNavArrow(button,direction,label){
 if(!button)return;
 if(button.dataset.homeArrow!==direction){
  button.dataset.homeArrow=direction;button.classList.add('home-nav-arrow317');
  const path=direction==='left'?'M12 5l-7 7 7 7M5 12h15':'M12 5l7 7-7 7M4 12h15';
  button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
 }
 button.setAttribute('aria-label',label);button.title=label;
}
function refreshHomeCalendarChrome(){
 const ko=document.documentElement.lang==='ko',labels={day:['일','day'],week:['주','week'],month:['달','month'],year:['해','year']};
 const unit=labels[calendarPeriod];
 const prev=ko?'이전 '+unit[0]:'Previous '+unit[1],next=ko?'다음 '+unit[0]:'Next '+unit[1];
 for(const id of ['calendarPrev317','homePrev'])setHomeNavArrow($(id),'left',prev);
 for(const id of ['calendarNext317','homeNext'])setHomeNavArrow($(id),'right',next);
 const todayButton=$('calendarToday317');
 if(todayButton){todayButton.textContent=ko?'오늘':'Today';todayButton.setAttribute('aria-label',ko?'오늘로 이동':'Go to today');}
}
// 달력 영역의 수평 이동은 현재 기간 단위로 이동하고 수직 스크롤은 유지한다.
(function(){
 const grid=$('calendarGrid');let gesture=null;
 grid.addEventListener('touchstart',e=>{gesture=null;if(e.touches.length!==1)return;const p=e.touches[0];gesture={x:p.clientX,y:p.clientY,id:p.identifier};},{passive:true});
 grid.addEventListener('touchcancel',()=>{gesture=null;},{passive:true});
 grid.addEventListener('touchend',e=>{const g=gesture;gesture=null;if(!g||e.touches.length)return;const p=[...e.changedTouches].find(x=>x.identifier===g.id);if(!p)return;const dx=p.clientX-g.x,dy=p.clientY-g.y;if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.7){if(e.cancelable)e.preventDefault();changeMonth(dx<0?1:-1);}},{passive:false});
 grid.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();e.stopPropagation();changeMonth(e.key==='ArrowLeft'?-1:1);}});
})();
