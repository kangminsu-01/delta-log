// Logged-in Home and profile weather. Existing calendar and records stay in the original page.
(function(){
 const t=(ko,en)=>document.documentElement.lang==='ko'?ko:en;
 const content=$('feedContent340');
 const locale=()=>document.documentElement.lang==='ko'?'ko-KR':'en-US';
 const monthName=()=>new Intl.DateTimeFormat(locale(),{month:'long'}).format(new Date());
 const dateLabel=date=>date?.replaceAll('-','.');
 let officialEvents=[];
 const scheduleDialog=document.createElement('dialog');scheduleDialog.className='feed-schedule-dialog340';scheduleDialog.setAttribute('translate','no');document.body.append(scheduleDialog);
 const scheduleFields=['id','title','start','end','source'];
 function safeUrl(value){try{const url=new URL(value);return url.protocol==='https:'?url.href:'';}catch{return '';}}
 function acceptSchedule(data){
  if(!Array.isArray(data?.events))throw Error('Invalid schedule');
  officialEvents=data.events.filter(e=>scheduleFields.every(k=>typeof e[k]==='string')&&/^\d{4}-\d{2}-\d{2}$/.test(e.start)&&/^\d{4}-\d{2}-\d{2}$/.test(e.end));
  if($('feed').classList.contains('active'))renderFeed();
 }
 async function loadSchedule(){
  let cached=false;
  try{const saved=JSON.parse(deltaProdLocal.getItem('deltaOfficialSchedule340')||'null');if(saved){acceptSchedule(saved);cached=true;}}catch{}
  if(!cached)try{const response=await fetch('/data/competitions.json',{cache:'no-cache'});if(response.ok){const data=await response.json();acceptSchedule(data);try{deltaProdLocal.setItem('deltaOfficialSchedule340',JSON.stringify(data));}catch{}}}catch{}
  if(!deltaPreview)try{const response=await fetch('https://raw.githubusercontent.com/kangminsu-01/delta-log/main/data/competitions.json',{cache:'no-store'});if(response.ok){const data=await response.json();acceptSchedule(data);try{deltaProdLocal.setItem('deltaOfficialSchedule340',JSON.stringify(data));}catch{}}}catch{}
 }
 const statusText=e=>({cancelled:t('취소','Cancelled'),postponed:t('연기','Postponed'),removed:t('공식 목록에서 제외','Removed from official list')})[e.status]|| (e.discipline==='unconfirmed'?t('종목 확인 필요','Discipline to be confirmed'):t('스피드','Speed'));
 function dateRange(e){return dateLabel(e.start)+(e.end!==e.start?' – '+dateLabel(e.end):'');}
 function scheduleView(){
  const rows=officialEvents.filter(e=>e.end>=today()).sort((a,b)=>a.start.localeCompare(b.start));
  scheduleDialog.innerHTML=`<div class="feed-section-head340"><h2>${t('대회 일정','Competition calendar')}</h2><button type="button" class="secondary-button" data-close>${t('닫기','Close')}</button></div><div class="feed-schedule-list340">${rows.length?rows.map(e=>`<a class="feed-schedule-row340" href="${esc(safeUrl(e.url)||'#')}" ${safeUrl(e.url)?'target="_blank" rel="noopener"':''}><div><strong>${esc(e.title)}</strong><small>${esc(dateRange(e))} · ${esc(e.place||e.source)}</small><small>${esc(e.source)} · ${statusText(e)}</small></div><span>↗</span></a>`).join(''):`<div class="feed-empty340">${t('등록된 예정 대회가 없어요.','No upcoming competitions listed.')}</div>`}</div>`;
  scheduleDialog.querySelector('[data-close]').onclick=()=>scheduleDialog.close();scheduleDialog.showModal();
 }
 function calendarOn(date){
  if(date){selectedDate=date;currentMonth=new Date(date+'T12:00:00');}
  openPage('home');
 }
 function renderFeed(){
  if(!content)return;
  const trackScroll=content.querySelector('.feed-event-track340')?.scrollLeft||0;
  const date=today(),month=date.slice(0,7),yearMonth=monthName();
  const monthStart=month+'-01',monthEnd=new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate(),last=month+'-'+String(monthEnd).padStart(2,'0');
  const current=officialEvents.filter(e=>e.start<=last&&e.end>=monthStart).sort((a,b)=>a.start.localeCompare(b.start));
  const future=officialEvents.filter(e=>e.start>date&&e.status==='scheduled').sort((a,b)=>a.start.localeCompare(b.start));
  const upcoming=!current.length;
  const selected=upcoming?future.slice(0,5):current;
  const todayWorkouts=workouts.filter(w=>w.date===date);
  const sessions=new Set(todayWorkouts.map(w=>w.sessionNumber||'1')).size;
  const categoriesToday=[...new Set(todayWorkouts.map(w=>w.category))];
  const catNames={Speed:t('스피드','Speed'),Weights:t('웨이트','Weights'),Running:t('러닝','Running'),Sprint:t('스프린트','Sprint'),Plyometrics:t('플라이오','Plyometrics'),Bouldering:t('볼더링','Bouldering'),Other:t('기타','Other')};
  content.innerHTML=`<section class="feed-section340"><div class="feed-section-head340"><h2>${t('새로운 소식','Latest news')}</h2></div><div class="feed-news340"><button type="button" class="feed-feature340" data-feed="release"><div><small>DELTA LOG · V3.14.0</small><h3>${t('새로운 홈과<br>캘린더','New Home and<br>Calendar')}</h3><p>${t('접속하면 바로 새 홈을 확인하고, 개인 기록은 로그인 후 이용하세요.','Open the new Home and sign in to access your personal records.')}</p></div><b>${t('업데이트 내역 보기','View release notes')} →</b></button><div class="feed-story-stack340"><button type="button" class="feed-story340" data-feed="schedule"><small>WORLD CLIMBING · KAF</small><h3>${t('공식 대회 일정','Official competition schedule')}</h3><p>${t('예정 대회 확인','View upcoming events')} →</p></button><a class="feed-story340" href="/hub/"><small>DELTA HUB · COMING SOON</small><h3>${t('선수 기록과 시즌 랭킹','Athlete records and rankings')}</h3><p>${t('서비스 준비 중','Coming soon')} →</p></a></div></div></section>
   <section class="feed-section340"><div class="feed-section-head340"><h2>${upcoming?t('다음 예정 대회','Next competitions'):t('이달의 대회',yearMonth+' competitions')}</h2><button type="button" class="feed-link340" data-feed="schedule">${t('모두 보기','See all')} ↗</button></div><div class="feed-event-track340" tabindex="0" aria-label="${t('대회 일정','Competition schedule')}">${selected.length?selected.map(e=>`<a class="feed-event340" href="${esc(safeUrl(e.url)||'#')}" ${safeUrl(e.url)?'target="_blank" rel="noopener"':''} style="text-decoration:none"><small>${esc(dateRange(e))} · ${statusText(e)}</small><h3>${esc(e.title)}</h3><p>${esc(e.place||e.source)}</p></a>`).join(''):`<div class="feed-empty340">${t('등록된 예정 대회가 없어요.','No upcoming competitions listed.')}</div>`}</div></section>
   ${deltaPreview&&approved?`<section class="feed-section340"><div class="feed-section-head340"><h2>${t('오늘의 훈련','Today’s training')}</h2><button type="button" class="feed-link340" data-feed="calendar">${t('캘린더 보기','Open calendar')} →</button></div><div class="feed-today340"><div><b>${sessions?t(sessions+'세션',sessions+' session'+(sessions===1?'':'s')):t('오늘 기록된 훈련 없음','No training logged today')}</b><p>${categoriesToday.length?categoriesToday.map(c=>esc(catNames[c]||c)).join(' · '):t('새 훈련을 기록해 보세요.','Start recording your training.')}</p></div><button type="button" class="secondary-button" data-feed="add">＋ ${t('훈련 추가','Add workout')}</button></div></section>`:''}`;
  content.querySelector('.feed-event-track340').scrollLeft=trackScroll;
  const calTitle=document.querySelector('[data-calendar-title340]');if(calTitle)calTitle.textContent=t('캘린더','Calendar');
  $('feedProfile340').setAttribute('aria-label',approved?t('프로필','Profile'):t('로그인','Sign in'));
  $('feedProfile340').title=approved?t('프로필','Profile'):t('로그인','Sign in');
  if(!approved)$('feedFallback340').textContent=t('로그인','Sign in');
 }
 content.addEventListener('click',e=>{
  const button=e.target.closest('button[data-feed]');if(!button)return;
  switch(button.dataset.feed){
   case 'calendar':calendarOn(today());break;
   case 'event':calendarOn(button.dataset.date);break;
   case 'schedule':scheduleView();break;
   case 'add':selectedDate=today();currentMonth=new Date();addSelectedDate();break;
   case 'release':{
    const dialog=$('deltaUpdate');if(dialog&&!dialog.open)dialog.showModal();break;
   }
  }
 });
 // The weather request uses browser-authorized current coordinates only and keeps the result in memory.
 const card=document.createElement('section');card.id='profileWeather340';card.className='card profile-weather340';card.setAttribute('translate','no');
 const back=document.createElement('button');back.type='button';back.id='profileBack340';back.className='secondary-button';back.onclick=()=>window.deltaProfileBack?.();$('profile').prepend(back);
 const profileMenu=$('profileMenu392');if(profileMenu)profileMenu.after(card);else $('profile').append(card);
 let weather=null,weatherState='idle',loadedAt=0,requestId=0;
 function conditions(code){
  if(code===0)return t('맑음','Clear');if(code<=2)return t('구름 조금','Partly cloudy');if(code===3)return t('흐림','Overcast');if(code<=48)return t('안개','Fog');if(code>=95)return t('뇌우','Thunderstorm');if((code>=71&&code<=77)||code>=85)return t('눈','Snow');return t('비','Rain');
 }
 function paintWeather(){
  back.textContent=t('← 뒤로','← Back');
  const stateText={idle:t('위치 권한을 허용하면 현재 날씨를 볼 수 있어요.','Allow location to see current weather.'),loading:t('현재 위치와 날씨 확인 중…','Checking your location and weather…'),denied:t('위치 권한이 필요해요.','Location permission is required.'),error:t('현재 날씨를 불러오지 못했어요.','Could not load current weather.')};
  card.innerHTML=`<h2>${t('현재 위치 날씨','Local weather')}</h2><div class="weather-body340">${weather?`<strong class="weather-temp340">${Math.round(weather.temp)}°</strong><div><div class="weather-place340">${esc(weather.place||t('현재 위치','Current location'))}</div><p class="weather-status340">${conditions(weather.code)} · ${t('체감','Feels like')} ${Math.round(weather.feels)}°</p></div>`:`<p class="weather-status340" role="status">${stateText[weatherState]||''}</p>`}<button class="weather-retry340" type="button" ${weatherState==='loading'?'disabled':''}>${weather?t('새로고침','Refresh'):t('위치 확인','Locate')}</button></div><p class="weather-meta340">${t('위치 허용 시 날씨·지역 조회에 사용','Location is used for local weather and place lookup')} · <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a> / <a href="https://www.bigdatacloud.com/" target="_blank" rel="noopener">BigDataCloud</a></p>`;
  card.querySelector('button').onclick=()=>loadWeather(true);
 }
 async function fetchJSON(url){const response=await fetch(url,{signal:AbortSignal.timeout(10000),cache:'no-store'});if(!response.ok)throw Error('Weather request failed');return response.json();}
 function loadWeather(force=false){
  if(weatherState==='loading'||!approved)return;
  if(!force&&(weatherState!=='idle'&&(!weather||Date.now()-loadedAt<900000)))return;
  if(!navigator.geolocation){weatherState='error';paintWeather();return;}
  weatherState='loading';weather=null;paintWeather();const id=++requestId;
  navigator.geolocation.getCurrentPosition(async position=>{
   if(id!==requestId)return;
   const {latitude,longitude}=position.coords,coords=new URLSearchParams({latitude:String(latitude),longitude:String(longitude)});
   const forecast=new URL('https://api.open-meteo.com/v1/forecast');forecast.search=coords.toString();forecast.searchParams.set('current','temperature_2m,apparent_temperature,weather_code');
   const reverse=new URL('https://api.bigdatacloud.net/data/reverse-geocode-client');reverse.search=coords.toString();reverse.searchParams.set('localityLanguage',document.documentElement.lang==='ko'?'ko':'en');
   try {
    const [forecastResult,placeResult]=await Promise.allSettled([fetchJSON(forecast),fetchJSON(reverse)]);
    if(id!==requestId||!approved)return;
    if(forecastResult.status!=='fulfilled')throw Error('Forecast unavailable');const current=forecastResult.value.current;
    if(!Number.isFinite(current?.temperature_2m)||!Number.isFinite(current?.weather_code))throw Error('Invalid forecast');
    const place=placeResult.status==='fulfilled'?placeResult.value:{};
    weather={temp:current.temperature_2m,feels:Number.isFinite(current.apparent_temperature)?current.apparent_temperature:current.temperature_2m,code:current.weather_code,place:place.locality||place.city||place.principalSubdivision||''};weatherState='ready';loadedAt=Date.now();paintWeather();
   }catch{if(id===requestId){weatherState='error';paintWeather();}}
  },error=>{if(id!==requestId)return;weatherState=error.code===1?'denied':'error';paintWeather();},{enableHighAccuracy:false,maximumAge:60000,timeout:10000});
 }
 const oldRender=renderAll;renderAll=function(...args){const result=oldRender.apply(this,args);if($('feed').classList.contains('active'))renderFeed();if($('profile').classList.contains('active'))loadWeather();return result;};
 new MutationObserver(()=>{renderFeed();paintWeather();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 new MutationObserver(()=>{if(!approved&&!document.body.classList.contains('authorized')){requestId++;weather=null;weatherState='idle';paintWeather();}}).observe(document.body,{attributes:true,attributeFilter:['class']});
 const adminCard=document.createElement('div');adminCard.className='card';adminCard.setAttribute('translate','no');
 const adminTitle=document.createElement('h2'),adminLink=document.createElement('a'),adminNote=document.createElement('p');adminLink.href='https://github.com/kangminsu-01/delta-log/actions/workflows/update-competitions.yml';adminLink.target='_blank';adminLink.rel='noopener';adminLink.className='secondary-button';
 function adminLabels(){adminTitle.textContent=t('공식 대회 일정 관리','Competition calendar administration');adminLink.textContent=t('대회 추가·수정·취소 (GitHub 관리자) ↗','Add, update or cancel (GitHub administrator) ↗');adminNote.textContent=t('공식 일정은 자동 수집됩니다. 수동 변경은 GitHub 저장소 쓰기 권한으로 실행합니다.','Official schedules refresh automatically. Manual changes require GitHub repository write access.');}
 adminCard.append(adminTitle,adminNote,adminLink);$('adminPanel')?.append(adminCard);adminLabels();new MutationObserver(adminLabels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 renderFeed();paintWeather();loadSchedule();
})();
