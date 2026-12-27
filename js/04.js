let workouts = load('trainingWorkouts', []), profile = load('trainingProfile', {}), editingId = null, period = 0, selectedDate = today(), currentMonth = new Date();
// 기존 종목명 호환 처리
function normalizeCategory(w){
 const category=({'\uC2A4\uD53C\uB4DC':'Speed','\uC6E8\uC774\uD2B8':'Weights','\uD2B8\uB799':'Running','\uB2EC\uB9AC\uAE30':'Running','\uBCFC\uB354\uB9C1':'Bouldering','\uAE30\uD0C0':'Other'}[w.category]||w.category);
 // 기존 단거리 기록은 식별자, 기록, 메모 등 원본 데이터를 유지하고 종목만 분리한다.
 const type=String(w.runType||w.exercise||'').trim().toUpperCase();
 if(category==='Running'&&isSprintType(type))return {...w,category:'Sprint',runType:type};
 return {...w,category};
}
if (!Array.isArray(workouts)) workouts=[]; else workouts=workouts.map(normalizeCategory);

// 종합 RPE만 정리하고 웨이트 메인 세트의 RPE는 보존한다.
function cleanAggregateRpe(w){
    const next={...w};
    if(!(next.category==='Weights' && next.weightRole==='main')) delete next.rpe;
    return next;
}
// 훈련 기록 저장
function persist(next) {
    // 세션 수정 미리 검증은 신규 입력과 동일한 변환 경로를 통과하지만 DB에는 쓰지 않는다.
    if(typeof window.deltaSessionBatchCapture==='function'){window.deltaSessionBatchCapture(next);return false;}
    next=next.map(cleanAggregateRpe);
    try {
        accountStore.setItem('trainingWorkouts', JSON.stringify(next));
        // 신규 또는 수정된 웨이트 기록의 최고 중량을 1RM에 반영
        const previous = new Map(workouts.map(w=>[String(w.id),w]));
        const history=rmHistory(); let changed=false;
        // 날짜 정정 시 이전 날짜에 자동 생성된 1RM이 남지 않도록 원본과 정확하게 일치하는 항목만 정리한다.
        // 수동/기존값 및 같은 날짜에 남아 있는 동일 1RM은 보존한다.
        for(const w of next){const old=previous.get(String(w.id));if(!old||old.category!=='Weights'||old.date===w.date||Number(old.reps)!==1)continue;
            const k=rmKey(old.exercise),value=Number(old.weight),entry=(history[k]||[]).find(x=>x.source==='auto'&&x.date===old.date&&Number(x.value)===value);
            if(!entry||next.some(x=>x.category==='Weights'&&rmKey(x.exercise)===k&&x.date===old.date&&Number(x.reps)===1&&Number(x.weight)===value))continue;
            history[k]=history[k].filter(x=>x!==entry);changed=true;
            const remaining=next.filter(x=>x.category==='Weights'&&rmKey(x.exercise)===k&&x.date===old.date&&Number(x.reps)===1).map(x=>Number(x.weight)).filter(Number.isFinite);
            const best=Math.max(0,...remaining);if(best>(rmAt(k,old.date,history)||0))rmPut(history,k,old.date,best,'auto');
        }
        // 훈련 날짜 기준으로 최고 중량 갱신 (과거 기록은 미래 기준에 영향 없음)
        for(const w of [...next].sort((a,b)=>String(a.date).localeCompare(String(b.date)))){const old=previous.get(String(w.id)),k=rmKey(w.exercise),v=Number(w.weight);if(w.category!=='Weights'||Number(w.reps)!==1||!k||!w.date||!Number.isFinite(v)||v<=0||(old&&old.weight===w.weight&&old.exercise===w.exercise&&old.date===w.date&&old.category===w.category))continue;const base=rmAt(k,w.date,history);if(v>(base||0)){rmPut(history,k,w.date,v,'auto');changed=true;}}
        workouts = next;
        if(changed){try{saveRMHistory(history);}catch(e){alert('Workout saved, but 1RM update failed.');}}
        return true;
    }
    catch {
        alert('Unable to save. Check browser storage.');
        return false;
    }
}
const opts = a => a.map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join('');
$('category').innerHTML = opts(categories);$('category').querySelector('option[value=Bouldering]').textContent='Bouldering & Endurance';
$('searchCategory').innerHTML = '<option value="">All categories</option>' + opts(categories);$('searchCategory').querySelector('option[value=Bouldering]').textContent='Bouldering & Endurance';

