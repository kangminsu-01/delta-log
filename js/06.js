
(function(){
const home=$('home'), entry=document.createElement('section');entry.id='entryPage';entry.className='page';home.after(entry);entry.append($('formCard'));
const cal=$('calendarPage');for(const card of [...cal.querySelectorAll(':scope > .card')])home.insertBefore(card,$('recentWorkouts').parentElement);cal.hidden=true;
const admin=$('adminPanel'), ap=document.createElement('section');ap.id='adminPage';ap.className='page';$('profile').after(ap);ap.innerHTML='<h1>ADMIN PANEL</h1><button type="button" onclick="openPage(\'profile\')">BACK</button>';ap.append(admin);const ab=document.createElement('button');ab.id='deltaAdminEntry';ab.textContent='ADMIN PANEL';ab.onclick=()=>openPage('adminPage');$('profile').prepend(ab);new MutationObserver(()=>ab.hidden=admin.hidden).observe(admin,{attributes:true});ab.hidden=admin.hidden;
$('profile').insertAdjacentHTML('beforeend','<div class="card"><h2>STRATEGY</h2><textarea id="strategyNotes" placeholder="TRAINING STRATEGY"></textarea><button type="button" id="saveStrategy">SAVE STRATEGY</button></div>');
$('saveStrategy').onclick=()=>{profile.strategy=$('strategyNotes').value;accountStore.setItem('trainingProfile',JSON.stringify(profile));};
const oldLoad=loadProfile;loadProfile=function(){oldLoad();$('strategyNotes').value=profile.strategy||'';};loadProfile();
const numeric=e=>{const t=e.target;if(!e.isTrusted||!(t instanceof HTMLInputElement)||t.readOnly)return;if((t.id==='time'||t.dataset.field==='time'||t.dataset.speedStatusInput==='full')&&/^(?:F|FS|N|S)$/i.test(t.value.trim()))return;if(t.id==='time'||t.dataset.field==='time'||['numeric','decimal'].includes(t.inputMode)||t.type==='number'){let v=t.value.replace(/[^0-9.]/g,'');const [a,...b]=v.split('.');t.value=a+(b.length?'.'+b.join(''):'');}};document.addEventListener('input',numeric,true);
const es=$('errorStatus');makeFailureButtons(es,()=>es.dispatchEvent(new Event('change')));
// RPE: 모바일 소수점 키패드, 방향키 1단위 증감 (1~10).
$('rpe').addEventListener('keydown',e=>{if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();const n=Number(e.target.value);e.target.value=String(Math.max(1,Math.min(10,(e.target.value===''? (e.key==='ArrowUp'?0:11):n)+(e.key==='ArrowUp'?1:-1))));e.target.dispatchEvent(new Event('input',{bubbles:true}));});
const approval=$('approvalActions');approval.insertAdjacentHTML('afterbegin','<div class="login-spinner"></div>');$('retryAuth').textContent='RETRY';
// 종목별 승인된 PNG 아이콘 (투명 배경, 160px)
const workoutIcons={"bouldering": "./assets/category-bouldering.png", "plyometrics": "./assets/category-plyometrics.png", "running": "./assets/category-running.png", "speed": "./assets/category-speed.png", "weights": "./assets/category-weights.png"};
// 종목별 아이콘 선택
window.fitnessIcon=function fitnessIcon(category){const k=String(category).toLowerCase();const src=workoutIcons[k]||workoutIcons[({weight:"weights",run:"running",sprint:"running",boulder:"bouldering"})[k]];return src?`<img src="${src}" alt="" width="44" height="44">`:"●";}
// 홈 최근 훈련: 날짜 아래 세션과 종목을 배치하고 스피드는 훈련 순서대로 표시한다.
// 최근 훈련 다중 선택: 카드 단위로 선택하고 한 번에 삭제한다.

const originalRecent=renderRecent;
renderRecent=function(){
    if(typeof renderSpeedSummary!=='function')return originalRecent();
    renderDayCards($('recentWorkouts'),workouts,5);

};
window.renderDayCards=function(recent,source,limit){
    const days=new Map();
    for(const workout of sorted(source)){
        if(!days.has(workout.date)){
            if(days.size===limit)break;
            days.set(workout.date,[]);
        }
        days.get(workout.date).push(workout);
    }
    recent.replaceChildren();
    if(!days.size){recent.textContent='No workouts recorded.';return;}

    for(const [date,rows] of days){
        const day=document.createElement('section');
        day.className='recent-day';day.dataset.date=date;
        const heading=document.createElement('h3');
        heading.textContent=date;
        day.append(heading);
        recent.append(day);
        const sessions=[...new Set(rows.map(w=>String(w.sessionNumber||'unassigned')))].sort();
        for(const session of sessions){
            const group=document.createElement('div');
            group.className='recent-session';group.dataset.session=session;
            if(sessions.length>1||session!=='1'){
                const label=document.createElement('h4');
                label.textContent=session==='unassigned'?'Unassigned session':'Session '+session;
                group.append(label);
            }
            day.append(group);
            const items=rows.filter(w=>String(w.sessionNumber||'unassigned')===session);
            appendSessionNotes(group,items,date,session,false);
            renderSpeedSummary(items.filter(w=>w.category==='Speed'),group);
            const categories=new Map();
            for(const workout of items){
                if(workout.category==='Speed')continue;
                const key=JSON.stringify([workout.category,workout.runType||'']);
                if(!categories.has(key))categories.set(key,[]);
                categories.get(key).push(workout);
            }
            for(const workouts of categories.values())renderRecentActivity(workouts,group);
        }
    }
};

function renderRecentActivity(rows,group){
    const workout=rows[0];
    let count=rows.length+' records';
    const notes=[];
    let title=workout.category;
    if(workout.category==='Weights'){
        count=weightTotals(rows);


        // 상위 요약에는 종목과 세트 수만 표시한다. 개별 세트의 REP은 유지.
    }else if(isRunningCategory(workout.category)){
        title=workout.runType||'RUNNING';
        const meters=rows.reduce((total,w)=>total+(Number(w.distance)||0),0);
        count=title==='RUNNING'?Number((meters/1000).toFixed(2))+' km':meters+' m';
        notes.push(rows.length+' RUNS');
        if(title==='FLY'){
            const known=rows.filter(w=>w.flyAccelDistance!=null);
            const accel=known.reduce((total,w)=>total+(Number(w.flyAccelDistance)||0),0);
            if(known.length===rows.length&&rows.length){count=noteT('본구간 ','Main ')+meters+' m';notes.push(noteT('가속구간 ','Acceleration ')+accel+' m');}
            else if(known.length){notes.push(noteT('가속구간 (입력된 기록) ','Acceleration (recorded) ')+accel+' m');}
        }else if(title==='TEMPO'){
            const intensities=[...new Set(rows.map(w=>w.runTempoPercent).filter(v=>v!=null))].sort((a,b)=>a-b);
            if(intensities.length)notes.push(intensities.map(v=>v+'%').join(' / '));
        }
    }
    const card=document.createElement('details');
    card.className='fitness-card';
    const head=document.createElement('summary');
    head.innerHTML='<span class="fitness-icon">'+fitnessIcon(workout.category)+'</span><span class="recent-info"><span class="recent-line"><strong>'+esc(title)+'</strong><span class="recent-count">'+esc(count)+'</span></span>'+ (notes.length?'<span class="recent-meta">'+notes.map(note=>'<span>'+esc(note)+'</span>').join(' · ')+'</span>':'')+'</span>';
    const body=document.createElement('div');
    card.append(head,body);
    group.append(card);
    if(workout.category==='Weights') renderWeightSummary(rows,body);else renderWorkouts(rows,body);
    window.addRecentDelete(body,rows);
}
renderAll();
})();
