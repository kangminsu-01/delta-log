(()=>{
 const form=$('workoutForm'),queue=$('queuedSpeed'),row=$('fullCountRow'),count=$('fullCount');
 const total=()=>queue.childElementCount+1;
 const enabled=()=>$('category').value==='Speed'&&['full','tempo'].includes($('speedType').value)&&!$('meetChoice').value&&!$('timeFields').hidden&&!$('speedBatch').hidden&&!form.classList.contains('speed-superset-active');
 function sync(){
  row.hidden=!enabled();
  const label=noteT('시도 횟수','Attempts');
  if(row.firstElementChild.textContent!==label)row.firstElementChild.textContent=label;
  const n=total();
  while(count.length<Math.max(n,100)){
   const next=count.length+1;count.add(new Option(String(next),String(next)));
  }
  count.value=String(n);
 }
 function entered(r){
  return r.dataset.sessionOriginalId||r.dataset.originalId||r.failureErrors?.length||
    ['time','reaction','memo','location'].some(k=>r.querySelector('[data-field='+k+']')?.value.trim());
 }
 count.onchange=()=>{
  const n=Number(count.value);
  if(!enabled()||!Number.isInteger(n)||n<1)return sync();
  const tail=[...queue.children].slice(n-1);
  if(tail.some(entered)&&!confirm(noteT('마지막 '+tail.length+'개 시도와 입력한 기록을 지울까?', 'Remove the last '+tail.length+' attempts and their entries?')))return sync();
  for(const r of tail.reverse())r.querySelector('button.entry-minus').click();
  for(let i=total();i<n;i++)$('addSpeedAttempt').onclick();
  window.deltaRefreshFullLabels();sync();
 };
 // An empty time normally means N. Require an explicit code for multi-attempt entries.
 form.addEventListener('submit',e=>{
  if(!enabled()||total()===1)return;
  const blank=[$('time'),...queue.querySelectorAll('[data-field=time]')].find(x=>!x.value.trim());
  if(!blank)return;
  e.preventDefault();e.stopImmediatePropagation();
  alert(noteT('빈 시도에 기록이나 코드를 입력하거나 시도 횟수를 줄여줘.','Enter a time or code for each attempt, or reduce the count.'));
  blank.focus();
 },true);
 const watch=new MutationObserver(sync);
 watch.observe(queue,{childList:true});
 for(const el of [$('timeFields'),$('speedBatch')])watch.observe(el,{attributes:true,attributeFilter:['hidden']});
 watch.observe(form,{attributes:true,attributeFilter:['class']});
 watch.observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 form.addEventListener('change',sync);
 sync();
})();