const pages=['feed','home','entryPage','statistics','search','profile'];
const labels=['Home','Calendar','Add workout','Summary','Search','Profile'];
const icons=[
 '<path d="M3 10L12 3L21 10V21H15V14H9V21H3Z"/>',
 '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3V7M17 3V7M3 10H21"/>',
 '<path d="M12 5V19M5 12H19"/>',
 '<path d="M4 20V4M4 20H21M8 16V12M13 16V7M18 16V3"/>',
 '<circle cx="10" cy="10" r="6"/><path d="M15 15L21 21"/>',
 '<circle cx="12" cy="8" r="4"/><path d="M4 21C4 12 20 12 20 21"/>'
];
$('nav').innerHTML=pages.map((p,i)=>`<button type="button" class="nav-button ${i===0?'active':''}" data-page="${p}" aria-label="${labels[i]}" title="${labels[i]}" onclick="deltaTabTap('${p}')"><svg aria-hidden="true" viewBox="0 0 24 24">${icons[i]}</svg>${p==='profile'?'<img id="navAvatar" hidden alt="">':''}</button>`).join('');
// 페이지 전환
// 이전 화면의 검색 조건, 펼침 상태 및 스크롤 위치 보존
let entryOrigin=null;
function captureOrigin(){const page=document.querySelector('.page.active');if(!page||page.id==='entryPage')return;entryOrigin={id:page.id,y:window.scrollY,selectedDate,currentMonth:new Date(currentMonth),details:[...page.querySelectorAll('details')].map(d=>d.open)};}
let deltaSwipeRefreshTimer=0,deltaSwipeIdle=0;
function repeatTab315(p){
 const page=document.querySelector('.page.active');
 if(window.deltaDesktopProfile?.matches||!page||!(page.id===p||(p==='entryPage'&&page.id==='independentCompetition')))return false;
 if(window.deltaSwipeNavigation?.isInteracting())return false;
 const behavior=matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth';
 if(page.scrollTop>0)page.scrollTo({top:0,behavior});
 window.scrollTo({top:0,behavior});
 return true;
}
// The + and profile buttons also have capture handlers. Avoid resetting a live form on a repeated tap.
document.addEventListener('click',e=>{
 const b=e.target.closest?.('#nav .nav-button');
 if(b&&['entryPage','profile'].includes(b.dataset.page)&&repeatTab315(b.dataset.page)){
  e.preventDefault();e.stopImmediatePropagation();
 }
},true);
function deltaTabTap(p){
    if(repeatTab315(p))return;
    const tabs=['feed','home','statistics','search'],nav=window.deltaSwipeNavigation;
    if(approved&&nav&&tabs.includes(p)&&tabs.includes(document.querySelector('.page.active')?.id)){
        if(document.querySelector('.page.active')?.id===p&&!nav.isInteracting())return;
        return nav.runFast(()=>openPage(p));
    }
    return openPage(p);
}
function openPage(p) {
    window.deltaLogPager?.cancel();
    if(p==='entryPage')captureOrigin();
    if(p==='profile' && $('renameExercise')) refreshRename();
    const fast=window.deltaSwipeNavigation?.isSwitching()&&['feed','home','statistics','search'].includes(p);
    clearTimeout(deltaSwipeRefreshTimer);
    if(deltaSwipeIdle&&window.cancelIdleCallback)window.cancelIdleCallback(deltaSwipeIdle);
    document.querySelectorAll('.page').forEach(e => e.classList.toggle('active', e.id === p));
    document.querySelectorAll('.nav-button').forEach(e => e.classList.toggle('active', e.dataset.page === p));
    window.deltaLogPager?.sync(p);
    if(fast){
        // Every existing tab already has a rendered DOM; reveal it immediately.
        // Coalesce the expensive all-page refresh after the user stops swiping.
        const refresh=()=>{
            if(!approved||document.querySelector('.page.active')?.id!==p)return;
            if(window.deltaSwipeNavigation?.isInteracting()){deltaSwipeRefreshTimer=setTimeout(refresh,80);return;}
            renderAll();
        };
        deltaSwipeRefreshTimer=setTimeout(()=>{
            if(window.requestIdleCallback)deltaSwipeIdle=window.requestIdleCallback(refresh,{timeout:750});
            else refresh();
        },280);
        window.scrollTo({top:0,behavior:'instant'});
    }else{
        renderAll();
        window.scrollTo(0, 0);
    }
}

// 한글 조합 중에는 입력값을 변형하지 않는다. 영문명은 기존 대문자 규칙 유지.
$('exercise').addEventListener('input', e=>{if(!e.isComposing)e.target.value=e.target.value.toUpperCase();});
$('exercise').addEventListener('compositionend', e=>e.target.value=e.target.value.normalize('NFC').toUpperCase());
$('failurePosition').addEventListener('input', e=>e.target.value=e.target.value.toUpperCase().replace(/[^\x20-\x7E]/g, ''));
for (const id of [
    'reps', 'sets', 'reaction'
])
    $(id).addEventListener('input', e => {
        e.target.value = e.target.value.replace(/\D/g, '');
        calculateNetTime();
    });
for (const id of [
    'weight', 'rpe', 'profileHeight', 'profileWeight', 'dailyWeight'
])
    $(id).addEventListener('input', e => {
        let [a, ...b] = e.target.value.replace(/,/g, '.').replace(/[^0-9.]/g, '').split('.');
        const sanitized = a + (b.length ? '.' + b.join('') : '');
        if (e.target.value !== sanitized) {const caret=e.target.selectionStart;const removed=e.target.value.length-sanitized.length;e.target.value=sanitized;if(caret!==null)e.target.setSelectionRange(Math.max(0,caret-removed),Math.max(0,caret-removed));}
        calculateNetTime();
    });

