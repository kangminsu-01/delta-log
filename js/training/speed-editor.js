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
 // 이동 중에는 실제 순서와 입력값을 유지하고, 놓을 때만 기존 저장 함수를 실행한다.
 function bindReorder(grip,item,peers,onMove,{immediateMouse=false,scrollBox=null,delay=260,keyHandle=grip}={}){
   const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
   function moveTo(cards,target,positions){
     const from=cards.indexOf(item),to=cards.indexOf(target);
     if(from<0||to<0||from===to)return;
     const order=move(cards,from,to);
     const before=positions||new Map(cards.map(c=>[c,c.getBoundingClientRect().top]));
     onMove(target);
     if(reduced())return;
     const current=peers();
     if(current.length!==order.length)return;
     current.forEach((c,i)=>{
       if(!c.isConnected)return;
       const offset=before.get(order[i])-c.getBoundingClientRect().top;
       if(Math.abs(offset)>1)c.animate([{translate:'0 '+offset+'px'},{translate:'0 0'}],{duration:180,easing:'ease-out'});
     });
   }
   keyHandle.onkeydown=e=>{
     if(!['ArrowUp','ArrowDown'].includes(e.key))return;
     e.preventDefault();e.stopPropagation();
     const cards=peers(),i=cards.indexOf(item);
     moveTo(cards,cards[i+(e.key==='ArrowUp'?-1:1)]);
   };
   grip.onpointerdown=e=>{
     if(e.button!==0||e.isPrimary===false)return;
     const cards=peers(),from=cards.indexOf(item);
     if(cards.length<2||from<0)return;
     const direct=e.target.closest('.dl-grip')||grip===keyHandle;
     if(direct){e.preventDefault();e.stopPropagation();}
     let target=item,active=false,done=false,timer;
     const start=e.clientY,scroll=()=>scrollBox?scrollBox.scrollTop:window.scrollY;
     const origin=scroll(),bounds=cards.map(c=>c.getBoundingClientRect());
     const centers=cards.map(c=>{const b=(c._speedGripHeader||c.querySelector('summary')||c).getBoundingClientRect();return b.top+b.height/2;});
     const begin=()=>{
       if(done||active)return;
       active=true;clearTimeout(timer);
       try{grip.setPointerCapture(e.pointerId);}catch{}
       item.classList.add('dl-moving');
       if(!reduced())cards.forEach(c=>c.classList.add('dl-reorder-peer'));
     };
     if(immediateMouse&&e.pointerType==='mouse')begin();else timer=setTimeout(begin,delay);
     grip.onpointermove=ev=>{
       if(!active&&Math.abs(ev.clientY-start)>7){if(!direct){finish(ev);return;}begin();}
       if(!active)return;
       const dy=ev.clientY-start+scroll()-origin;
       const center=centers[from]+dy;
       let to=from;
       for(let i=0;i<cards.length;i++)if(Math.abs(center-centers[i])<Math.abs(center-centers[to]))to=i;
       target=cards[to];
       cards.forEach((c,i)=>{
         c.classList.toggle('dl-target',c===target&&c!==item);
         if(reduced())return;
         const offset=i===from?dy:i>from&&i<=to?bounds[i-1].top-bounds[i].top:i<from&&i>=to?bounds[i+1].top-bounds[i].top:0;
         c.style.translate='0 '+offset+'px';
       });
       const viewport=scrollBox?.getBoundingClientRect()||{top:0,bottom:innerHeight};
       const step=ev.clientY<viewport.top+45?-20:ev.clientY>viewport.bottom-55?20:0;
       if(step){if(scrollBox)scrollBox.scrollTop+=step;else window.scrollBy(0,step);}
     };
     function finish(ev){
       if(done)return;
       done=true;clearTimeout(timer);
       grip.onpointermove=grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=null;
       const positions=new Map(cards.map(c=>[c,c.getBoundingClientRect().top]));
       cards.forEach(c=>{c.classList.remove('dl-target','dl-reorder-peer','dl-moving');c.style.removeProperty('translate');});
       if(active&&ev.type==='pointerup'){
         if(grip!==keyHandle)grip.addEventListener('click',event=>event.preventDefault(),{once:true});
         moveTo(cards,target,positions);
       }
     }
     grip.onpointerup=grip.onpointercancel=grip.onlostpointercapture=finish;
   };
 }
 function handle(item,header,peers,onMove,label='=',before=null,immediateMouse=false){
   const h=document.createElement('span');h.className='dl-grip speed-inline-grip';h.textContent=label;h.tabIndex=0;h.setAttribute('role','button');
   h.title=t('길게 눌러 순서 변경','Hold to reorder');h.setAttribute('aria-label',h.title);
   if(before)before.after(h);else header.append(h);
   h.onclick=e=>{e.preventDefault();e.stopPropagation();};
   bindReorder(h,item,peers,onMove,{immediateMouse});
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
   for(const r of rows){const strong=r.querySelector('strong');if(!strong)continue;let head=strong.parentElement;if(!head.classList.contains('speed-part-head')){head=document.createElement('div');head.className='speed-part-head';strong.before(head);head.append(strong);}let h=head.querySelector('.speed-inline-grip');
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
 window.deltaSpeedInline={attachSaved,attachReorderHandle:handle,bindReorder};
 const observer=new MutationObserver(refreshInput);
 for(const box of [$('partRows'),queue])observer.observe(box,{childList:true});
 $('workoutForm').addEventListener('change',refreshInput);
 const reset=resetForm;resetForm=function(...a){const result=reset(...a);refreshInput();return result;};
 const edit=editWorkout;editWorkout=function(...a){const result=edit(...a);refreshInput();return result;};
 refreshInput();
 // 기존 저장 기록도 첫 로딩부터 그립을 표시한다.
 window.addEventListener('DOMContentLoaded',()=>{renderRecent();renderCalendar();},{once:true});
})();
