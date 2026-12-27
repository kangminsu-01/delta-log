// 웨이트 입력 전용 공통 1:1 메인/보조 선택과 개별 세트 삭제.
(()=>{
 const form=$('workoutForm'), root=$('weightFields'), t=dlText;
 const head=document.createElement('div');head.id='weightFirstHead';head.className='weight-set-head';
 const label=document.createElement('strong'),remove=document.createElement('button');remove.type='button';remove.className='secondary-button weight-set-remove';remove.setAttribute('translate','no');remove.dataset.entryMinus='';remove.textContent='−';head.append(label,remove);$('weightFirstSet').prepend(head);
 // 첫 세트 삭제 시 다음 세트를 첫 칸으로 이동한다. 다른 세트나 운동을 삭제하지 않는다.
 function removeFirst(){
  const first=$('extraWeightRows').firstElementChild,paired=!$('supersetFields').hidden;
  const keys={weight:'weight',reps:'reps',sets:'sets',maxPercent:'percent',restSeconds:'rest',mainSetRpe:'setRpe'};
  for(const [id,key] of Object.entries(keys))$(id).value=first?.querySelector('[data-field='+key+']')?.value??(id==='sets'?'1':'');
  for(const k of ['weight','reps'])$(k+'EA').checked=!!first?.querySelector('[data-ea='+k+']')?.checked;
  $('seconds315').checked=!!first?.querySelector('[data-k=seconds315]')?.checked;
  if(first){$('weightFields').dataset.sessionOriginalId=first.dataset.sessionOriginalId||'';first.remove();if(paired)$('supersetRows').firstElementChild?.remove();}
  else if(paired){$('weightFields').dataset.sessionOriginalId='';const partner=$('supersetRows').firstElementChild;if(partner){for(const x of partner.querySelectorAll('input,select')){if(x.type==='checkbox')x.checked=false;else x.value='';}}}
  $('mainSetRpe').dispatchEvent(new Event('change',{bubbles:true}));
  refresh();
 }
 remove.onclick=removeFirst;
 const picks=new Map();
 function roleControl(select){
  if(!picks.has(select)){
   const row=document.createElement('span');row.className='weight-role-choice';row.setAttribute('role','group');row.setAttribute('aria-label',t('운동 종류','Exercise type'));
   select.classList.add('weight-role-native');select.tabIndex=-1;select.setAttribute('aria-hidden','true');select.after(row);
   for(const v of ['main','accessory']){
    const b=document.createElement('button');b.type='button';b.dataset.roleValue=v;b.onclick=()=>{select.value=v;select.dispatchEvent(new Event('change',{bubbles:true}));refresh();};row.append(b);
   }
   picks.set(select,row);
  }
  const row=picks.get(select);for(const b of row.children){
   const name=b.dataset.roleValue==='main'?t('메인','Main'):t('보조','Accessory'),on=select.value===b.dataset.roleValue;
   if(b.textContent!==name)b.textContent=name;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));
  }
 }
 function numberRows(rows,offset){[...rows].forEach((r,i)=>{const h=r.querySelector('.weight-set-head strong');const n='SET '+(i+offset);if(h&&h.textContent!==n)h.textContent=n;const x=r.querySelector('.weight-set-remove');if(x)x.setAttribute('aria-label',t('세트 삭제','Remove set'));});}
 function refresh(){
  for(const [select] of picks)if(!form.contains(select))picks.delete(select);
  for(const select of [$('weightRole'),$('partnerRole')])if(select)roleControl(select);
  // 추가 운동의 역할 선택은 직계 select에만 적용하며 RPE 선택은 제외한다.
  for(const card of $('dlExercises').children){const select=card.querySelector('select');if(select)roleControl(select);numberRows(card.querySelector('.dl-rows').children,1);}
  head.hidden=false;remove.hidden=!!editingId||$('weightRole').value!=='main'; if(label.textContent!=='SET 1')label.textContent='SET 1';remove.setAttribute('aria-label',t('세트 삭제','Remove set'));
  numberRows($('extraWeightRows').children,2);
 }
 let pending=false;function schedule(){if(pending)return;pending=true;queueMicrotask(()=>{pending=false;refresh();});}
 new MutationObserver(schedule).observe(root,{childList:true,subtree:true});new MutationObserver(schedule).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 form.addEventListener('change',schedule);form.addEventListener('click',schedule);
 const reset=resetForm;resetForm=function(...a){const out=reset(...a);refresh();return out;};
 const edit=editWorkout;editWorkout=function(...a){const out=edit(...a);refresh();return out;};
 new MutationObserver(()=>updateBulkCount()).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});updateBulkCount();
 refresh();
})();
