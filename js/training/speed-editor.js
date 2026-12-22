/* 스피드 순서 변경: 웨이트와 같은 길게 누르는 그립. 그룹/세트/시도만 이동한다. */
(()=>{
 const t=dlText, id=w=>String(w.id);
 const move=(list,from,to)=>{const next=list.slice();next.splice(to,0,...next.splice(from,1));return next;};
 const scope=w=>JSON.stringify([w.date,String(w.sessionNumber||'unassigned')]);
 const rowsInSession=w=>workouts.filter(x=>x.category==='Speed'&&scope(x)===scope(w));
 function units(block){
   if(!isPartRecord(block.rows[0]))return block.rows.map(w=>[w]);
   const sets=new Map();
   for(const w of block.rows){const k=partSetKey(w);if(!sets.has(k))sets.set(k,[]);sets.get(k).push(w);}
   return [...sets.values()].sort((a,b)=>Number(a[0].partSet)-Number(b[0].partSet)).map(set=>set.sort((a,b)=>Number(a.partRep)-Number(b.partRep)));
 }
 // 저장된 데이터는 순서/번호만 바꾸고 모든 레코드 ID와 REP, 시간, 오류, 메모를 그대로 유지한다.
 function plan(seed,kind,from,to){
   const blocks=speedBlocks(rowsInSession(seed)).map(b=>({...b,units:units(b)}));
   const source=blocks.findIndex(b=>b.rows.some(w=>id(w)===String(from)));
   const target=blocks.findIndex(b=>b.rows.some(w=>id(w)===String(to)));
   if(source<0||target<0||blocks[source].rows[0].meetId||blocks[target].rows[0].meetId)return null;
   if(kind==='block'){
     if(source===target)return null;
     const movable=blocks.filter(b=>!b.rows[0].meetId), next=move(movable,movable.indexOf(blocks[source]),movable.indexOf(blocks[target]));
     for(let i=0;i<blocks.length;i++)if(!blocks[i].rows[0].meetId)blocks[i]=next.shift();
   }else{
     if(source!==target)return null;
     const b=blocks[source], a=b.units.findIndex(r=>r.some(w=>id(w)===String(from))), z=b.units.findIndex(r=>r.some(w=>id(w)===String(to)));
     if(a<0||z<0||a===z)return null;b.units=move(b.units,a,z);
   }
   const fullCounts=new Map(),partCounts=new Map(),changed=new Map(),originalRanks=speedOrderIndex();
   // 대회 기록의 순서 값도 수정하지 않는다. 대회 사이의 일반 훈련에만 새 순번을 배분한다.
   let order=0, step=1;
   for(const [index,b] of blocks.entries()){
     if(b.rows[0].meetId){order=Math.max(...b.rows.map(w=>originalRanks.get(id(w))));continue;}
     if(index===0||blocks[index-1].rows[0].meetId){
       const following=blocks.slice(index).findIndex(x=>x.rows[0].meetId);
       const count=blocks.slice(index,following<0?undefined:index+following).reduce((n,x)=>n+x.rows.length,0);
       const bound=following<0?Infinity:Math.min(...blocks[index+following].rows.map(w=>originalRanks.get(id(w))));
       step=Number.isFinite(bound)&&bound>order?(bound-order)/(count+1):1;
     }
     const first=b.rows[0];
     // 같은 타입 블록이 붙어도 따로 남아 있어야 한다. 기존 블록 ID가 없을 때만 생성한다.
     const blockId=first.speedBlockId||('speed:'+id(first));
     for(const unit of b.units){
       const w=unit[0],part=isPartRecord(w),key=part?partTrainingKey(w):isFull(w)?fullKey(w):null;
       const counts=part?partCounts:fullCounts, n=key?(counts.get(key)||0)+1:null;
       if(key)counts.set(key,n);
       for(const x of unit)changed.set(id(x),{...x,speedSummaryOrder:(order+=step),...(!x.meetId?{speedBlockId:blockId}:{}),...(!x.meetId&&part?{partSet:n}:!x.meetId&&isFull(x)?{fullAttempt:n}:{})});
     }
   }
   return workouts.map(w=>changed.get(id(w))||w);
 }
 // 같은 카드에 있는 그립만 이동. 짧게 눌러도 상세가 열린다거나 폼이 제출되지 않는다.
 function handle(item,header,peers,onMove,label='=',before=null,immediateMouse=false){
   const h=document.createElement('span');h.className='dl-grip speed-inline-grip';h.textContent=label;h.tabIndex=0;h.setAttribute('role','button');
   h.title=t('길게 눌러 순서 변경','Hold to reorder');h.setAttribute('aria-label',h.title);
   if(before)before.before(h);else header.prepend(h);
   h.onclick=e=>{e.preventDefault();e.stopPropagation();};
   h.onkeydown=e=>{if(!['ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();e.stopPropagation();const cards=peers(),i=cards.indexOf(item),to=cards[i+(e.key==='ArrowUp'?-1:1)];if(to)onMove(to);};
   h.onpointerdown=e=>{
     if(e.button!==0||e.isPrimary===false)return;e.preventDefault();e.stopPropagation();
     const cards=peers();if(cards.length<2)return;let target=item,active=immediateMouse&&e.pointerType==='mouse',done=false;const start=e.clientY;
     try{h.setPointerCapture(e.pointerId);}catch{}
     if(active)item.classList.add('dl-moving');
     const timer=active?null:setTimeout(()=>{active=true;item.classList.add('dl-moving');},350);
     h.onpointermove=ev=>{
       if(!active){if(Math.abs(ev.clientY-start)>9)clearTimeout(timer);return;}
       let best=Infinity;for(const c of cards){const head=c._speedGripHeader||c.querySelector('summary')||c;const r=head.getBoundingClientRect();if(!r.height)continue;const dist=Math.abs(ev.clientY-r.top-r.height/2);if(dist<best){best=dist;target=c;}}
       for(const c of cards)c.classList.toggle('dl-target',c===target&&c!==item);
       // 긴 카드도 화면 가장자리에서 스크롤하여 이동할 수 있게 한다.
       if(ev.clientY<60)window.scrollBy(0,-24);else if(ev.clientY>innerHeight-70)window.scrollBy(0,24);
     };
     function finish(ev){if(done)return;done=true;clearTimeout(timer);item.classList.remove('dl-moving');cards.forEach(c=>c.classList.remove('dl-target'));h.onpointermove=h.onpointerup=h.onpointercancel=h.onlostpointercapture=null;if(active&&ev.type==='pointerup'&&target!==item)onMove(target);}
     h.onpointerup=h.onpointercancel=h.onlostpointercapture=finish;
   };
   item._speedGripHeader=header;return h;
 }
 function save(seed,kind,from,to){
   const next=plan(seed,kind,from,to);if(!next)return;
   const y=scrollY, open=[...document.querySelectorAll('.speed-summary-card[open]')].flatMap(d=>d._speedIds||[]);
   const detail=[...document.querySelectorAll('[data-speed-row][open]')].map(d=>d.dataset.speedRow);
   if(persist(next)){renderAll();for(const d of document.querySelectorAll('.speed-summary-card'))if(d._speedIds?.some(x=>open.includes(x)))d.open=true;for(const d of document.querySelectorAll('[data-speed-row]'))if(detail.includes(d.dataset.speedRow))d.open=true;requestAnimationFrame(()=>scrollTo(0,y));}
 }
 function attachSaved(rendered){
   const normal=rendered.filter(b=>!b.rows[0].meetId);
   for(const b of normal){
     const seed=b.rows[0], cards=normal.filter(x=>scope(x.rows[0])===scope(seed)), getCards=()=>cards.map(x=>x.card);
     b.card._speedIds=b.rows.map(id);
     if(cards.length>1)handle(b.card,b.head,getCards,c=>save(seed,'block',id(seed),id(cards.find(x=>x.card===c).rows[0])),String(cards.indexOf(b)+1).padStart(2,'0')+' =');
     const set=units(b);let children=[...b.body.querySelectorAll('[data-speed-row]')];
     // 템포/기타 스피드는 일반 시도 카드이므로 실제 저장 ID를 기존 수정 버튼에서 얻는다.
     if(!children.length&&!isPartRecord(seed)&&!isFull(seed))children=[...b.body.querySelectorAll('.workout')].filter(c=>c.querySelector('[data-edit]')).map(c=>{c.dataset.speedRow=c.querySelector('[data-edit]').dataset.edit;return c;});
     if(set.length>1&&children.length===set.length)for(const c of children)handle(c,c.querySelector('summary')||c.querySelector('.badge')||c,()=>children,to=>save(seed,'unit',c.dataset.speedRow,to.dataset.speedRow));
   }
 }
 // 입력 중인 추가 세트는 DOM 카드 자체를 이동한다. REP은 이동하지 않는다.
 function relocate(box,item,target){const a=[...box.children],i=a.indexOf(item),j=a.indexOf(target);if(i<0||j<0||i===j)return;box.insertBefore(item,i<j?target.nextSibling:target);}
 function inputPart(){
   const box=$('partRows'),rows=[...box.children];
   for(const r of rows){const strong=r.querySelector('strong');if(!strong)continue;const head=strong.parentElement;let h=head.querySelector('.speed-inline-grip');
     if(!h)h=handle(r,head,()=>[...box.children],to=>{relocate(box,r,to);updatePartLabels();},'=',strong);h.hidden=rows.length<2;}
 }
 // 첫 시도는 고정 입력 필드이므로 카드 순서 변경 시 모든 시도 값을 함께 옮긴다.
 // 기존 단일 기록 수정 화면에서는 그 기록 ID를 유지하기 위해 추가한 시도끼리만 이동한다.
 const main=$('timeFields'),queue=$('queuedSpeed');
 const get=(r,k)=>r===main?$(({time:'time',reaction:'reaction',location:'failurePosition',status:'errorStatus',memo:'memo',errorDetails:'errorExpand'})[k]):r.querySelector('[data-field='+k+']');
 const fields=['time','reaction','location','status','memo'];
 function read(r){return {values:Object.fromEntries(fields.map(k=>[k,get(r,k)?.value||''])),errors:(r===main?draftErrors:r.failureErrors||[]).map(e=>({...e})),open:get(r,'errorDetails')?.open};}
 function put(r,data){for(const k of fields){const el=get(r,k);if(el)el.value=data.values[k];}
   if(r===main){draftErrors=data.errors;renderDraftErrors();}else{r.failureErrors=data.errors;r.renderFailure?.();}
   
   get(r,'time').dispatchEvent(new Event('input',{bubbles:true}));
 }
 function fullPeers(){return [...(!editingId?[main]:[]),...queue.children];}
 function moveFull(item,target){
   if(item!==main&&target!==main){relocate(queue,item,target);renumberSpeedAttempts();return;}
   const cards=fullPeers(),data=cards.map(read),i=cards.indexOf(item),j=cards.indexOf(target);if(i<0||j<0)return;
   move(data,i,j).forEach((v,k)=>put(cards[k],v));renumberSpeedAttempts();
 }
 function inputFull(){
   const normal=$('category').value==='Speed'&&$('speedType').value!=='partial'&&!$('meetChoice').value;
   const cards=[main,...queue.children],peers=fullPeers();
   for(const r of cards){const label=r===main?$('firstAttemptNumber'):r.querySelector('.attempt-number');if(!label)continue;
     // 번호 업데이트가 텍스트를 덮어쓰므로 그립은 레이블 밖에 둔다.
     let head=label.parentElement.classList.contains('speed-input-head')?label.parentElement:null;if(!head){head=document.createElement('div');head.className='speed-input-head';label.before(head);head.append(label);}
     let h=head.querySelector('.speed-inline-grip');if(!h)h=handle(r,head,fullPeers,to=>moveFull(r,to));h.hidden=!normal||peers.length<2||!peers.includes(r);
   }
 }
 function refreshInput(){inputPart();inputFull();}
 window.deltaSpeedInline={attachSaved,attachReorderHandle:handle};
 const observer=new MutationObserver(refreshInput);
 for(const box of [$('partRows'),queue])observer.observe(box,{childList:true});
 $('workoutForm').addEventListener('change',refreshInput);
 const reset=resetForm;resetForm=function(...a){const result=reset(...a);refreshInput();return result;};
 const edit=editWorkout;editWorkout=function(...a){const result=edit(...a);refreshInput();return result;};
 refreshInput();
 // 기존 저장 기록도 첫 로딩부터 그립을 표시한다.
 window.addEventListener('DOMContentLoaded',()=>{renderRecent();renderCalendar();},{once:true});
})();
