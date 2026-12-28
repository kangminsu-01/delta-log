

// V1.38.0: 기간별 홈 통계 및 중량 훈련
(function(){
const summary=$('totalDays').closest('.summary'), panel=document.createElement('div');panel.id='homePeriod';summary.before(panel);panel.innerHTML='<h2>Training statistics</h2><div class="period-selector" style="margin:0"><button class="period-button" data-p="day">Daily</button><button class="period-button" data-p="week">Weekly</button><button class="period-button active" data-p="month">Monthly</button><button class="period-button" data-p="year">Yearly</button></div><div id="homeRange"><button class="secondary-button" type="button" id="homePrev">‹</button><strong id="homeDate"></strong><button class="secondary-button" type="button" id="homeNext">›</button></div>';panel.append(summary);
// 홈 통계도 캘린더와 동일한 기간·선택 날짜를 참조한다.
function homeStats(){
 const range=calendarBounds();
 $('homeDate').textContent=calendarRangeLabel();
 const rows=workouts.filter(w=>w.date>=range.start&&w.date<range.end);
 $('totalDays').innerHTML=new Set(rows.map(w=>w.date)).size+'<small>/'+range.days+'</small>';
 for(const [id,c] of [['speedRecords','Speed'],['totalRecords','Weights'],['runRecords','Running'],['sprintRecords','Sprint']])$(id).textContent=new Set(rows.filter(w=>w.category===c).map(w=>w.date+'|'+(w.sessionNumber||'1'))).size;
 for(const b of panel.querySelectorAll('[data-p]')){const on=b.dataset.p===calendarPeriod;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));}
}
window.deltaRenderHomePeriod=homeStats;
const home=renderHome;renderHome=function(){home();homeStats();};
panel.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>setCalendarPeriod(b.dataset.p));
$('homePrev').onclick=()=>changeMonth(-1);$('homeNext').onclick=()=>changeMonth(1);refreshHomeCalendarChrome();
$('speedTypeFields').insertAdjacentHTML('afterbegin','<label>Speed mode<select id="speedLoadMode"><option value="">Normal speed</option><option value="accelerate">Accelerate</option><option value="weighted">Resistance</option></select></label><label id="resistanceTypeLabel" hidden>Resistance type<select id="speedResistanceType"><option value="weight">Weight</option><option value="band">Band</option></select></label><label id="bandLevelLabel" hidden>Band intensity<select id="speedBandLevel">'+bandOptions()+'</select></label><label id="fullLoadLabel" hidden><span></span><input id="fullLoadKg" type="number" min="0" step="any" inputmode="decimal"></label>');
attachThreeChoices($('speedLoadMode'),speedModeChoices,['스피드 모드','Speed mode']);
attachThreeChoices($('speedResistanceType'),resistanceChoices,['저항 종류','Resistance type']);
attachThreeChoices($('speedType'),[['full','풀루트','Full route'],['partial','파트','Part'],['tempo','템포','Tempo']],['스피드 훈련 종류','Speed training type']);
function sync(){
  const mode=loadMode(),part=$('speedType').value==='partial',band=mode==='weighted'&&$('speedResistanceType').value==='band';
  const label=mode==='accelerate'?dlText('보조 중량 (kg)','Assisted weight (kg)'):dlText('저항 중량 (kg)','Added weight (kg)');
  $('speedLoadMode').deltaChoicePaint?.();
  $('resistanceTypeLabel').hidden=mode!=='weighted';$('speedResistanceType').disabled=mode!=='weighted';$('speedResistanceType').deltaChoicePaint?.();
  const fullWeight=!!mode&&!part&&!band,fullBand=band&&!part;
  $('bandLevelLabel').hidden=!fullBand;$('speedBandLevel').disabled=!fullBand;
  $('fullLoadLabel').hidden=!fullWeight;$('fullLoadLabel').querySelector('span').textContent=label;$('fullLoadKg').disabled=!fullWeight;
  for(const row of $('partRows').children){
    const weightLabel=row.querySelector('[data-load-label]'),bandLabel=row.querySelector('[data-band-label]');
    const kg=weightLabel?.querySelector('[data-k=loadkg]'),level=bandLabel?.querySelector('[data-k=bandlevel]');
    if(!weightLabel||!bandLabel||!kg||!level)continue;
    const showWeight=part&&!!mode&&!band,showBand=part&&band;
    weightLabel.hidden=!showWeight;kg.disabled=!showWeight;
    bandLabel.hidden=!showBand;level.disabled=!showBand;
    const caption=weightLabel.querySelector('[data-load-caption]');if(caption)caption.textContent=label;
  }
} window.deltaSyncSpeedMode=sync;$('speedLoadMode').onchange=sync;$('speedResistanceType').onchange=sync;$('speedType').addEventListener('change',sync);$('addPart').addEventListener('click',sync);const reset=resetForm;resetForm=function(...a){reset(...a);$('speedLoadMode').value='';$('speedResistanceType').value='weight';$('fullLoadKg').value='';$('speedBandLevel').value='medium';sync();};const edit=editWorkout;editWorkout=function(id){edit(id);const w=workouts.find(x=>String(x.id)===String(id));if(w){setSpeedLoad(w);window.race44?.syncForm();}};
// 독립 중량 통계: 기간 및 구간별 집계
const stats=document.createElement('div');stats.className='card';stats.innerHTML='<h2>Load statistics</h2><select id="loadStatMode"><option value="accelerate">Accelerate</option><option value="weighted">Resistance</option></select><select id="loadStatType"><option value="full">Full</option><option value="partial">Part</option></select><select id="loadStatSegment"></select><div id="loadStatResults"></div>'; $('speedCharts').after(stats);function loadStats(){const type=$('loadStatType').value;let rows=filtered().filter(w=>w.category==='Speed'&&w.speedLoadMode===$('loadStatMode').value&&typeOf(w)===type);const sel=$('loadStatSegment'),old=sel.value;sel.replaceChildren(new Option('All segments',''));for(const v of new Set(rows.map(w=>w.speedSub).filter(Boolean)))sel.add(new Option(v,v));sel.value=[...sel.options].some(x=>x.value===old)?old:'';sel.hidden=type==='full';if(!sel.hidden&&sel.value)rows=rows.filter(w=>w.speedSub===sel.value);const groups=new Map();for(const w of rows){if(w.speedResistanceType!=='band'&&w.speedLoadKg==null)continue;const k=w.speedResistanceType==='band'?'band:'+w.speedBandLevel:Number(w.speedLoadKg);if(!groups.has(k))groups.set(k,[]);if(!w.failed&&Number.isFinite(w.time)&&w.time>0&&!excludedTime(w))groups.get(k).push(w.time);}const entries=[...groups].sort((a,b)=>typeof a[0]===typeof b[0]?(typeof a[0]==='number'?a[0]-b[0]:bandLevels.findIndex(x=>'band:'+x[0]===a[0])-bandLevels.findIndex(x=>'band:'+x[0]===b[0])):typeof a[0]==='number'?-1:1),max=Math.max(1,...entries.flatMap(x=>x[1]));$('loadStatResults').innerHTML=entries.map(([k,v])=>`<h3>${typeof k==='number'?k+' kg':(document.documentElement.lang==='ko'?'밴드 · ':'Band · ')+bandLabel(k.slice(5))}</h3><div class="metrics">${metric('Best',v.length?fmt(Math.min(...v),3):'--')}${metric('Average',v.length?fmt(avg(v),3):'--')}${metric('Timed attempts',v.length)}</div>${v.length?bar('Average '+fmt(avg(v),3)+' s',avg(v)/max*100,'#64a8ff'):''}`).join('')||'<p>No records found.</p>'; }for(const id of ['loadStatMode','loadStatType','loadStatSegment'])$(id).onchange=loadStats;const stat=renderStatistics;renderStatistics=function(){stat();loadStats();};
// 버전별 업데이트 안내 (브라우저당 한 번)
// 업데이트 내역: 언어별 원문을 분리하고 자동 번역 대상에서 제외한다.
const releaseNotes=[
 [window.deltaLogVersion,['전체 기간과 선택 기간의 풀루트 최고기록을 구분해 표시','추가 운동에서도 시도 횟수 조절과 파트 REP 수 복사 지원','웨이트 초 단위 체크박스와 볼더링 자유 메모 추가','홈 카드 간격, 날짜 입력, 프로필 신체 정보와 허브 연동 화면 정리','앱 정보에서 버전별 업데이트 요약과 세부 내역 제공'],['See full-route bests for all time or the selected period','Set counts for additional exercises and carry over Part rep counts','Use a seconds checkbox for weights and free notes for bouldering','Updated Home spacing, date entry, profile measurements and HUB profile','Grouped release summaries with full patch notes in About']],
 ['3.15.7',['프로필 뒤로 버튼과 중복 사진 제거','프로필 저장 시 연동된 허브 사진 갱신','가입 및 프로필 수정 시 생년월일 입력'],['Simplified profile header','Share profile photo with linked HUB athlete on save','Birth date for sign-up and profile changes']],
 ['3.15.6',['자동 로그인 확인 중 프로필 버튼 유지','로그인 확인이 지연되면 다시 시도 안내'],['Keep the profile button available during sign-in','Offer retry when session checks time out']],
 ['3.15.5',['웨이트 EA 옆에서 REP와 SEC 전환','초 단위 세트는 볼륨과 자동 1RM 계산에서 제외'],['Switch between REP and SEC beside EA','Exclude timed sets from volume and automatic 1RM']],
 ['3.15.4',['홈에서 임시저장한 훈련·세션 수정·대회 이어서 작성','오늘의 훈련과 DELTA HUB 사이 여백 확대','현재 하단 탭을 다시 누르면 맨 위로 이동','시간 네 자리 입력 후 다음 칸으로 이동'],['Resume drafts from Home','Extra spacing above DELTA HUB','Tap the current tab to scroll to top','Advance after entering four time digits']],
 ['3.15.3',['낮잠 등 수면 구간 추가 및 삭제','구간별 수면시간을 합산해 총수면(HH:MM) 표시'],['Add and remove sleep periods including naps','Automatic total sleep in HH:MM']],
 ['3.15.2',['자동 로그인 확인 중 로그인 버튼 깜빡임 완화 및 통신 오류 재시도','취침·기상 시간으로 수면 시간 자동 계산 및 직접 수정','선택한 날짜에 훈련 추가','화면 설정에서 월요일 또는 일요일 시작 선택'],['Smoother session restoration with network retries','Calculate or edit sleep duration from bedtime and wake time','Add workouts on the selected date','Choose Monday or Sunday in Appearance']],
 ['3.15.1',['홈 상단에서 날짜와 컨디션, 오늘의 훈련 확인','오늘 훈련 추가와 하단 ＋ 입력 화면 통일','예정 대회 우선 표시 및 확인한 소식 접기'],['Daily condition and training at the top of Home','Shared workout entry from both add buttons','Upcoming competitions first and compact read news']],
 ['3.14.46',['웨이트 세트 카드 정렬 및 추가 버튼 개선','오류 제보·기능 제안 페이지와 관리자 제보함 분리','프로필 수정에서 DELTA HUB 공개 프로필·대회 가져오기 관리','나이 선택 입력 및 운동 순서 변경 애니메이션'],['Consistent weight cards and compact set button','Separate report, suggestion and admin inbox pages','Manage DELTA HUB profiles and competition imports in Edit Profile','Optional private age and drag animations']],
 ['3.14.45',['자동 제보에 중단 단계와 해결 방법 표시'],['Show failed steps and troubleshooting advice in automated reports']],
 ['3.14.44',['웨이트 첫 세트와 RPE를 한 카드에 표시','세트 추가와 업데이트 확인 버튼 개선'],['Grouped the first weight set with RPE','Refined set and update buttons']],
 ['3.14.43',['홈에서 오늘 훈련 바로 추가','웨이트 세트 추가 통일과 스프린트 메모 간소화','동기화 상태 안내 및 오류 제보·기능 제안 개선'],['Add today’s workout from Home','Simplified set controls and sprint notes','Clearer sync status, reports and suggestions']],
 ['3.14.42',['허브 대회 CSV 가져오기와 상대 선수 기록 연결, 연동 대회 수정·삭제'],['Import HUB competition CSVs, match opponents and edit or remove linked competitions']],
 ['3.14.41',['모바일 탭 전환과 세로 스크롤 개선'],['Smoother mobile tab transitions and vertical scrolling']],
 ['3.14.40',['탭 전환 시 인접 화면 미리 표시'],['Preview adjacent pages during tab transitions']],
 ['3.14.39',['모바일 화면 전환과 허브 랭킹 로딩 개선'],['Faster mobile transitions and ranking views']],
 ['3.14.38',['오류 제보함과 모바일 탭 이동, 선수 별칭 연결'],['Feedback, mobile tab navigation and athlete aliases']],
 ['3.14.37',['허브 검색·참가자 집계·맞대결과 참고 순위 연결 개선'],['Improved HUB search, participant totals, matchups and historical ranking links']],
 ['3.14.36',['연동한 대회의 순위와 최고 기록을 캘린더에 표시','경기 날짜가 없는 예선·본선 기록도 대회 상세에서 확인'],['Show linked competition ranks and best times on the calendar','Show round results even when individual round dates are unavailable']],
 ['3.14.35',['DELTA HUB 선수 본인 확인 및 공개 프로필 연동','기존 대회 일괄 가져오기와 새 대회 자동 추가','프로필 커버와 모바일 기록 3행 배치','풀루트 시도 수 선택 및 입력란 삭제 버튼 통일'],['Verified DELTA HUB athlete linking and public profiles','Bulk import past competitions and auto-add new results','Profile cover and three-row mobile records','Full-route attempt count and standardized remove buttons']],
 ['3.14.34',['스피드 저항 중량과 밴드의 부하 입력 위치 통일'],['Align speed resistance load inputs below the Weight and Band buttons']],
 ['3.14.33',['파트 구간 옆 REP 개수 직접 입력 복구','모바일 수면 시간 입력 시 분 칸 자동 이동','저항 중량·밴드 선택 버튼 및 하단 부하 입력','캘린더 파트 기록 소수점 둘째 자리 표시'],['Restore direct REP count next to the part section','Auto-advance from sleep hours to minutes on mobile','Equal-width weight/band resistance choices and load input below','Show part times to two decimals in the calendar']],
 ['3.14.32',['DELTA HUB 2022~2025년 연말 남녀 스피드 세계랭킹 참고 자료 추가','프로필 및 국제 세계랭킹에서 연도 선택, 공식 원본과 출처 구분'],['Added 2022–2025 year-end speed ranking references for men and women','Select years on profiles and world rankings; distinguish source reconstructions from official snapshots']],
 ['3.14.31',['DELTA LOG 저항·엑셀 Part 세트별 중량/밴드 입력 표시 및 복원 수정'],['DELTA LOG per-set resistance and assisted load controls for Part training fixed']],
 ['3.14.30',['DELTA HUB 국제 랭킹 국가 필터 및 선수 즐겨찾기','공식 세계랭킹 이전 날짜 대비 변동 표시','랭킹·대회 표 한 줄 표시 및 포인트 배점 예시'],['Country filters and athlete favorites in DELTA HUB','Official world ranking movement vs. prior validated day','Single-line result tables and points examples']],
 ['3.14.29',['DELTA HUB 국제대회 성적 국가 표기로 통일','선수 프로필 연도별 공식 세계랭킹 보관·조회','메뉴 홈 · 대회 결과 · 랭킹 · 소속팀 · 검색, 햄버거 설정에 언어/다크 모드','국내 최고 기록 표의 순위·선수·지역·소속·기록을 한 화면에 표시'],['International competition results show country only','Year-by-year verified official ranking snapshots on athlete profiles','Navigation: Home, Results, Rankings, Teams, Search; language and dark mode under settings','Compact domestic best-time ranking table']],
 ['3.14.28',['DELTA HUB IFSC 공식 세계랭킹 자동 동기화','시즌 포인트·최고 기록 랭킹 유지 및 선수 프로필 공식 순위 표시','S(완전 성공)를 성공 통계에 포함, N(미측정) 별도 집계'],['Official IFSC World Ranking sync','Season points and best-time rankings retained; official rank on athlete profiles','Count S (complete success) within successful attempts; keep N separate']],
 ['3.14.27',['DELTA HUB 국내 중복 선수 3명 통합 및 소속 이력 정리'],['Merged three duplicate domestic athlete profiles and corrected affiliation history']],
 ['3.14.26',['DELTA HUB 국내·국제 중복 선수 33명 통합','선수 기록 최근 5개 시즌 베스트 막대 및 전년 대비 변화'],['Unified 33 duplicate domestic and international athlete profiles','Five latest season best bars and year-over-year change on athlete profiles']],
 ['3.14.25',['DELTA HUB 2022~2026 국제 스피드 성적과 시즌별 포인트·최고 기록','국내 소속팀 지역별 조회 및 관리자 표기·지역 수정','홈에서 언제든 업데이트 내역을 확인할 수 있어요.'],['DELTA HUB international speed results, season points and best times for 2022–2026','Browse teams by region and preview admin corrections','Release notes stay on Home and open on request.']],
 ['3.14.23',['스프린트 거리·세트 입력 및 인터벌 추가','DELTA HUB 이전 화면 이동 복원'],['Sprint distance and sets, interval mode','DELTA HUB browser back navigation restored']],
 ['3.14.22',['수면 점수·피로도·스트레스를 한 줄에 정렬'],['Sleep score, fatigue, and stress aligned in one row']],
 ['3.14.21',['델타 허브 토너먼트 라운드별 결과 화면 통일'],['Unified DELTA HUB tournament round results']],
 ['3.14.20',['시즌 랭킹과 대회 결과의 지역·소속 열 정리','전주 한옥마을배·제주도지사배·상주곶감배 스피드 성적 추가'],['Separated region and team columns in rankings and event results','Added Hanok, Jeju Governor Cup, and Sangju Gotgam Cup speed results']],
 ['3.14.19',['델타 허브 대회별 배점 탭 추가','확인된 선수 6명의 소속 및 중복 프로필 정리'],['Event points tab in DELTA HUB','Unified confirmed affiliations and duplicate profiles for six athletes']],
 ['3.14.18',['설정 목록 아이콘 및 구분선 정리','최종빈 선수 소속 지역 광주 정정'],['Simplified settings icons and dividers','Corrected Choi Jong-bin’s affiliation region to Gwangju']],
 ['3.14.17',['성인·청소년 시즌 포인트와 최고 기록 랭킹 분리','전국대회 1~50위 배점, 일반·청소년 대회 필터 및 코오롱스포츠컵 공식 기록 추가'],['Separate senior/youth season points and best-time rankings','National event points, senior/youth event filter and official Kolon Sports Cup results']],
 ['3.14.16',['설정 목록의 보조 문구 제거 및 카드·글자 크기 축소','설정 안내 및 사용 설명서 모서리 개선·파란 측면선 제거·모바일 뒤로가기 버튼 제거'],['Simplified setting rows and smaller cards and text','Rounder settings and guide cards without blue side accents; mobile edge-swipe navigation']],
 ['3.14.15',['설정 메뉴 그룹화 및 각 항목의 상세 설명','훈련장소 즐겨찾기 두 곳 · 훈련 입력 바로 선택'],['Grouped settings navigation with category descriptions','Two favorite training locations with quick selection during workout entry']],
 ['3.14.14',['템포런 세션 수정 저장 개선','체중·수면·피로도·스트레스 캘린더','스피드 저항 중량/밴드 및 파트 명칭','포항 전국 청소년대회 공식 성적 4개 부문'],['Tempo session edit fix','Daily weight, sleep, fatigue and stress calendar','Speed resistance weight/band and Part labels','Pohang youth competition official results in four divisions']],
 ['3.14.13',['DELTA HUB 선수 프로필의 소속 이력, 기록 통계·추이 그래프 및 Head to Head 개선'],['DELTA HUB affiliation history, athlete statistics, trend chart and Head to Head']],
 ['3.14.12',['DELTA HUB 선수 프로필 UI 및 시즌별 기록·대회 이력 조회 개선'],['DELTA HUB athlete profile layout, season records and competition history']],
 ['3.14.11',['확인된 선수 ID 및 소속 표기 정리'],['Confirmed athlete identity and affiliation spelling corrections']],
 ['3.14.10',['DELTA HUB의 대회 결과 및 선수 랭킹을 국내 지역·전국대회 범위로 운영'],['DELTA HUB competition results and rankings focus on domestic regional and national competitions']],
 ['3.14.9',['DELTA HUB 선수 식별 및 소속 명칭 정리, 대회별 소속 이력 및 이전 소속 검색'],['DELTA HUB athlete identity and affiliation normalization, event-specific affiliation history, and historical affiliation search']],
 ['3.14.8',['공식 중앙·지역 산악연맹 결과 및 요강 연결, 공개 대회 종류별 필터와 라운드별 기록 표시'],['Official federation sources, event-type filtering and published individual round records']],
 ['3.14.7',['공개 홈 및 로그인 화면 언어 전환 버튼, 로그인 화면 정렬과 모바일 뒤로가기 스와이프 개선'],['Language switch before sign-in, aligned sign-in controls, and mobile edge-swipe return']],
 ['3.14.6',['DELTA HUB의 실제 대회별 성별·부문 필터 및 학생부 조회 지원'],['DELTA HUB competition-specific divisions and student results support']],
 ['3.14.5',['DELTA LOG와 DELTA HUB 첫 방문 기본 언어 한국어, 선택한 언어 유지'],['Korean by default on DELTA LOG and DELTA HUB, with saved language preferences']],
 ['3.14.4',['DELTA HUB 전용 로고 및 DELTA LOG·HUB 링크 공유 미리보기 적용'],['DELTA HUB branding and distinct DELTA LOG/HUB link previews']],
 ['3.14.3',['홈 소식 닫기, DELTA HUB 바로가기 및 연도별 지난 대회 조회','대진표 가로 스크롤과 A·B 루트 표기 개선'],['Dismiss Home news, access DELTA HUB and browse previous competitions by year','Horizontally scrollable tournament brackets and Route A/B labels']],
 ['3.14.2',['DELTA HUB 공개 및 첫 대회 남녀 종합·예선·토너먼트 성적 등록','CLIVO 예비성적 출처 및 선수 기록·시즌 랭킹 표시'],['DELTA HUB opens with men’s and women’s overall, qualification and tournament results','CLIVO preliminary source, athlete records and season rankings']],
 ['3.14.1',['접속 즉시 공개 홈과 앱 네비게이션 표시, 개인 기능 접근 시 로그인','공식 스피드 대회 일정 자동 갱신, 홈과 캘린더 분리','스프린트 미측정 버튼 제거, 플라이오 카드당 1세트, 신규 세션 마지막 시간대 자동 선택','프로필 위치 날씨, 독립 단축키 메뉴, DELTA HUB COMING SOON','추가 운동 시도 스크롤 유지, 웨이트 메인 기본값 및 모든 훈련 순서 변경 그립 두 줄'],['Public app Home and navigation; sign-in on personal features','Official speed competition schedules and separate Calendar','Blank time for untimed sprint, one plyometrics set per card, last-session period default','Profile weather, dedicated shortcuts, DELTA HUB coming soon','Stable scroll, default Main weight role, and two-line grips for all training reorder controls']],
 ['3.14.0',['접속 즉시 공개 홈과 앱 네비게이션 표시, 개인 기능 접근 시 로그인','공식 스피드 대회 일정 자동 갱신, 홈과 캘린더 분리','스프린트 미측정 버튼 제거, 플라이오 카드당 1세트, 신규 세션 마지막 시간대 자동 선택','프로필 위치 날씨, 독립 단축키 메뉴, DELTA HUB COMING SOON','추가 운동 시도 스크롤 유지, 웨이트 메인 기본값 및 두 줄 드래그 그립'],['Public app Home and navigation; sign-in on personal features','Official speed competition schedules and separate Calendar','Blank time for untimed sprint, one plyometrics set per card, last-session period default','Profile weather, dedicated shortcuts, DELTA HUB coming soon','Stable scroll, default Main weight role, and two-line drag grip']],
 ['3.13.32',['세션 운동 목록 순서 변경을 드래그 그립으로 통일하고 저장 순서 유지','훈련 검색창 입력 내용 전체 지우기 × 버튼'],['Drag to reorder session exercises and preserve the saved order','Clear all text in the training search field with the × button']],
 ['3.13.31',['PC 설명서 단축키 및 Enter 날짜 훈련 입력, 고정 저장 버튼 제거','템포런과 러닝·스프린트 등 훈련 요약 카드 통일, 60·70·80% 템포 강도 버튼','스프린트 횟수별 메모 및 날짜별·입력 거리 합계, 운동/횟수 추가 버튼 통일','볼더링·지구력 1:1 선택, 카드 정리 및 시도별 독립 메모','통계 Training/Official PB·SB 및 시즌 선택, 주차별 실수율 기본 접힘'],['Desktop shortcuts in guide and Enter to start a dated entry, non-sticky training save controls','Consistent training summary cards and 60/70/80% tempo buttons','Sprint rep notes, total distance and consistent add controls','Equal bouldering/endurance choices, streamlined cards and attempt notes','Training/Official PB/SB season selection and collapsed weekly error rate']],
 ['3.13.30',['세션별 선택 운동 이동, 체중 소수점 커서 및 추가 버튼 스크롤 수정','운동 메모 정리 및 시도·훈련 메모 분리','일요일 시작 달력, 러닝·스프린트 아이콘과 복수 운동','볼더링 및 지구력 세트·시도 입력, 스피드 훈련 종류 버튼과 데이터 관리 정리','다음 세션 자동 선택, 저장 후 다음 세션·PC 단축키'],['Move an exercise between sessions, decimal caret and add-button scroll fixes','Remove exercise notes while preserving attempt and training notes','Sunday-start calendars, distinct Running/Sprint icons and multiple sprint exercises','Bouldering/endurance sets and attempts, speed section choices and data settings layout','Automatic next session, save and record next session with desktop shortcut']],
 ['3.13.29',['스프린트 독립 종목 및 세 유형 선택, 추가 런 설정 복사','스피드 모드 선택, 훈련 장소 영문 대문자 및 날짜 선택창 개선','프로필 Delta Hub 준비 안내 및 설명서 갱신'],['Separate Sprint category with three modes and copy run settings','Speed mode controls, uppercase venues and improved date picker','Delta Hub profile introduction and updated user guide']],
 ['3.13.25',['모바일 부분훈련 카드의 가로 넘침, 세부 유형과 F/N/S 버튼 정렬 오류 수정','실수 구간의 카드 내부 가로 스크롤 유지'],['Fix mobile partial-training card overflow and subtype/F/N/S alignment','Keep error-region scrolling inside each attempt card']],
 ['3.13.24',['한글·영문 성명 및 소속 등록과 미등록 안내','회원가입 이메일 인증, 비밀번호 확인, 만 14세 이상 확인 및 개인정보 수집·이용 동의','비밀번호 변경·메일 재설정 공통 입력 화면 및 표시 전환','회원탈퇴 백업·비밀번호 재확인 및 서버 연동','개인정보 처리방침 검토 초안과 설명서 갱신'],['Korean and English names and affiliation; missing-name reminder','Email confirmation, password confirmation, age confirmation and privacy consent at sign-up','Shared password-change and recovery form with password visibility','Account deletion backup, password reconfirmation and server integration','Draft privacy policy and guide update']],

 ['3.13.20',['설치 완료된 업데이트 자동 활성화','작성·동기화 중 새로고침 보류 및 안전한 화면에서 자동 전환','버전별 스크립트와 스타일 캐시 분리'],['Activate fully installed updates automatically','Defer reload during editing or sync; apply on safe screens','Isolate version-specific scripts and styles']],
 ['3.13.19',['업데이트 설치용 URL 캐시 분리 및 오류 처리 보완','풀루트 이어쓰기와 세션 수정 초기화 오류 수정'],['Version-specific install downloads and improved error handling','Fix full-route continuation and session editor initialization']],
 ['3.13.18',['업데이트 확인 개선 및 설치 파일 검증','대회 경기일 순위 표시, 장소·파트 구간 일괄 변경','일일 신체 기록과 한글 운동명, 기록 메모 개선','세션 번호 교환 및 모바일 설정 네비게이션 숨김'],['Reliable update checks and install validation','Competition phase rankings and bulk rename','Independent body records, Korean exercise names and attempt notes','Session number swap and hidden mobile settings navigation']],
 ['3.13.17',['프로필 메인 뒤로가기 제거','모바일 프로필·설정·보관함 뒤로가기를 가장자리 스와이프로 통일','3.13.12–16 미리보기 개선사항 정식 운영판 적용'],['Remove main profile back button','Edge-swipe back on mobile profile, settings and archive','Promote 3.13.12–16 preview improvements to production']],
 ['3.13.16-preview',['신규 입력과 같은 세션 수정 화면, 운동 추가·삭제·순서 변경 및 슈퍼세트','세션 수정 전용 임시저장, 새 훈련 전 확인 및 원본 보호','최근 훈련 아이콘 파란색, 달력 버튼 축소, PC 프로필 메뉴','현재 설정된 실수 구간만 통계 표시, 원본 유지'],['Session editing with shared workout form, add/remove/reorder exercises and supersets','Dedicated session edit drafts, confirmation before new workouts, preserve original records','Blue recent workout icons, compact calendar buttons and desktop profile menu','Only configured error regions shown in statistics; originals retained']],
 ['3.13.15-preview',['풀루트 첫 시도 실수 위치·시도 메모 카드 내부 고정','추가 시도 메모 명칭 통일','자동 임시저장 상태 표시 및 기존 초안 보호','설명서 갱신'],['Keep the first attempt error locations and note in its card','Consistent attempt note labels','Autosave status and existing draft protection','Updated user guide']],
 ['3.13.14-preview',['사용자별·시작일별 풀루트 기록 기준 및 초과 횟수, 공식 대회 제외','세션 수정 장소 공통 입력','프로필 일반 페이지 전환 및 모바일 글라스 네비 축소','오늘의 훈련 카드 통일, 달력 원형 날짜 강조·오늘 버튼·기간별 스와이프','설명서 동시 갱신'],['Personal dated full-route thresholds and excluded count; official competition results unaffected','One shared venue field in session editing','Normal profile page and compact mobile glass navigation','Unified daily cards and circular calendar date selection, Today and period swipe','Update user guide']],
 ['3.13.13-preview',['설정 설명서 메뉴: 종목별 기록법, 캘린더, 검색, 통계, 대회, 프로필, 데이터 관리','한글·영어 도움말 검색 및 접기·펼치기','3.13.11.1 관리자 화면 수정 병합'],['Settings user guide for recording, calendar, search, statistics, competitions, profile and data','Korean and English searchable, collapsible help','Include the 3.13.11.1 administrator hotfix']],
 ['3.13.12-preview',['종목 아이콘 라이트 검정 / 다크 흰색, 파란 배경 제거','오늘의 훈련·최근 훈련·기간별 요약에 독립 선택 삭제','웨이트 요약 REP 수 제거, 세트 상세 보존'],['Black sport icons in light mode, white in dark mode','Independent selection and deletion in daily, recent and period summaries','Remove aggregate weight REP count; preserve actual set details']],
 ['3.13.11',['검색 입력 지연 처리 및 검색 인덱스, 세션 20개씩 표시, 전체 선택','성공/실패 필터 제거 및 F/FS/N/S 검색','4세션 지원과 일간 달력 선택색 제거','모바일 스피드 슈퍼세트 접기 및 새 세트 자동 펼침','v3.13.7–10 미리보기의 검증된 변경 및 부분 메모 이전 포함'],['Debounced indexed search, 20 sessions per page, select all matches','Remove outcome filter; search F/FS/N/S directly','Fourth session and neutral daily calendar selection','Mobile speed superset accordion and auto-expand new set','Include v3.13.7–10 preview changes and one-time note migration']],
 ['3.13.10-preview',['부분훈련 과거 메모의 일회성 세션별 이전 및 중복 제거','캘린더 아이콘 확대 및 색띠 제거','날짜와 수면 점수 수정 버튼 여백 개선'],['One-time deduplicated migration of historical part notes into session notes','Larger calendar exercise icons without color stripes','Spacing between date and sleep edit controls']],
 ['3.13.9-preview',['실수 구간 직접 선택 및 미선택은 실수 없음','구간 단일 이름 및 드래그 순서 변경','세션별 아이콘·메모 및 요일 표시'],['Direct error toggles, unselected means no errors','Single region names and drag reorder','Session icons, indexed notes and weekday date']],
 ['3.13.8-preview',['실수 기록 항상 펼침 및 구간 직접 선택','일일·세션·개별 기록 메모 구분','파트와 실수 구간 설정 통합'],['Always-visible error region toggles','Separate daily, session and record notes','Part and error region settings']],
 ['3.13.7-preview',['스피드 추가 운동 입력 오류 수정','실수 히트맵 구간 버튼 및 개인별 구간 설정'],['Fix additional speed exercise entry','Custom error regions and region heatmap buttons']],
 ['3.13.6',['휴식 입력 숨김 및 스피드 연속 운동 입력','웨이트 유형 1:1 선택 및 개별 세트 삭제','검색 + 복합 조건 및 선택 버튼 개선','신규 저장 후 홈 이동 및 세션 날짜 수정'],['Hide rest inputs and add consecutive speed exercises','Equal weight role controls and individual set removal','Search + AND terms and selection bar','Return new saves to home and edit session dates']],
 ['3.13.5',['검색 스피드 시도/세트/REP 선택 개선','웨이트 날짜·세션·운동별 검색 그룹','검색 묶음 선택 및 선택 건수 동기화'],['Search selection for speed attempts, sets and reps','Group weight search by date, session and exercise','Group selection and selected count synchronization']],
 ['3.13.4-preview',['일일 체중·수면 입력 생략','스피드 슈퍼세트 (2~5개 종목)','스피드 유형과 구간 행 분리','훈련 장소 추천 및 모바일 설정 여백 개선'],['Skip previously saved daily metrics','Speed supersets (2–5 exercises)','Separate speed mode and training section','Location suggestions and mobile settings spacing']],
 ['3.13.3',['더보기 메뉴 고정 및 화면 설정 버튼 개선','보안 로그인 유지 토글과 계정 관리 구분','홈 캘린더 오늘 이동 및 화살표 통일','설정형 데이터 보관함 탐색'],['Pinned More menu and appearance controls','Sign-in toggle and separated account management','Calendar return-to-today and consistent arrows','Settings-style archive navigation']],
 ['3.13.2-preview',['세션 전체 수정 및 하루 훈련 수정 제거','일간·주간·월간·연간 캘린더 및 같은 기간 훈련 통계 연동'],['Full session editing and removal of Edit Day','Daily, weekly, monthly and yearly calendars with synchronized training statistics']],
 ['3.13.1-preview',['PC More 메뉴 및 모바일 프로필 메뉴 개선','PC 분할 설정 및 모바일 세부 페이지','데이터 보관함 선택 표시와 날짜별 기록 그래프 개선'],['Desktop More and mobile profile menu','Split settings on desktop, detail pages on mobile','Archive selection state and dated record charts']],
 ['3.13.0-preview',['프로필 상단 유지 및 중복 카드 정리','프로필 수정·기록 아카이브 통합','공통 햄버거 메뉴 및 일일 체중 연동'],['Preserve profile header and simplify cards','Edit Profile and unified View Archive','Shared profile menu and daily weight link']],
 ['3.12.4',['스피드 인라인 순서 변경','플라이오메트릭 종목별 세트 번호 초기화','종합 및 스피드 RPE 정리'],['Inline speed reordering','Plyometrics set numbering per exercise','Overall and speed RPE cleanup']],
 ['3.12.2',['토너먼트 라운드 정식 명칭 및 제목 정렬'],['Full tournament round names and heading alignment']],
 ['3.12.1',['대회 브래킷 및 누락 순위 산출'],['Tournament bracket and calculated missing rankings']],
 ['3.12.0',['대회 결과 정렬 및 검증, 토너먼트 접기, 결과 교체'],['Competition ranking, validation, tournament accordions and replacement']],
 ['3.11.34-preview',['임시저장 복원 함수 접근 오류 수정'],['Fix draft restore function scope']],
 ['3.11.33-preview',['검색 날짜 및 부분훈련 구간 표시, 동기화 중 입력 보호'],['Search dates and segments; protect active entry during sync']],
 ['3.11.32-preview',['임시저장 데이터 구조 개편 및 수정 상태 분리'],['Structured draft data and isolated editing state']],
 ['3.11.31-preview',['임시저장 복원 보호 및 세트별 RPE 선택 버튼'],['Draft restore safeguards and set RPE buttons']],
 ['3.11.29-preview',['메인 웨이트 세트별 입력 및 임시저장 개선'],['Main weight set entry and draft changes']],
 ['3.11.26',['운영 배포 파일 및 버전 표기 정정'],['Production package and version consistency fix']],
 ['3.11.25',['대회 검색 카드 디자인 정리 및 본섭 인증 적용'],['Competition cards and production authentication']],
 ['3.11.24',['대회 검색 화면의 중복 미참가 대회 추가 버튼 제거'],['Removed redundant add button from competition search']],
 ['3.11.23',['달력 추가 버튼 위치 및 문구 통일'],['Aligned calendar add buttons and labels']],
 ['3.11.22',['달력 버튼 통일, 본인 기록 입력 안내, 선수 기록 추이 및 대회 상세 개선'],['Calendar buttons, personal import feedback, performance trend and competition details']],
 ['3.11.21',['대회 결과 적용 누락 방지 및 선수 대회 이력 개선'],['Prevent unapplied imports and improve athlete competition history']],
 ['3.11.20',['대회 날짜 이동 및 기존 대회 선택 제거'],['Move competition dates and remove existing event selector']],
 ['3.11.19',['종합 경기 결과 가져오기 및 본인 경기 자동 입력'],['Combined results and automatic personal attempts']],
 ['3.11.18',['저장된 대회 수정 및 테마별 글자 대비 개선'],['Edit saved competitions and improve theme contrast']],
 ['3.11.14',['대회 CSV/JSON 가져오기 및 선수 검색·통계'],['Competition import and athlete search/statistics']],
 ['3.11.13',['2·4 레인 선택 및 예선 자동 구성','훈련·대회 하단 저장 버튼 통일'],['Lane selection and automatic qualification layout','Shared bottom save actions']],
 ['3.11.12',['대회 시도 추가 수정 및 장소 1:1:2 배치','풀루트 FS 버튼 표시 수정'],['Fix competition attempt entry and location layout','Fix full-route FS visibility']],
 ['3.11.11',['대회 시도 상태 F / FS / N 적용','일반 풀루트 F / FS / N / S 한 줄 배치 및 FS 기록·통계 구분'],['Competition: F / FS / N','Full-route training: F / FS / N / S in one row; track false starts separately']],
 ['3.11.10',['대회 입력을 일반 훈련 레이아웃과 통일','풀루트 시도 카드와 추가·삭제·저장 버튼 스타일 통일'],['Align competition and workout entry layouts','Reuse full-route attempt cards and consistent action buttons']],
 ['3.11.9',['훈련·대회 입력 경로 분리 및 자동 전환 오류 수정'],['Fix workout and competition entry routing']],
 ['3.11.5',['공통 기록 입력 및 대회 달력 표시 개선'],['Shared record entry and competition calendar labels']],
 ['3.11.4',['업데이트 확인 및 캐시 다운로드 개선'],['Faster update checks and cache downloads']],
 ['3.11.3',['대회 독립 입력 및 임시 저장'],['Independent competition entry and drafts']],
 ['3.11.2',['대회 전용 입력 및 장소 자동완성','라운드별 시작 시각'],['Competition entry and venue suggestions','Round start times']],
 ['3.11.1',['홈 화면 버전 표시 추가'],['Home screen version label']],
 ['3.11.0',['대회 기록 진입 화면 및 대회별 결과 요약'],['Competition entry and event result summary']],
 ['3.10.7',['오프라인 캐시 및 업데이트 관리 개선'],['Improve offline cache and update management']],
 ['3.10.6',['다국어 및 디자인 리소스 분리'],['Separate localization and design resources']],
 ['3.10.5',['프로필 및 설정 모듈 분리'],['Separate profile and settings modules']],
 ['3.10.4.1',['DEV 관리자 아이디 로그인 지원'],['DEV administrator ID sign-in']],
 ['3.10.4',['통계 및 히트맵 모듈 분리'],['Separate statistics and heatmap modules']],
 ['3.10.3',['캘린더 및 날짜 상세 모듈 분리'],['Separate calendar and day overview modules']],
 ['3.10.2',['훈련 입력 및 종목별 훈련 모듈 분리'],['Separate workout entry and sport-specific training modules']],
 ['3.10.1',['공통 도구, 계정 저장소, 데이터베이스 및 인증 코드 분리'],['Separate common utilities, account storage, database and authentication']],
 ['3.10.0',['HTML·CSS·JS 기본 분리 및 오프라인 캐시 확장'],['HTML, CSS and JS separation; offline cache expansion']],
 ['3.9.9',['설정 SVG 아이콘 및 영문 표기 개선','운동명 정규화'],['Settings SVG icon and English labels','Exercise name normalization']],
 ['3.9.8',['PC 사이드바 실제 로고 적용','PC 프로필 및 설정 본문 전환'],['Original desktop brand logo','Desktop profile and settings content layout']],
 ['3.9.7',['PC 사이드바 500px부터 표시 및 메뉴 글씨 수정','ABOUT DELTA LOG 기존 브랜드 로고 적용'],['Desktop sidebar from 500px and visible menu labels','Original brand logo in ABOUT DELTA LOG']],
 ['3.9.6',['PC 좌측 네비게이션 및 설정 바로가기','모바일 하단 네비게이션 유지'],['Desktop expandable sidebar and settings shortcut','Mobile bottom navigation retained']],
 ['3.9.5',['프로필 사진 확대 및 좌측 정렬','기록 및 계정 정보 간격 개선'],['Larger left-aligned profile photo','Compact record and account layout']],
 ['3.9.4',['웨이트 1RM PB·SB 조회 및 등록','프로필 사진 정렬 및 로그아웃 개선'],['Weight 1RM PB/SB management','Profile alignment and logout improvements']],
 ['3.9.3',['프로필 뒤로가기 오류 수정'],['Fix profile back navigation']],
 ['3.9.2',['프로필 및 최고기록 관리 페이지 개편'],['Profile and record management pages']],
 ['3.9.1',['프로필, 체중 통계, 인바디 관리, 앱 정보 및 업데이트 이력 보완'],['Profile, weight statistics, InBody management, app information and changelog refinements']],
 ['3.9.0',['PC 사이드바, 신체 기록, 순기록 PB·SB 및 앱 정보'],['Desktop sidebar, body records, net PB/SB and app information']],
 ['3.8.0',['프로필 PB·SB 및 훈련 일괄 수정'],['Profile PB/SB and bulk workout editing']],
 ['1.45.1',['수면 CSV·JSON 병합 및 중복 처리'],['Sleep CSV/JSON merge and duplicate policy']],
 ['1.45.0',['이달의 요약 카드 간소화','풀루트 4열 입력과 PB 수행률','훈련·공식 PB 이력','다일 대회 일정, D-DAY, 라운드별 기록과 연도별 성적'],['Compact monthly cards','Full route time, RT, net and PB %','Training and official PB history','Multi-day events, countdowns, rounds and annual results']],
 ['1.43.3',['세트 카드 통일','요약 번역 개선','사용자 지정 기간'],['Unified set cards','Summary language improvements','Custom date range']],
 ['1.43.2',['수행순서별 메인·보조 표시와 기본 보기 설정','캘린더 아래 해당 월 요약 펼치기'],['Exercise roles and default weight view','Collapsible summary for the displayed calendar month']],
 ['1.43.1',['월별 훈련 요약과 종목 필터','여러 종목 한 번에 저장 · 세트와 EA 복사 및 기억','EA 볼륨 계산 · 운동 순서 변경 · 분류별/수행순서별 보기','종목·세트 합계와 캘린더 색상 개선'],['Monthly workouts and sport filters','Batch exercise entry, set copying and EA memory','EA volume, drag reordering and grouped or chronological views','Exercise and set totals, calendar colors']], ['1.42.17',['웨이트 종목 연속 추가'],['Save and add another weight exercise']],
 ['1.42.16',['날짜 상세 좌우 스와이프 및 날짜 선택'],['Swipe and date picker in daily details']],
 ['1.42.15',['날짜 상세에서 전날·다음날 이동'],['Previous and next day navigation in daily details']],
 ['1.42.14',['설정 위치 및 관리자 화면 복원','데이터 내보내기·불러오기 명칭 변경'],['Restore settings and admin screen','Rename data export and import']],
 ['1.42.13',['날짜별 1RM 이력 및 수동 강도 입력'],['Dated 1RM history and manual intensity']],
 ['1.42.12',['운동별 1RM 등록 및 신규 최고 중량 자동 갱신'],['Register exercise 1RM and automatically update new maximum loads']],
 ['1.42.11',['웨이트 최대 중량 대비 비율 선택 입력 추가'],['Optional weight percentage of 1RM']],
 ['1.42.10',['다크 모드 F/N/S 버튼 글자 대비 및 굵기 개선'],['Improve dark mode F/N/S button contrast and weight']],
 ['1.42.9',['기록 없는 기간에도 그래프 선 연결'],['Connect chart lines across missing periods']],
 ['1.42.8',['평균 반응속도 삭제','차트 범례 정렬 및 단독 기록 표시 개선'],['Remove average reaction time','Align chart legend and improve isolated points']],
 ['1.42.7',['스피드 차트 기간별 집계 및 디자인 개선','최고 반응속도 삭제'],['Responsive grouped speed charts','Remove best reaction time']],
 ['1.42.6',['과거 기록 성공률 집계 제외 및 배지 표시','반응속도 추이 삭제'],['Exclude historical attempts from outcome statistics; add badge','Remove reaction trend']],
 ['1.42.5',['과거 훈련 기록 병합 가져오기'],['Merge historical workouts']],
 ['1.42.4',['설정 버튼 위치 조정','관리자 패널을 설정 하위 화면으로 분리'],['Repositioned settings button','Separate admin screen within settings']],
 ['1.42.3',['웨이트 세트 카드 간소화','기존 훈련에 세트 추가'],['Compact weight set cards','Add sets to existing workouts']],
 ['1.42.2',['로그인 유지 스위치 수정','다크모드 흰색 로고 적용'],['Fix stay signed in switch','White logo in dark mode']],
 ['1.42.1',['업데이트 공지에 현재 버전만 표시'],['Show only the current version in update notices']],
 ['1.42.0',['영문 표시 개선','버전별 업데이트 내역','웨이트 및 슈퍼세트 접이식 표시','프로필 사진 개선'],['English display fixes','Expandable release history','Expandable weights and supersets','Profile photo improvements']],
 ['1.41.0',['오프라인 실행 및 동기화 상태','설정 화면 분리','세트 추가 버튼 개선'],['Offline launch and sync status','Separate settings screen','Improved add-set buttons']],
 ['1.40.0',['라이트·다크·시스템 모드','프로필 스와이프 시트','관리자 및 훈련 기록 가독성 개선','부분 구간 추가 및 정렬','히트맵 및 홈 색상 개선'],['Light, dark and system appearance','Swipe-to-dismiss profile sheet','Improved admin and workout readability','Updated and sorted speed segments','Heatmap and home color improvements']],
 ['1.39.3',['최근 훈련 및 캘린더 상세 기록 가독성 개선'],['Improved recent workout and calendar detail readability']],
 ['1.39.2',['하단 프로필 탭 복원 및 선택 버튼 색상 통일'],['Restored profile tab and unified selected button colors']],
 ['1.39.1',['하단 글라스 내비게이션','프로필 뒤로가기 및 사진 변경 개선'],['Glass navigation','Profile back button and photo picker improvements']],
 ['1.39.0',['새 로고 적용','라이트 모드 및 홈 프로필 버튼'],['New logo','Light mode and home profile button']],
 ['1.38.2',['업데이트 안내 버튼 색상 통일','업데이트 내역 언어별 표시'],['Unified update button color','Language-specific changelog']],
 ['1.38.1',['훈련일수 기간 대비 표시 및 히트맵 범례 개선'],['Training days relative to period length and improved heatmap legend']],
 ['1.38.0',['실수 히트맵 개편: 도달 여부 확인, 실수율, 필터 및 추세 분석'],['Error heatmap: verified reach, error rates, filters and trends']],
 ['1.37.3',['성공 통계 파란색 적용'],['Blue success statistics']],
 ['1.37.2',['선택된 캘린더 탭과 날짜만 파란색 적용'],['Blue selected calendar tab and date only']],
 ['1.37.0',['기간별 훈련 통계','엑셀레이트 및 웨이트 스피드','중량별 통계','업데이트 내역 및 안내'],['Period-based training statistics','Accelerate and weighted speed','Load statistics','Changelog and update notice']]
];
const card=document.createElement('div');card.className='card';card.id='deltaChangelog';card.innerHTML='<details><summary></summary><div class="release-notes"></div></details>';$('profile').append(card);
const [currentVersion,currentKo,currentEn]=releaseNotes[0];
const dialog=document.createElement('dialog');dialog.id='deltaUpdate';dialog.innerHTML='<h2>DELTA LOG V'+currentVersion+'</h2><div class="release-notes"></div><button class="primary" type="button"></button>';document.body.append(dialog);
// One summary per minor version. Keep all original notes, including preview and hotfix labels.
const groupSummaries={
 '3.15':[
  ['홈에서 오늘의 훈련과 임시저장 기록을 확인하고 선택한 날짜에 훈련을 추가할 수 있어요.','낮잠을 포함한 수면 시간 계산, 주 시작 요일 설정, 자동 로그인 복원을 개선했어요.','스피드 횟수와 세트 복사, 웨이트 초 단위, 볼더링 메모, 기간별 최고기록을 지원해요.','로그와 허브의 화면을 정리하고 프로필 사진 연동과 생년월일 입력을 개선했어요.'],
  ['Start a workout on the selected date or resume drafts from Home.','Sleep totals include naps. Choose the first weekday and retry stalled sign-in.','Set attempt counts, copy reps, time sets, log bouldering notes and compare period bests.','Updated LOG and HUB layouts, linked portraits and birth date entry.']],
 '3.14':[
  ['DELTA HUB에서 국내외 대회 결과, 선수 기록, 시즌 포인트와 세계랭킹을 볼 수 있어요.','선수 프로필을 연결하고 대회 결과를 가져와 캘린더에서 확인하거나 수정할 수 있어요.','모바일 화면 이동과 웨이트·스프린트 입력을 개선하고 오류 제보함을 추가했어요.'],
  ['Browse domestic and international results, athlete profiles, season points and world rankings in HUB.','Link an athlete, import results and review or edit competitions in the calendar.','Improved mobile navigation, weight and sprint entry, and added feedback tools.']],
 '3.13':[
  ['세션 안에서 운동 순서를 바꾸거나 다른 세션으로 옮기고, 훈련 메모와 시도 메모를 따로 남길 수 있어요.','스프린트를 별도 종목으로 분리하고 스피드 슈퍼세트, 실수 구간과 히트맵을 개선했어요.','훈련 검색, 프로필과 설정, 앱 사용 설명서와 업데이트 확인을 정리했어요.'],
  ['Reorder or move exercises across sessions and keep workout and attempt notes separate.','Added a sprint category and improved speed supersets, error regions and heatmaps.','Updated search, profile, settings, user guide and update checks.']],
 '3.12':[['대회 결과 검증과 토너먼트 대진표, 누락 순위 계산, 스피드 훈련 순서 변경을 개선했어요.'],['Improved result checks, tournament brackets, missing ranks and speed exercise ordering.']],
 '3.11':[['대회와 훈련 입력 흐름을 통일하고 캘린더, 세션 수정, 임시저장 복원을 개선했어요.'],['Unified competition and workout entry and improved the calendar, session edits and draft recovery.']],
 '3.10':[['훈련·캘린더·통계·프로필 기능을 분리하고 오프라인 캐시와 앱 업데이트를 개선했어요.'],['Separated workout, calendar, statistics and profile modules and improved offline updates.']],
 '3.9':[['PC 사이드바와 모바일 설정을 다듬고 프로필에서 신체 기록과 개인·시즌 최고기록을 관리할 수 있게 했어요.'],['Updated desktop and mobile navigation and added body measurements and personal and season records to Profile.']],
 '1.42':[['웨이트 연속 입력과 세트 기록, 최대 중량 대비 비율, 과거 훈련 기록 병합을 개선했어요.'],['Improved weight sets, consecutive exercises, 1RM percentages and merging past records.']]
};
const releasesByMinor=new Map();
for(const entry of releaseNotes){
 const key=entry[0].split('.').slice(0,2).join('.');
 if(!releasesByMinor.has(key))releasesByMinor.set(key,[]);
 releasesByMinor.get(key).push(entry);
}
function renderReleaseNotes(){
 const ko=document.documentElement.lang==='ko',i=ko?1:2;
 const notes=[...releasesByMinor].map(([key,versions])=>{
  const oldest=versions.at(-1)[0],latest=versions[0][0];
  const range=oldest===latest?latest:oldest+' – '+latest;
  const summary=groupSummaries[key]?.[i-1]||versions.map(v=>v[i].join(' · '));
  const full=versions.map(v=>'<dt>V'+v[0]+'</dt><dd>'+v[i].join(' · ')+'</dd>').join('');
  return '<section class="release-version" data-minor="'+key+'"><header><strong>V'+key+'</strong><small>'+range+'</small></header><ul>'+summary.map(line=>'<li>'+line+'</li>').join('')+'</ul>'+
   (versions.length>1?'<details><summary>'+(ko?'세부 내역':'Patch notes')+' ('+versions.length+')</summary><dl>'+full+'</dl></details>':'')+'</section>';
 }).join('');
 card.translate=false;
 card.querySelector('summary').textContent=(ko?'업데이트 내역':'Changelog')+' · V'+currentVersion;
 card.querySelector('.release-notes').innerHTML='<details open><summary>GEN 03 · DELTA LOG</summary>'+notes+'</details><details><summary>GEN 02 · KANGPLAYER LOG</summary><p>'+(ko?'2026.12.13 이전 · 상세 이력 미확인':'Before rebrand · Unverified history')+'</p></details><details><summary>GEN 01 · ATHLOG</summary><p>2026.12.05 · '+(ko?'상세 이력 미확인':'Unverified history')+'</p></details>';
 dialog.querySelector('.release-notes').innerHTML='<ul>'+ (ko?currentKo:currentEn).map(t=>'<li>'+t+'</li>').join('')+'</ul>';dialog.querySelector('button').textContent=ko?'확인':'OK';}
renderReleaseNotes();new MutationObserver(renderReleaseNotes).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});


dialog.querySelector('button').onclick=()=>dialog.close();
sync();homeStats();loadStats();
})();