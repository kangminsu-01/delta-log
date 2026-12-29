const typeOf = w => [
    'full', 'partial', 'tempo'
].includes(w.speedType) ? w.speedType : /^FULL[ -]?RUN$/i.test(w.exercise.trim()) ? 'full' : 'unknown';

// 파트 및 템포 세부 유형 목록: 항목 변경은 여기서
const defaultPartSegments=()=>[
        'START-5,6', 'START-DYNO', '5,6-DYNO', '5,6-16', '5,6-TOP', '6,7-TOP', '7,8-TOP', '10-13', '10-16', '10-TOP', '11-16', '11-TOP', '16-TOP'
    ];
// 저장된 설정은 계정의 profile에서 읽으므로 로그인 전환과 동기화에도 적용된다.
function normalizePartSegments(values){
 return Array.isArray(values)?[...new Set(values.filter(v=>typeof v==='string').map(v=>v.trim().replace(/\s*[-–—]\s*/g,'-').replace(/\s+/g,' ').toUpperCase()).filter(v=>/^[^-]{1,40}-[^-]{1,40}$/.test(v)&&v.split('-')[0]!==v.split('-')[1]))]:[];
}
function partSegments(){let raw;try{raw=profile?.partSegments;}catch{}const list=normalizePartSegments(raw);return list.length?list:defaultPartSegments();}
const speedGroups = {
    get partial(){return partSegments();},
    tempo: [
        '60%', '70%', '80%'
    ]
};
const subOf = w => w.speedSub || w.exercise;
// 스피드 세부 유형 선택창 갱신
function updateSpeedSub(preferred) {
    const speed = $('category').value === 'Speed';
    const type = $('speedType').value;
    const choices = speedGroups[type] || [];
    const old = preferred ?? $('speedSub').value;
    $('speedSubWrap').hidden = !speed || !choices.length;
    $('exerciseWrap').hidden = speed;
    $('exercise').required = !speed;
    $('speedSub').innerHTML = opts(choices);
    if (choices.includes(old))
        $('speedSub').value = old;
    else if ((preferred || type==='tempo'&&['65%','75%'].includes(old)) && choices.length) {
        $('speedSub').add(new Option(old + ' (Existing records)', old));
        $('speedSub').value = old;
    }
    if (speed)
        $('exercise').value = type === 'full' ? 'FULL RUN' : $('speedSub').value;
    if(type==='tempo'||$('speedSub')._tempoControl331)setTempoChoices331($('speedSub'),speed&&type==='tempo');
    if(typeof refreshSpeedCodeLayout==='function')refreshSpeedCodeLayout();
}
$('speedType').onchange = () => updateSpeedSub();
$('speedSub').onchange = () => {
    $('exercise').value = $('speedSub').value;
};

