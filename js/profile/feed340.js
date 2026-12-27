// Logged-in Home and profile weather. Existing calendar and records stay in the original page.
(function(){
 const t=(ko,en)=>document.documentElement.lang==='ko'?ko:en;
 const content=$('feedContent340');
 const locale=()=>document.documentElement.lang==='ko'?'ko-KR':'en-US';
 const monthName=()=>new Intl.DateTimeFormat(locale(),{month:'long'}).format(new Date());
 const dateLabel=date=>date?.replaceAll('-','.');
 let officialEvents=[],publicResults={events:[],results:[],matches:[]},pastYear='';
 const newsVersion=window.deltaLogVersion;
 const competitionDialog=document.createElement('dialog');competitionDialog.id='feedCompetition343';competitionDialog.className='feed-schedule-dialog340 feed-competition-dialog343';competitionDialog.setAttribute('translate','no');document.body.append(competitionDialog);
 let competitionId='',competitionDivision='',competitionTab='tournament';
 window.deltaHubResultsForLog=()=>publicResults;
 async function loadPublicResults(){
  try{const data=await window.deltaPublicResults.load();if(!Array.isArray(data.events)||!Array.isArray(data.results)||!Array.isArray(data.matches))return;publicResults=data;
   if($('feed').classList.contains('active'))renderFeed();
   if(approved && profile.speedMeets?.some(m=>m.hubEventId)){
    renderCalendar();
    window.race44?.stats();
   }
  }catch{}
 }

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
 const canonicalRound=round=>({'32강':'Round of 32','16강':'Round of 16','8강':'Quarterfinal','4강':'Semifinal','준결승':'Semifinal','3위결정':'Small Final','3·4위전':'Small Final','결승':'Final'})[round]||round;
 const validTime=value=>typeof value==='number'&&Number.isFinite(value)&&value>0;
 const timeText=value=>validTime(value)?value.toFixed(3)+' s':String(value??'—');
 function publicEventMatches(event,division){return publicResults.matches.filter(m=>m.event===event.id&&`${m.gender}|${m.group}`===division);}
 function drawCompetition(){
  const event=publicResults.events.find(e=>e.id===competitionId);if(!event)return;
  const eventRows=publicResults.results.filter(r=>r.event===event.id);
  const divisions=[...new Set(eventRows.map(r=>`${r.gender}|${r.group}`))];
  if(!divisions.includes(competitionDivision))competitionDivision=divisions[0]||'';
  const rows=eventRows.filter(r=>`${r.gender}|${r.group}`===competitionDivision),matches=publicEventMatches(event,competitionDivision);
  const terms={남자:t('남자','Men'),여자:t('여자','Women'),일반:t('일반','Senior'),고등:t('고등','High school'),중등:t('중등','Middle school'),학생:t('학생','Student'),초등고:t('초등고','Upper elementary'),초등저:t('초등저','Lower elementary'),'1부':t('1부','Division 1'),'2부':t('2부','Division 2')};
  const formatDivision=value=>value.split('|').map(v=>terms[v]||v).join(' ');
  const source=safeUrl(event.source),hubUrl='/hub/?event='+encodeURIComponent(event.id)+'&tab='+competitionTab;
  competitionDialog.innerHTML=`<div class="feed-section-head340"><h2>${esc(event.title)}</h2><button type="button" class="secondary-button" data-close>${t('닫기','Close')}</button></div><p class="feed-competition-meta343">${esc(dateLabel(event.date)+(event.endDate&&event.endDate!==event.date?' – '+dateLabel(event.endDate):''))} · ${esc(event.place||'')}</p>${(event.status==='preliminary'||event.sourceName)?`<p class="feed-competition-meta343">${event.status==='preliminary'?t('CLIVO 제공 예비성적','CLIVO preliminary results'):esc(event.sourceName||'')} ${source?`<a href="${esc(source)}" target="_blank" rel="noopener">${t('원본 확인 ↗','View source ↗')}</a>`:''}</p>`:''}<div class="feed-competition-actions343"><select id="feedDivision343" aria-label="${t('성별 및 부문','Gender and division')}">${divisions.map(v=>`<option value="${esc(v)}" ${v===competitionDivision?'selected':''}>${esc(formatDivision(v))}</option>`).join('')}</select><a class="feed-link340" href="${esc(hubUrl)}">DELTA HUB ↗</a></div><div class="feed-competition-tabs343" role="tablist">${[['overall',t('종합','Overall')],['qualification',t('예선','Qualification')],['tournament',t('토너먼트','Tournament')]].map(([v,label])=>`<button type="button" role="tab" data-public-tab="${v}" aria-selected="${competitionTab===v}">${label}</button>`).join('')}</div><div id="feedCompetitionResults343" role="tabpanel"></div>`;
  competitionDialog.querySelector('[data-close]').onclick=()=>competitionDialog.close();
  competitionDialog.querySelector('#feedDivision343').onchange=e=>{competitionDivision=e.target.value;drawCompetition();};
  for(const b of competitionDialog.querySelectorAll('[data-public-tab]'))b.onclick=()=>{competitionTab=b.dataset.publicTab;drawCompetition();};
  const body=competitionDialog.querySelector('#feedCompetitionResults343');
  if(competitionTab==='tournament'){
   if(!matches.length&&event.resultFormat){body.innerHTML=window.deltaPublicResults.roundTable(rows,document.documentElement.lang,'rank-table','feed-result-table343');return;}
   if(!matches.length){body.textContent=t('등록된 토너먼트 결과가 없어.','No tournament results are registered.');return;}
   const byId=new Map(),athletes=new Map(rows.map(r=>[r.athlete,r]));
   for(const m of matches){const key=m.round+'|'+m.match;if(!byId.has(key))byId.set(key,{id:m.match,round:canonicalRound(m.round),athletes:[]});const r=athletes.get(m.athlete);byId.get(key).athletes.push({name:m.name||r?.name||m.athlete,bib:r?.bib||m.athlete,lane:window.deltaCompetitionRoute.normalize(m.lane),place:m.place,time:validTime(m.time)?m.time.toFixed(3):String(m.time??'')});}
   const podium=rows.map(r=>({name:r.name,bib:r.bib,rank:r.overallRank}));
   window.dlAthletes.renderBracket(body,[...byId.values()],podium,r=>r.name);return;
  }
  const qualification=competitionTab==='qualification',rankKey=qualification?'qualificationRank':'overallRank';
  const sorted=[...rows].sort((a,b)=>(a[rankKey]??Infinity)-(b[rankKey]??Infinity));
  const best=r=>{const values=[...window.deltaPublicResults.attempts(r),...(!qualification?[r.time,...matches.filter(m=>m.athlete===r.athlete).map(m=>m.time)]:[])].filter(validTime);return qualification&&r.qualificationResult!=null?r.qualificationResult:values.length?Math.min(...values):r.q1;};
  const meta=window.deltaPublicResults.qualificationSummary(sorted);
  const headers=qualification?Array.from({length:meta.count},(_,i)=>meta.individual?t((i+1)+'차','Attempt '+(i+1)):window.deltaCompetitionRoute.label(i===0?'A':'B')):[];
  body.innerHTML=`<div class="feed-result-table343"><table><thead><tr><th>${t('순위','Rank')}</th><th>${t('선수','Athlete')}</th>${headers.map(h=>`<th>${esc(h)}</th>`).join('')}<th>${qualification&&meta.result?t('예선 결과','Qualification result'):t('최고 기록','Best time')}</th></tr></thead><tbody>${sorted.map(r=>`<tr><td>${esc(r[rankKey]??'—')}</td><td>${esc(r.name)}</td>${headers.map((_,i)=>`<td>${esc(timeText(window.deltaPublicResults.attempts(r)[i]))}</td>`).join('')}<td>${esc(timeText(best(r)))}</td></tr>`).join('')}</tbody></table></div>`;
 }
 function openCompetition(id){if(!publicResults.events.some(e=>e.id===id))return;competitionId=id;competitionDivision='';competitionTab='tournament';drawCompetition();if(!competitionDialog.open)competitionDialog.showModal();}
 function calendarOn(date){
  if(date){selectedDate=date;currentMonth=new Date(date+'T12:00:00');}
  openPage('home');
 }
 function allPastEvents(date){
  const past=officialEvents.filter(e=>e.end<date).map(e=>({...e}));
  for(const e of publicResults.events){const end=e.endDate||e.date;if(end>=date)continue;const match=past.find(x=>x.start<=e.date&&x.end>=e.date&&x.title.replace(/\s/g,'')===e.title.replace(/\s/g,''));if(match)match.resultId=e.id;else past.push({id:'hub-'+e.id,title:e.title,start:e.date,end,place:e.place,source:'DELTA HUB',discipline:'speed',status:'scheduled',url:e.source,resultId:e.id});}
  return past.sort((a,b)=>b.start.localeCompare(a.start)||a.title.localeCompare(b.title));
 }
 function eventCard(e){const info=`<small>${esc(dateRange(e))} · ${e.resultId?t('대회 결과','Results'):statusText(e)}</small><h3>${esc(e.title)}</h3><p>${esc(e.place||e.source)}${e.resultId?' · '+t('결과 보기 →','View results →'):''}</p>`;return e.resultId?`<button type="button" class="feed-event340" data-feed="public-result" data-event="${esc(e.resultId)}">${info}</button>`:`<a class="feed-event340" href="${esc(safeUrl(e.url)||'#')}" ${safeUrl(e.url)?'target="_blank" rel="noopener"':''}>${info}</a>`;}
 function restoreTrack(id,left){const track=$(id);if(track)track.scrollLeft=left||0;}
 function draftOptions315(){
  if(!approved||!activeUser)return [];
  const options=[];
  for(const [id,label,get] of [
   ['training',t('훈련','Workout'),window.deltaWorkoutResume315],
   ['edit',t('세션 수정','Session edit'),window.deltaEditResume315],
   ['meet',t('대회','Competition'),window.deltaCompetitionResume315]
  ]){
   try{const item=get?.();if(item)options.push({...item,id,label});}catch{} // Keep other drafts accessible.
  }
  return options;
 }
 function draftMarkup315(){
  return draftOptions315().map(({id,label,date})=>{
   const day=/^\d{4}-\d{2}-\d{2}$/.test(date)?' · '+date.replaceAll('-','/'):'';
   return `<button type="button" class="feed-resume315" data-feed="resume" data-kind="${id}"><span>${label}${day}</span><strong>${t('이어서 작성하기','Continue writing')} ›</strong></button>`;
  }).join('');
 }
 window.deltaRefreshDrafts315=()=>{
  const slot=$('feedDrafts315');if(slot)slot.innerHTML=draftMarkup315();
 };
 window.addEventListener('storage',e=>{if(!e.key||/^(kangplayer:draft:|delta:session-edit:|competitionDraft:)/.test(e.key))window.deltaRefreshDrafts315();});
 function renderFeed(){
  if(!content)return;
  const trackScroll=$('feedUpcoming343')?.scrollLeft||0,pastScroll=$('feedPast343')?.scrollLeft||0;
  const date=today();
  const selected=officialEvents.filter(e=>e.end>=date&&e.status==='scheduled').sort((a,b)=>a.start.localeCompare(b.start)).slice(0,5);
  const body=approved?sleepRecords[date]||{}:{};
  const metrics=[['score','수면 점수','Sleep score'],['fatigue','피로도','Fatigue'],['stress','스트레스','Stress'],['weight','체중','Weight'],['minutes','수면','Sleep']].filter(([k])=>body[k]!=null&&body[k]!=='').map(([k,ko,en])=>t(ko,en)+' '+(k==='minutes'?sleepText(body):esc(body[k])+(k==='weight'?' kg':'')));
  const seenKey=activeUser&&scoped('homeReleaseSeen');
  let seen=false;
  try{seen=!!seenKey&&deltaProdLocal.getItem(seenKey)===newsVersion;}catch{}





  const past=allPastEvents(date),years=[...new Set(past.map(e=>e.start.slice(0,4)))];
  if(!years.includes(pastYear))pastYear=years[0]||String(new Date().getFullYear());
  const pastSelected=past.filter(e=>e.start.startsWith(pastYear+'-')).sort((a,b)=>Number(Boolean(b.resultId))-Number(Boolean(a.resultId))||b.start.localeCompare(a.start));
  const todayWorkouts=workouts.filter(w=>w.date===date);
  const sessions=new Set(todayWorkouts.map(w=>w.sessionNumber||'1')).size;
  const categoriesToday=[...new Set(todayWorkouts.map(w=>w.category))];
  const catNames={Speed:t('스피드','Speed'),Weights:t('웨이트','Weights'),Running:t('러닝','Running'),Sprint:t('스프린트','Sprint'),Plyometrics:t('플라이오','Plyometrics'),Bouldering:t('볼더링','Bouldering'),Other:t('기타','Other')};
  content.innerHTML=`${approved?`<div class="feed-condition315"><strong>${date.replaceAll('-','/')}</strong><span>${metrics.join(' · ')||t('컨디션 미기록','No condition logged')}</span></div>`:''}
   <div id="feedDrafts315">${draftMarkup315()}</div>
   ${approved?`<section class="feed-section340 feed-training315"><div class="feed-section-head340"><h2>${t('오늘의 훈련','Today’s training')}</h2><button type="button" class="feed-link340" data-feed="calendar">${t('캘린더 보기','Open calendar')} →</button></div><div class="feed-today340"><div><b>${sessions?t(sessions+'세션',sessions+' session'+(sessions===1?'':'s')):t('오늘 기록된 훈련 없음','No training logged today')}</b><p>${categoriesToday.length?categoriesToday.map(c=>esc(catNames[c]||c)).join(' · '):t('새 훈련을 기록해 보세요.','Start recording your training.')}</p></div></div></section>`:''}
   ${approved?`<button type="button" data-feed="add" class="feed-add-today"><span aria-hidden="true">＋</span>${selectedDate&&selectedDate!==date?esc(selectedDate.replaceAll('-','/'))+' '+t('훈련 추가','Add workout'):t('오늘 훈련 추가','Add today’s workout')}</button>`:''}
   <a class="feed-hub343" href="/hub/?view=events"><div><h2><img class="hub-logo-light" src="/assets/hub-wordmark.png" alt="DELTA HUB"><img class="hub-logo-dark" src="/assets/hub-wordmark-dark.png" alt="DELTA HUB"></h2><p>${t('대회 결과 · 선수 기록 · 시즌 랭킹','Competition results · athlete records · season rankings')}</p></div><span>${t('바로가기','Explore HUB')} →</span></a>
   <section class="feed-section340"><div class="feed-section-head340"><h2>${t('다음 예정 대회','Next competitions')}</h2><div class="feed-section-actions343"><button type="button" class="feed-link340" data-feed="schedule">${t('모두 보기','See all')} ↗</button></div></div><div id="feedUpcoming343" class="feed-event-track340" tabindex="0" aria-label="${t('대회 일정','Competition schedule')}">${selected.length?selected.map(eventCard).join(''):`<div class="feed-empty340">${t('등록된 예정 대회가 없어.','No upcoming competitions listed.')}</div>`}</div></section>
   <section class="feed-section340"><div class="feed-section-head340"><h2>${t('지난 대회','Past competitions')}</h2><div class="feed-section-actions343"><select id="feedPastYear343" aria-label="${t('지난 대회 연도','Past competitions year')}">${(years.length?years:[pastYear]).map(y=>`<option value="${y}" ${y===pastYear?'selected':''}>${y}${t('년','')}</option>`).join('')}</select></div></div><div id="feedPast343" class="feed-event-track340" tabindex="0" aria-label="${t('지난 대회 목록','Past competition list')}">${pastSelected.length?pastSelected.map(eventCard).join(''):`<div class="feed-empty340">${t('등록된 지난 대회 정보가 없어.','No past competition information available.')}</div>`}</div></section>
   ${seen?`<button type="button" class="feed-link340" data-feed="release">${t('새로운 소식','Latest news')} · V${newsVersion} ›</button>`:`<section class="feed-section340" id="feedNews343"><div class="feed-section-head340"><h2>${t('새로운 소식','Latest news')}</h2></div><button type="button" class="feed-story340 feed-release343" data-feed="release"><div><small>DELTA LOG · V${newsVersion}</small><h3>${t('홈에서 임시저장 이어쓰기 · 탭 재선택 · 시간 자동 이동','Resume drafts, tap to scroll up and advance time fields')}</h3></div><span>${t('업데이트 내역 보기 →','View release notes →')}</span></button></section>`}`;
  restoreTrack('feedUpcoming343',trackScroll);restoreTrack('feedPast343',pastScroll);
  $('feedPastYear343').onchange=e=>{pastYear=e.target.value;const track=$('feedPast343');if(track)track.scrollLeft=0;renderFeed();};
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
   case 'public-result':openCompetition(button.dataset.event);break;
   case 'resume':{
    const item=draftOptions315().find(x=>x.id===button.dataset.kind);
    if(item)item.run();else window.deltaRefreshDrafts315();
    break;
   }
   case 'add':document.querySelector('.nav-button[data-page="entryPage"]').click();break;
   case 'release':{
    const dialog=$('deltaUpdate');if(dialog&&!dialog.open){dialog.showModal();
     try{if(activeUser)deltaProdLocal.setItem(scoped('homeReleaseSeen'),newsVersion);}catch{}
     renderFeed();
    }break;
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
 renderFeed();paintWeather();loadSchedule();loadPublicResults();
})();
