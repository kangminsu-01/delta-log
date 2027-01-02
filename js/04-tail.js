/* ========================================
   29. Search
======================================== */
// 입력 중에는 전체 DOM을 다시 만들지 않고, 한글 조합이 끝난 후 검색한다.
let searchTimer=null, searchComposing=false, searchIndexRows=null, searchIndexProfile=null, searchIndex=[];
function buildTrainingSearchIndex(rows,p){
 const notes=p?.trainingNotes||{},firstSession=new Map();
 for(const w of rows){if(w.meetId)continue;const sn=String(w.sessionNumber||'unassigned'),old=firstSession.get(w.date);if(!old||sn.localeCompare(old,undefined,{numeric:true})<0)firstSession.set(w.date,sn);}
 return rows.map(w=>{
  const sn=String(w.sessionNumber||'unassigned'),note=notes.sessions?.[JSON.stringify([String(w.date),sn])],legacy=firstSession.get(w.date)===sn?notes.days?.[w.date]:'';
  const code=String(w.attemptCode||'').toUpperCase()|| (w.failed?'F':w.category==='Speed'&&w.time==null?'N':'');
  const parts=[w.exercise,w.category,w.date,w.memo,note,legacy,w.location,w.failurePosition,code,w.speedType,w.speedSub,w.partStart,w.partEnd,[w.partStart,w.partEnd].filter(Boolean).join('-'),w.weight,w.reps,w.sets,w.time,w.reaction,w.netTime,w.speedLoadKg,w.speedResistanceType,w.speedBandLevel,speedLoadText(w),w.distance,w.runType,w.boulderType,w.routeName,w.grade,w.holdCount,w.runTempoPercent==null?null:w.runTempoPercent+'%',w.flyAccelDistance,w.height,w.plyoWeight,w.sessionNumber,w.sessionPeriod,w.weightRole,isHistorical(w)?'HIS HISTORICAL 과거기록':''].filter(v=>v!=null).join(' ').toLowerCase();
  return {w,parts,code:code.toLowerCase()};
 });
}
function filterTrainingSearch(index,q,c){
 const tokens=q.toLowerCase().split('+').map(x=>x.trim()).filter(Boolean);
 return index.filter(({w,parts,code})=>(!c||w.category===c)&&tokens.every(token=>['f','fs','n','s'].includes(token)?code===token:parts.includes(token))).map(x=>x.w);
}
function renderSearch(){
 updateSearchClear332();
 if(searchComposing)return;
 clearTimeout(searchTimer);searchTimer=null;
 if(searchIndexRows!==workouts||searchIndexProfile!==profile){searchIndex=buildTrainingSearchIndex(workouts,profile);searchIndexRows=workouts;searchIndexProfile=profile;}
 const q=$('searchInput').value,c=$('searchCategory').value,a=filterTrainingSearch(searchIndex,q,c);
 $('searchCount').textContent=dlText('검색 결과: ','Search results: ')+a.length;
 // 검색 모듈이 초기화된 이후에만 카드 렌더링 (초기화 시 모듈에서 다시 호출).
 if(window.deltaSearchTraining)window.deltaSearchTraining.render(a,$('searchResults'),JSON.stringify([q.trim().toLowerCase(),c]));
}
function queueTrainingSearch(){
 updateSearchClear332();
 clearTimeout(searchTimer);
 // 이전 검색의 선택이 새 검색에 남아 삭제되는 것을 방지한다.
 selectedRecords.clear();updateBulkCount();
 $('bulkSelectAll').disabled=true;$('bulkClear').disabled=true;$('bulkDelete').disabled=true;
 if(!searchComposing)searchTimer=setTimeout(renderSearch,250);
}
function flushTrainingSearch(){if(searchComposing)return false;if(searchTimer!==null)renderSearch();return true;}
$('searchInput').oninput=queueTrainingSearch;
$('searchInput').addEventListener('compositionstart',()=>{searchComposing=true;queueTrainingSearch();});
$('searchInput').addEventListener('compositionend',()=>{searchComposing=false;queueTrainingSearch();});
$('searchCategory').onchange=()=>{selectedRecords.clear();renderSearch();};
function updateSearchClear332(){
 const b=$('clearSearch332');if(!b)return;
 const label=dlText('검색어 지우기','Clear search');b.setAttribute('aria-label',label);b.title=label;b.hidden=!$('searchInput').value;
}
$('clearSearch332').onclick=()=>{
 const input=$('searchInput');input.value='';searchComposing=false;
 queueTrainingSearch();renderSearch();input.focus({preventScroll:true});
};
new MutationObserver(updateSearchClear332).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
updateSearchClear332();
/* ========================================
   30. Profile
======================================== */
// 운동별 1RM: 계정 프로필에 저장하여 백업 및 동기화에 포함
function rmKey(v){return String(v||'').trim().replace(/\s+/g,' ').toUpperCase();}
// 날짜별 기준 중량: 기존 날짜 미상 값은 오늘 기준으로 이전
function rmHistory(){const h=JSON.parse(JSON.stringify(profile.oneRMHistory||{}));for(const [k,v] of Object.entries(profile.oneRM||{})){if(!Object.prototype.hasOwnProperty.call(h,k)&&Number(v)>0)h[k]=[{date:today(),value:Number(v),source:'legacy'}];}return h;}
function rmAt(k,date,h=rmHistory()){return (h[rmKey(k)]||[]).filter(x=>x.date<=date).sort((a,b)=>b.date.localeCompare(a.date))[0]?.value??null;}
function rmPut(h,k,date,value,source){h[k]=[...(h[k]||[]).filter(x=>x.date!==date),{date,value,source}].sort((a,b)=>a.date.localeCompare(b.date));}
function saveRMHistory(h){const maxima={};for(const k of Object.keys(h)){const v=rmAt(k,today(),h);if(v!=null)maxima[k]=v;}const p={...profile,oneRM:maxima,oneRMHistory:h};accountStore.setItem('trainingProfile',JSON.stringify(p));profile=p;}
function renderOneRM(){
 const list=$('rmList');if(!list)return;const ko=document.documentElement.lang==='ko',t=(k,e)=>ko?k:e,h=rmHistory();
 $('rmTitle').textContent=t('운동별 1RM','Exercise 1RM');$('rmNameLabel').textContent=t('운동 이름','Exercise');$('rmDateLabel').textContent=t('적용 날짜','Effective date');$('rmSave').textContent=t('1RM 저장','Save 1RM');if(!$('rmDate').value)$('rmDate').value=today();
 const keys=Object.keys(h).sort();$('rmExercises').replaceChildren(...[...new Set([...keys,...workouts.filter(w=>w.category==='Weights').map(w=>rmKey(w.exercise)).filter(Boolean)])].map(k=>{const o=document.createElement('option');o.value=k;return o;}));
 list.replaceChildren();for(const k of keys){const rows=h[k];if(!rows.length)continue;const d=document.createElement('details'),head=document.createElement('summary');head.style.cssText='padding:14px 0;font-weight:700';head.textContent=k+' · '+(rmAt(k,today(),h)??'—')+' kg · PB '+Math.max(...rows.map(x=>x.value))+' kg';d.append(head);for(const x of [...rows].reverse()){const row=document.createElement('div');row.style.cssText='display:flex;align-items:center;gap:8px;padding:8px 0';const label=document.createElement('span');label.style.flex='1';label.textContent=x.date+' · '+x.value+' kg · '+(x.source==='auto'?t('자동','Auto'):x.source==='legacy'?t('기존값 (날짜 미상)','Legacy (date unknown)'):t('수동','Manual'));const edit=document.createElement('button');edit.type='button';edit.className='secondary-button';edit.textContent=t('수정','Edit');edit.onclick=()=>{$('rmName').value=k;$('rmDate').value=x.date;$('rmValue').value=x.value;$('rmValue').focus();};row.append(label,edit);d.append(row);}list.append(d);}
}
$('rmSave').onclick=()=>{const k=rmKey($('rmName').value),v=Number($('rmValue').value),date=$('rmDate').value;if(!k||!date||date>today()||!Number.isFinite(v)||v<=0)return alert('Check exercise, date and weight.');try{const h=rmHistory();rmPut(h,k,date,v,'manual');saveRMHistory(h);renderOneRM();}catch(e){alert('Unable to save 1RM.');}};
$('rmName').addEventListener('change',()=>{$('rmValue').value=rmAt($('rmName').value,$('rmDate').value)??'';});
// 자동 비율은 입력칸의 제안값으로 표시하고 수동 입력을 우선 저장
function rmSuggest(){const date=$('date').value;const pairs=[[$('weight'),$('maxPercent'),$('exercise').value],...Array.from($('extraWeightRows').children).map(el=>[el.querySelector('[data-field=weight]'),el.querySelector('[data-field=percent]'),$('exercise').value]),...Array.from($('supersetRows').children).map(el=>[el.querySelector('[data-field=weight]'),el.querySelector('[data-field=percent]'),$('supersetExercise').value])];for(const [w,p,k] of pairs){const base=rmAt(k,date),v=Number(w.value);p.placeholder=base&&w.value&&Number.isFinite(v)?(v/base*100).toFixed(1)+'% (AUTO)':'EX. 80';}}
function rmFill(w){if(w.category==='Weights'&&w.maxPercent==null){const base=rmAt(w.exercise,w.date);if(base)w.maxPercent=Number((w.weight/base*100).toFixed(1));}return w;}
document.addEventListener('input',rmSuggest);document.addEventListener('change',rmSuggest);
// 언어 변경 시 1RM 카드 갱신
new MutationObserver(renderOneRM).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
// 프로필 불러오기
function loadProfile() {
    renderOneRM();
    for (const k of [
        'Name', 'Height', 'Weight', 'Goal'
    ])
        $('profile' + k).value = profile[k.toLowerCase()] ?? '';
}
// 프로필 저장
function saveProfile() {
    const p = {...profile};
    for (const k of [
        'Name', 'Height', 'Weight', 'Goal'
    ])
        p[k.toLowerCase()] = $('profile' + k).value;
    try {
        accountStore.setItem('trainingProfile', JSON.stringify(p));
        profile = p;
        alert('Profile saved.');
    }
    catch {
        alert('Unable to save profile.');
    }
}