// EA는 한쪽 기준 입력. 두 항목이 모두 EA여도 좌우 합산은 한 번만 한다.
function weightUnit315(w){return w?.repUnit==='sec'?'SEC':'REP';}
function singleRep315(w){return w?.category==='Weights'&&w.repUnit!=='sec'&&Number(w.reps)===1;}
function weightVolume(w){
    if(w.repUnit==='sec')return 0;
    return w.weight*w.reps*w.sets*(w.weightEA||w.repsEA?2:1);
}
function addUnit315(input,ea,main=false){
    const label=input.closest('label');
    label.classList.add('rep-field315');
    const title=document.createElement('span'),tools=document.createElement('span');
    title.className='unit-title315';tools.className='unit-tools315';
    title.setAttribute('translate','no');tools.setAttribute('translate','no');
    title.innerHTML='<span>REP</span><span>SEC</span>';
    for(const node of [...label.childNodes])if(node.nodeType===3)node.remove();
    input.before(title);ea.before(tools);tools.append(ea);
    const toggle=document.createElement('span'),box=document.createElement('input');
    toggle.className='unit-switch315 ea-check';toggle.setAttribute('translate','no');
    box.type='checkbox';box.dataset.k='seconds315';
    if(main)box.id='seconds315';
    box.setAttribute('aria-label','SEC (초) / REP');
    toggle.append(box,'SEC');
    toggle.onclick=e=>{if(e.target!==box){e.preventDefault();box.click();}};
    tools.append(toggle);return box;
}
function eaFlag(input,key,main=false){
    const label=document.createElement('span');
    label.className='ea-check';
    const box=document.createElement('input');
    box.type='checkbox';
    box.dataset.ea=key;
    if(main)box.id=key+'EA';
    box.setAttribute('aria-label',key+' EA');
    label.append(box,'EA');
    input.after(label);
    if(key==='reps')addUnit315(input,label,main);
    // 바깥 label의 기본 동작과 충돌하지 않게 한다.
    label.onclick=e=>{
        if(e.target===box)return;
        e.preventDefault();
        box.click();
    };
}
function setEA(root,w,includeUnit=true){
    if(includeUnit)for(const unit of root.querySelectorAll('[data-k=seconds315]'))unit.checked=w?.repUnit==='sec';
    for(const box of root.querySelectorAll('[data-ea]'))box.checked=!!w?.[box.dataset.ea+'EA'];
}
function rememberEA(input,root){
    const key=rmKey(input.value);
    const last=workouts.filter(w=>w.category==='Weights'&&rmKey(w.exercise)===key)
        .sort((a,b)=>(b.eaSaved||0)-(a.eaSaved||0)||b.date.localeCompare(a.date))[0];
    setEA(root,last,false);
}
function copyWeightRow(row,prev){
    row.querySelector('[data-k=seconds315]').checked=prev?.querySelector('[data-k=seconds315]')?.checked??$('seconds315').checked;
    for(const input of row.querySelectorAll('[data-field]')){
        const k=input.dataset.field;
        if(['weight','reps','sets'].includes(k))input.value=prev?.querySelector('[data-field='+k+']')?.value??$(k).value;
    }
    for(const box of row.querySelectorAll('[data-ea]')){
        const k=box.dataset.ea;
        box.checked=prev?.querySelector('[data-ea='+k+']')?.checked??$(k+'EA').checked;
    }
}
function dlText(ko,en){return document.documentElement.lang==='ko'?ko:en;}
// 추가 종목은 저장 전까지 독립적인 편집 카드로 관리한다.
function addExerciseCard(saved){
    const card=document.createElement('section');
    card.className='dl-exercise';
    card.innerHTML='<div class="dl-line"><strong></strong><button type="button" class="secondary-button" aria-label="Remove exercise" translate="no" data-entry-minus>−</button></div><label>Exercise type<select></select></label><label>Exercise name<input class="dl-name" autocomplete="off"></label><div class="dl-rows"></div><button type="button" class="speed-add-button">＋ Add SET</button>';
    $('dlExercises').append(card);
    const name=card.querySelector('.dl-name'),role=card.querySelector('select'),rows=card.querySelector('.dl-rows');
    role.innerHTML=$('weightRole').innerHTML;
    role.value=saved?saved.role??'':'main';
    name.value=saved?.name||'';
    installExerciseSuggestions(name,true);
    function numberCards(){
        [...$('dlExercises').children].forEach((el,i)=>el.querySelector('strong').textContent=dlText('종목 ','EXERCISE ')+(i+2));
    }
    numberCards();
    card.querySelector('button').onclick=()=>{card.remove();numberCards();};
    function addRow(data){
        const row=makeWeightRow();
        if(data)row.querySelectorAll('input:not([data-k=seconds315]),select,textarea').forEach((input,i)=>{
            if(input.type==='checkbox')input.checked=!!data[i]?.c;
            else input.value=data[i]?.v??'';
        });
        else if(rows.lastElementChild)copyWeightRow(row,rows.lastElementChild);
        rows.append(row);
        const remove=row.querySelector('button');
        remove.hidden=false;
        remove.onclick=()=>{if(rows.children.length===1){card.remove();numberCards();}else row.remove();};
    }
    for(const data of saved?.rows||[null])addRow(data);
    card.lastElementChild.onclick=()=>addRow();
    name.oninput=()=>{name.value=name.value.toUpperCase();};
    name.onchange=()=>rememberEA(name,rows.firstElementChild);
    card.addEventListener('input',()=>{
        for(const row of rows.children){
            const base=rmAt(name.value,$('date').value),weight=row.querySelector('[data-field=weight]').value;
            row.querySelector('[data-field=percent]').placeholder=base&&weight?(100*Number(weight)/base).toFixed(1)+'% (AUTO)':'EX. 80';
        }
    });
    if(!saved)name.focus();
}
function readCards(base){
    const result=[];
    for(const el of $('dlExercises').children){
        const exercise=el.querySelector('.dl-name').value.trim().replace(/\s+/g,' ').toUpperCase();
        const weightRole=el.querySelector('select').value;
        const rows=Array.from(el.querySelector('.dl-rows').children,readWeightRow);
        if(!exercise||!weightRole||!rows.every(validWeightRow)){
            el.scrollIntoView({block:'center'});
            alert(dlText('추가한 종목의 이름, 분류, 중량, 횟수, 세트를 확인해 줘.','Check exercise name, role, weight, reps and sets.'));
            return null;
        }
        for(const row of rows)result.push({...base,...row,id:newWeightId(),exercise,weightRole});
    }
    return result;
}
// 날짜와 세션별로 순번을 유지한다. 예전 기록은 기존 표시 순서를 사용한다.
function sequenceWeights(batch,base){
    const existing=workouts.filter(w=>w.category==='Weights'&&w.date===base.date&&String(w.sessionNumber||'1')===String(base.sessionNumber||'1'));
    let order=Math.max(existing.length,...existing.map(w=>w.exerciseOrder||0));
    let stamp=Date.now();
    const known=new Map();
    for(const w of batch){
        const prev=existing.find(x=>x.id===w.id)||existing.find(x=>x.exercise===w.exercise&&x.weightRole===w.weightRole&&!!x.supersetId===!!w.supersetId);
        const key=w.supersetId||JSON.stringify([w.exercise,w.weightRole]);
        if(!known.has(key))known.set(key,prev?(prev.exerciseOrder??existing.indexOf(prev)+1):++order);
        w.exerciseOrder=known.get(key);
        w.eaSaved=stamp++;
    }
}
function weightTotals(rows){
    const n=new Set(rows.map(w=>rmKey(w.exercise))).size;
    const sets=rows.reduce((sum,w)=>sum+Number(w.sets||1),0);
    return dlText(n+'종목 · '+sets+'세트',n+' EXERCISES · '+sets+' SETS');
}
// 한 세션의 운동 카드 순서를 메인/보조 보기와 수행순서 보기에 공유한다.
function weightOrderView(parent,groups,draw){
    const role=r=>r.some(w=>w.weightRole==='main')?'main':r.some(w=>w.weightRole==='accessory')?'accessory':'unknown';
    const bar=document.createElement('div'),list=document.createElement('div');
    bar.className='dl-view';
    parent.append(bar,list);
    let grouped=deltaProdLocal.getItem('deltaWeightView')!=='time';
    let ordered=Array.from(groups.values()).sort((a,b)=>(a[0].exerciseOrder??0)-(b[0].exerciseOrder??0));
    function paint(){
        bar.replaceChildren();
        list.replaceChildren();
        for(const [mode,title] of [[true,dlText('분류별','Grouped')],[false,dlText('수행순서별','Chronological')]]){
            const b=document.createElement('button');
            b.type='button';
            b.textContent=title;
            b.setAttribute('aria-pressed',String(mode===grouped));
            // 카드에서 바꾼 보기는 설정의 기본값과 독립적으로 적용한다.
            b.onclick=()=>{grouped=mode;paint();window.deltaHomeSelection?.refreshFor(parent);};
            bar.append(b);
        }
        for(const type of grouped?['main','accessory','unknown']:['all']){
            const selected=ordered.filter(r=>type==='all'||role(r)===type);
            if(!selected.length)continue;
            if(grouped){
                const h=document.createElement('h3');
                h.className='weight-role-heading';
                h.textContent={main:'Main',accessory:'Accessory',unknown:'Unclassified'}[type];
                list.append(h);
            }
            const section=document.createElement('div');
            section.dataset.weightOrder=type;
            list.append(section);
            selected.forEach((r,i)=>{
                draw(r,section);
                const card=section.lastElementChild,head=card.querySelector('summary');
                const handle=document.createElement('span');
                handle.className='dl-grip';
                handle.textContent=String(i+1).padStart(2,'0')+' =';
                handle.title=dlText('길게 눌러 순서 변경','Hold to reorder');
                handle.tabIndex=0;
                handle.setAttribute('role','button');
                handle.setAttribute('aria-label',handle.title);
                handle.onclick=e=>{e.preventDefault();e.stopPropagation();};
                if(!grouped){
                    // 슈퍼세트는 조합 순서에 맞춰 각 운동의 분류도 표시한다.
                    const labels=items=>{
                        const roles=[...new Set(items.map(w=>w.weightRole))];
                        return roles.map(k=>k==='main'?dlText('메인','MAIN'):k==='accessory'?dlText('보조','ACC'):dlText('미분류','N/A')).join(' / ');
                    };
                    const addRole=(summary,items)=>{
                        const badge=document.createElement('span');
                        badge.className='dl-role';
                        badge.textContent=labels(items);
                        summary.lastElementChild.before(badge);
                    };
                    addRole(head,r);
                    if(r[0].supersetId){
                        const parts=card.querySelectorAll(':scope > details.weight-summary > summary');
                        const names=[...new Set(r.map(w=>w.exercise))];
                        parts.forEach((part,j)=>addRole(part,r.filter(w=>w.exercise===names[j])));
                    }
                }
                head.append(handle);
                function move(to){
                    if(to===i||to<0||to>=selected.length)return;
                    const next=selected.slice();
                    next.splice(to,0,...next.splice(i,1));
                    const reordered=ordered.map(item=>selected.includes(item)?next.shift():item);
                    const ranks=new Map();
                    reordered.forEach((group,j)=>group.forEach(w=>ranks.set(w.id,j+1)));
                    if(persist(workouts.map(w=>ranks.has(w.id)?{...w,exerciseOrder:ranks.get(w.id)}:w))){
                        ordered=reordered;
                        paint();
                        for(const el of document.querySelectorAll('.dl-view')){
                            if(el!==bar)el.refreshOrder?.(ranks);
                        }
                    }
                }
                const peers=()=>[...list.querySelector('[data-weight-order="'+type+'"]').children];
                window.deltaSpeedInline.bindReorder(handle,card,peers,
                    target=>move([...section.children].indexOf(target)),{delay:360});

            });
        }
    }
    bar.refreshOrder=ranks=>{
        if(!ordered.some(g=>ranks.has(g[0].id)))return;
        ordered.sort((a,b)=>ranks.get(a[0].id)-ranks.get(b[0].id));
        paint();
    };
    paint();
}