// JSON 백업 내보내기
function exportData() {
    const u = URL.createObjectURL(new Blob([
        JSON.stringify({
            version: 8, workouts, profile, sleepRecords
        }, null, 2)
    ], {
        type: 'application/json'
    })), a = document.createElement('a');
    a.href = u;
    a.download = `training-backup-${today()}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 1000);
}
// 수면 전용 병합: 기존 훈련 및 프로필을 변경하지 않고 계정 저장소로 동기화
function parseSleepCSV(text){
 const rows=[];let row=[],cell='',quoted=false; text=text.replace(/^\uFEFF/,'');
 for(let i=0;i<text.length;i++){const c=text[i];if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}else if(!quoted&&c===','){row.push(cell);cell='';}else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);rows.push(row);row=[];cell='';}else cell+=c;}
 if(quoted)throw Error('Invalid CSV');if(cell||row.length){row.push(cell);rows.push(row);}const headers=(rows.shift()||[]).map(x=>x.trim());return rows.filter(r=>r.some(x=>x.trim())).map(r=>Object.fromEntries(headers.map((h,i)=>[h,r[i]??''])));
}
function normalizeSleepImport(data){
 const source=data.sleepRecords??data.sleep??data.records??data;const rows=Array.isArray(source)?source:Object.entries(source).map(([date,r])=>({...r,date}));
 const result={};let skipped=0,duplicates=0;const num=v=>v==null||String(v).trim()===''?null:Number(v);
 for(const raw of rows){if(!raw||typeof raw!=='object'){skipped++;continue;}const r=Object.fromEntries(Object.entries(raw).map(([k,v])=>[k.toLowerCase().replace(/[ _-]/g,''),v]));const date=String(r.date??r['날짜']??'').trim();const dt=new Date(date+'T00:00:00Z');if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(+dt)||dt.toISOString().slice(0,10)!==date){skipped++;continue;}
 let score=num(r.score??r.sleepscore??r['수면점수']);let minutes=num(r.minutes??r.sleepminutes??r.durationminutes??r.sleepdurationminutes??r['수면시간(분)']);const hours=num(r.hours??r.sleephours??r.durationhours??r['수면시간(시간)']);if(minutes===null&&hours!==null)minutes=Math.round(hours*60);if(score!==null&&(!Number.isInteger(score)||score<0||score>100))score=null;if(minutes!==null&&(!Number.isInteger(minutes)||minutes<0||minutes>1440))minutes=null;if(score===null&&minutes===null){skipped++;continue;}if(result[date])duplicates++;result[date]={...result[date],...(score!==null?{score}:{}),...(minutes!==null?{minutes}:{})};}
 return {result,skipped,duplicates};
}
function mergeSleepImport(data){
 const {result,skipped,duplicates}=normalizeSleepImport(data);const overwrite=$('sleepImportPolicy').value==='overwrite',ko=document.documentElement.lang==='ko';const next={...sleepRecords};let added=0,updated=0,unchanged=0;
 for(const [date,r] of Object.entries(result)){const old=next[date];const value={...old};for(const k of ['score','minutes'])if(r[k]!=null&&(overwrite||value[k]==null))value[k]=r[k];if(!old)added++;else if(JSON.stringify(old)!==JSON.stringify(value))updated++;else unchanged++;next[date]=value;}
 const msg=ko?`신규 ${added}일 / 수정 ${updated}일 / 유지 ${unchanged}일 / 제외 ${skipped}행 / 파일 내 중복 ${duplicates}행`:`New ${added} / Updated ${updated} / Kept ${unchanged} / Skipped ${skipped} / File duplicates ${duplicates}`;
 if(!added&&!updated)return alert(msg);if(!confirm(msg+'\n'+(ko?'수면 데이터만 병합할까?':'Merge sleep data only?')))return;
 accountStore.setItem('athlogSleep',JSON.stringify(next));sleepRecords=next;renderAll();alert(msg);
}
$('sleepImportFile').onchange=async e=>{try{const f=e.target.files[0];if(!f)return;const text=await f.text();mergeSleepImport(/\.csv$/i.test(f.name)?parseSleepCSV(text):JSON.parse(text.replace(/^\uFEFF/,'')));}catch(err){alert('Sleep import failed: '+err.message);}finally{e.target.value='';}};
function sleepImportLanguage(){const ko=document.documentElement.lang==='ko';$('sleepImportLabel').textContent=ko?'수면 데이터 가져오기 (CSV / JSON)':'Import sleep data (CSV / JSON)';$('sleepImportPolicy').options[0].textContent=ko?'기존 값 유지':'Keep existing values';$('sleepImportPolicy').options[1].textContent=ko?'기존 값 덮어쓰기':'Overwrite existing values';}new MutationObserver(sleepImportLanguage).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});sleepImportLanguage();
$('importFile').onchange = async (e) => {
    try {
        const file = e.target.files[0];
        if (!file)
            return;
        const d = JSON.parse((await file.text()).replace(/^\uFEFF/,''));
        if (!Array.isArray(d.workouts) && (d.sleepRecords || d.sleep || d.importMode === 'sleep')) { mergeSleepImport(d); return; }
        if(Array.isArray(d.workouts)) d.workouts=d.workouts.map(normalizeCategory);
        if (!Array.isArray(d.workouts) || !d.workouts.every(w => w && (typeof w.id === 'string' || typeof w.id === 'number') && typeof w.exercise === 'string' && typeof w.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w.date) && categories.includes(w.category) && [
            'weight', 'reps', 'sets', 'time', 'rpe'
        ].every(k => (k === 'time' && w.category === 'Speed' && w[k] === null) || (Number.isFinite(w[k]) && w[k] >= 0)) && (w.failed == null || typeof w.failed === 'boolean') && (!w.failed || (w.category === 'Speed' && w.time === 0)) && (w.reaction == null || (Number.isFinite(w.reaction) && w.reaction >= 0 && (w.failed || w.time === null || w.reaction < w.time)))))
            throw Error();
        // 과거 기록 병합: 기존 프로필과 수면 데이터는 변경하지 않음
        if (d.importMode === 'merge') {
            const seen = new Set(workouts.map(w => String(w.id)));
            const added = d.workouts.filter(w => { const id=String(w.id); if(seen.has(id)) return false; seen.add(id); return true; });
            if (!confirm(`Add ${added.length} records? Skip ${d.workouts.length-added.length} duplicates. Existing data will be kept.`)) return;
            if (!added.length) return alert('No new records.');
            if (!persist([...added, ...workouts])) return;
            renderAll();
            alert(`Imported ${added.length} records.`);
            return;
        }
        if (!confirm('Replace current data with this backup?'))
            return;
        const next = d.workouts.map(w => ({
            ...w, failed: w.failed === true, failurePosition: w.failed ? String(w.failurePosition || '') : '', reaction: w.reaction ?? null, netTime: w.category === 'Speed' && !w.failed && Number.isFinite(w.time) && w.reaction != null ? Number((w.time - w.reaction).toFixed(3)) : null
        }));
        if (!persist(next))
            return;
        sleepRecords = d.sleepRecords && typeof d.sleepRecords === 'object' && !Array.isArray(d.sleepRecords) ? d.sleepRecords : {}; accountStore.setItem('athlogSleep', JSON.stringify(sleepRecords));
        profile = d.profile && typeof d.profile === 'object' ? d.profile : {};
        accountStore.setItem('trainingProfile', JSON.stringify(profile));
        // 로컬 미리보기에서 이전 버전 전체 백업을 복원할 때도 최초 이전을 실행한다.
        if(deltaPreview)runPartialMemoMigration31310();
        resetForm();
        loadProfile();
        renderAll();
        alert('Data restored.');
    }
    catch {
        alert('Check the backup file or browser storage.');
    }
    finally {
        e.target.value = '';
    }
};

// 전체 화면 갱신
function renderAll(scope) {
    // Profile extensions wrap this function. Keep those hooks on profile entry.
    if (scope === 'profile') {
        renderOneRM();
        $('profileRecordCount').textContent = `Saved workouts: ${workouts.length}`;
        return;
    }
    window.race44?.refresh();
    renderOneRM();
    renderHome();
    renderCalendar();
    renderStatistics();
    renderSearch();
    $('profileRecordCount').textContent = `Saved workouts: ${workouts.length}`;
}


// 루트 홀드 좌표: 히트맵과 실수 입력에 사용
const errorPoints = [
  {
    "id": "H01",
    "x": 430,
    "y": 1590
  },
  {
    "id": "H02",
    "x": 445,
    "y": 1555
  },
  {
    "id": "H03",
    "x": 347,
    "y": 1457
  },
  {
    "id": "H04",
    "x": 248,
    "y": 1345
  },
  {
    "id": "H05",
    "x": 316,
    "y": 1250
  },
  {
    "id": "H06",
    "x": 360,
    "y": 1180
  },
  {
    "id": "H07",
    "x": 308,
    "y": 1090
  },
  {
    "id": "H08",
    "x": 379,
    "y": 974
  },
  {
    "id": "H09",
    "x": 411,
    "y": 879
  },
  {
    "id": "H10",
    "x": 269,
    "y": 798
  },
  {
    "id": "H11",
    "x": 294,
    "y": 718
  },
  {
    "id": "H12",
    "x": 232,
    "y": 684
  },
  {
    "id": "H13",
    "x": 313,
    "y": 570
  },
  {
    "id": "H14",
    "x": 248,
    "y": 495
  },
  {
    "id": "H15",
    "x": 300,
    "y": 430
  },
  {
    "id": "H16",
    "x": 282,
    "y": 391
  },
  {
    "id": "H17",
    "x": 185,
    "y": 312
  },
  {
    "id": "H18",
    "x": 346,
    "y": 215
  },
  {
    "id": "H19",
    "x": 412,
    "y": 135
  },
  {
    "id": "H20",
    "x": 314,
    "y": 87
  },
  {
    "id": "F01",
    "x": 430,
    "y": 1734
  },
  {
    "id": "F02",
    "x": 349,
    "y": 1635
  },
  {
    "id": "F03",
    "x": 249,
    "y": 1554
  },
  {
    "id": "F04",
    "x": 380,
    "y": 1314
  },
  {
    "id": "F05",
    "x": 267,
    "y": 1010
  },
  {
    "id": "F06",
    "x": 413,
    "y": 1002
  },
  {
    "id": "F07",
    "x": 313,
    "y": 924
  },
  {
    "id": "F08",
    "x": 214,
    "y": 910
  },
  {
    "id": "F09",
    "x": 359,
    "y": 494
  },
  {
    "id": "F10",
    "x": 415,
    "y": 425
  },
  {
    "id": "F11",
    "x": 349,
    "y": 361
  },
  {
    "id": "W01",
    "x": 348,
    "y": 1550
  },
  {
    "id": "W02",
    "x": 271,
    "y": 876
  },
  {"id": "TOP", "x": 335, "y": -42},
  {
    "id": "W03",
    "x": 271,
    "y": 266
  }
];
let draftErrors = [], heatRecords = [], heatSelected = null;
// 사용자별 실수 구간. 프로필에만 저장하며 기존 홀드 기록과 ID를 유지한다.
const defaultErrorRegions=()=>[
 ['start','스타트','Start'],['ladder','사다리','Ladder'],['dyno','다이노','Dyno'],
 ['11','11','11'],['16','16','16'],['18','18','18'],['pinch','핀치','Pinch'],['pad','패드','Pad']
].map(([id,ko,en])=>({id:'region:'+id,ko,en}));
const isErrorRegion=id=>typeof id==='string'&&/^region:[a-z0-9-]{1,80}$/i.test(id);
const errorKo=()=>document.documentElement.lang==='ko';
const errorT=(ko,en)=>errorKo()?ko:en;
function errorRegions(){
 const raw=profile?.errorRegions;
 if(!Array.isArray(raw))return defaultErrorRegions();
 const used=new Set();
 return raw.filter(r=>r&&isErrorRegion(r.id)&&typeof r.ko==='string'&&typeof r.en==='string'&&(r.ko.trim()||r.en.trim())&&!used.has(r.id)&&(used.add(r.id),true)).slice(0,10);
}
function errorRegionLabel(id,event){
 const r=errorRegions().find(r=>r.id===id);
 const v=errorKo()?(r?.ko||r?.en||event?.regionKo||event?.regionEn):(r?.en||r?.ko||event?.regionEn||event?.regionKo);
 return v|| (isErrorRegion(id)?id.slice(7):id);
}
function errorEntry(id){
 const r=errorRegions().find(r=>r.id===id);
 return {hold:id,...(r?{regionKo:r.ko,regionEn:r.en}:{})};
}
// 기존 손/발·MISS/SLIP 기록을 그대로 읽고, 새 기록은 구간 ID만 저장한다.
function validErrors(a){
 if(!Array.isArray(a))return [];
 return a.filter(e=>{
  if(!e||typeof e.hold!=='string'||!(isErrorRegion(e.hold)||errorPoints.some(p=>p.id===e.hold)))return false;
  if(e.limb==null&&e.type==null)return true;
  return ['H','F'].includes(e.limb)&&['MISS','SLIP'].includes(e.type)&&(e.hold!=='TOP'||e.limb==='H')&&(!e.hold.startsWith('W')||(e.limb==='F'&&e.type==='SLIP'));
 }).map(e=>({...e}));
}
function uniqueRegionErrors(a){const seen=new Set();return validErrors(a).filter(e=>!seen.has(e.hold)&&(seen.add(e.hold),true));}
function errorRegionText(a){return uniqueRegionErrors(a).map(e=>errorRegionLabel(e.hold,e)).join(', ');}
function toggleErrorRegion(errors,id){
 const source=validErrors(errors);
 return source.some(e=>e.hold===id)?source.filter(e=>e.hold!==id):[...source,errorEntry(id)];
}
// 카드가 아직 DOM에 붙지 않았어도 직접 요소를 받아 초기화한다.
function initErrorWall(target){const el=typeof target==='string'?$(target):target;if(!el)return;el.replaceChildren();el.classList.add('error-region-wall');}
// RPE처럼 가로 한 줄. 작은 화면에서는 좌우 스크롤을 사용한다.
function makeErrorRegionRow(ids, selected, onClick, metrics={}, source=[]){
 const row=document.createElement('div');row.className='error-region-row';row.setAttribute('translate','no');row.setAttribute('role','group');row.setAttribute('aria-label',errorT('실수 구간','Error regions'));
 for(const id of ids){
  const b=document.createElement('button');b.type='button';b.className='error-region-button';b.dataset.region=id;
  const label=errorRegionLabel(id,source.find(e=>e.hold===id));const active=selected.has(id);b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));
  const name=document.createElement('span');name.textContent=label;b.append(name);b.title=label;
  const m=metrics[id];if(m){const n=document.createElement('small');n.textContent=m.label===''?'—':String(m.label);b.append(n);if(m.color&&m.color!=='transparent')b.style.setProperty('--region-heat',m.color);}
  b.onclick=()=>onClick(id);row.append(b);
 }
 return row;
}
function paintErrorWall(target,source,click){
 const el=typeof target==='string'?$(target):target;if(!el)return;
 const isHeat=el.id==='errorHeatWall',ids=errorRegions().map(r=>r.id),selected=new Set(isHeat?[heatSelected]:source.map(e=>e.hold)),oldScroll=el.querySelector('.error-region-row')?.scrollLeft||0;
 const metrics=isHeat?source.heatMetrics||{}:{};
 const row=makeErrorRegionRow(ids,selected,id=>{if(isHeat){for(const b of $('errorLegacyBody').querySelectorAll('button')){b.classList.remove('active');b.setAttribute('aria-pressed','false');}for(const b of row.children){b.classList.toggle('active',b.dataset.region===id);b.setAttribute('aria-pressed',String(b.dataset.region===id));}}click(id);},metrics,source);
 el.replaceChildren(row);row.scrollLeft=oldScroll;
 if(!ids.length){const msg=document.createElement('p');msg.textContent=errorT('구간 설정에서 구간을 추가해 줘.','Add regions in Region settings.');el.append(msg);}
}
// 초기화 이전에 공통 실패 정보 함수를 전역 스크립트에 선언한다.
// V34.2 실패 정보 버튼: 저장용 select 값과 선택 색상을 동기화한다.
function syncFailureButtons(select, box){if(box?.classList.contains('failure-status-buttons'))box.remove();select.hidden=true;}
function makeFailureButtons(select, change){syncFailureButtons(select,select.nextElementSibling);}
// 추가 시도마다 독립적인 실패 정보와 홀드 기록을 유지한다.
function setupQueuedFailure(row){
 const get=k=>row.querySelector('[data-field='+k+']'), select=get('status');
 row.failureErrors=[];const wall=get('wall');wall.id='queued-error-'+newWeightId();initErrorWall(wall);
 row.renderFailure=()=>{
  syncFailureButtons(select,select.nextElementSibling);select.value=validErrors(row.failureErrors).length?'recorded':'clean';get('errorCount').textContent=uniqueRegionErrors(row.failureErrors).length;
  get('errors').replaceChildren();renderLegacyErrorRemovals(get('errors'),row.failureErrors,id=>{row.failureErrors=toggleErrorRegion(row.failureErrors,id);if(!row.failureErrors.length)select.value='clean';row.renderFailure();});
  paintErrorWall(wall,row.failureErrors,id=>{row.failureErrors=toggleErrorRegion(row.failureErrors,id);select.value=row.failureErrors.length?'recorded':'clean';row.renderFailure();});
 };
 makeFailureButtons(select);row.renderFailure();
}
// 설정에서 제거된 구간 / 기존 홀드만 별도로 표시. 현재 구간은 바로 토글.
function renderLegacyErrorRemovals(list,errors,remove){
 const active=new Set(errorRegions().map(r=>r.id));
 for(const e of uniqueRegionErrors(errors).filter(e=>!active.has(e.hold))){
  const li=document.createElement('li');li.textContent=errorRegionLabel(e.hold,e)+' ';
  const b=document.createElement('button');b.type='button';b.className='delete';b.setAttribute('aria-label',errorT('오류 삭제','Remove error'));b.setAttribute('translate','no');b.dataset.entryMinus='';b.textContent='−';b.onclick=()=>remove(e.hold);li.append(b);list.append(li);
 }
}
// 입력 중인 실수 목록 표시
function renderDraftErrors(){
 $('errorSection').hidden=$('category').value!=='Speed'||$('speedType').value==='partial';
 syncFailureButtons($('errorStatus'),$('errorStatus').nextElementSibling);$('errorStatus').value=validErrors(draftErrors).length?'recorded':'clean';
 $('errorCount').textContent=uniqueRegionErrors(draftErrors).length;
 const list=$('errorEntries');list.replaceChildren();
 renderLegacyErrorRemovals(list,draftErrors,id=>{draftErrors=toggleErrorRegion(draftErrors,id);if(!draftErrors.length)$('errorStatus').value='clean';renderDraftErrors();});
 paintErrorWall('errorInputWall',draftErrors,id=>{draftErrors=toggleErrorRegion(draftErrors,id);$('errorStatus').value=draftErrors.length?'recorded':'clean';renderDraftErrors();});
}
$('errorStatus').onchange=renderDraftErrors;

// 부분 훈련 등 개별 시도에 동일한 실수 선택 UI를 추가한다.
function attachAttemptErrorPicker(row,initial=[]){
 const box=document.createElement('div');box.className='attempt-error-picker';
 box.innerHTML='<select hidden data-field="status"><option value="unknown">Unknown</option><option value="clean">Clean</option><option value="recorded">Recorded</option></select><div class="error-log-expanded"><div class="error-log-heading" translate="no">'+errorT('실수 구간','Error regions')+' (<span data-field="errorCount">0</span>)</div><div class="error-wall" data-field="wall"></div><ul data-field="errors"></ul></div>';
 row.append(box);setupQueuedFailure(row);row.failureErrors=validErrors(initial);row.renderFailure();
 return box;
}
