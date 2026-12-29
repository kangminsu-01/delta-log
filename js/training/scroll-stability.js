// Count edits keep the visible field. An explicit add reveals only the newly
// appended attempt in the clicked exercise, set or superset member.
(function(){
 const attempts='#addRun,#sprintExercises330 [data-add-rep],#addBoulder330,#boulderFields330 [data-add-rep]';
 const other='#addSprintExercise330,#speedExtraExercises .speed-add-button,#speedSupersetPanel .speed-add-button,#addPlyo';
 const timed='#addSpeedAttempt,#addPart,#partFields [data-add],#speedExtraExercises .rep-add,#speedSupersetPanel .rep-add,.speed-add-set,#compIndependentForm [data-add]';
 const selector=attempts+','+other+','+timed;
 const additions=new WeakMap();
 function nextTime(b){
  // Re-rendering a superset replaces both the old inputs and the add button.
  if(b.matches('#speedSupersetPanel .speed-add-set')){
   const panel=$('speedSupersetPanel'),index=panel.querySelectorAll('.ss-round').length;
   return ()=>panel.querySelectorAll('.ss-round')[index]?.querySelector('input[data-field=time]');
  }
  const scope=b.id==='addSpeedAttempt'?$('queuedSpeed'):
   b.id==='addPart'?$('partRows'):
   b.matches('#partFields [data-add]')?b.parentElement.querySelector('[data-reps]'):
   b.matches('#compIndependentForm [data-add]')?b.closest('[data-phase]').querySelector('.compRows'):
   b.matches('.speed-add-set')?b.closest('.speed-extra-card'):b.closest('.ss-member,.ss-round');
  if(!scope)return;
  const times=()=>scope.querySelectorAll('input[data-field=time],input[data-k=time]');
  const index=times().length;
  return ()=>times()[index];
 }
 function lastRow(b){
  if(b.id==='addRun')return $('runRows').lastElementChild;
  if(b.id==='addBoulder330')return $('boulderSets330').lastElementChild;
  return b.parentElement.querySelector('.run-rows330,.boulder-reps330')?.lastElementChild;
 }
 let pending=0;
 // An interaction with the next field supersedes a queued scroll restoration.
 const cancelPending=()=>{cancelAnimationFrame(pending);pending=0;};
 for(const type of ['pointerdown','focusin','input','wheel'])document.addEventListener(type,cancelPending,true);
 document.addEventListener('pointerdown',e=>{if(e.target.closest(selector))e.preventDefault();},true);
 document.addEventListener('click',e=>{
  const b=e.target.closest(selector);
  if(!b||!e.isTrusted)return; // Draft restoration also invokes add buttons.
  cancelAnimationFrame(pending);
  if(b.matches(timed)){additions.set(e,nextTime(b));return;}
  if(b.matches(attempts)&&!(b.id==='addBoulder330'&&$('boulderType330').value!=='boulder')){
   const before=lastRow(b);
   pending=requestAnimationFrame(()=>{
    if(!b.isConnected)return;
    const row=lastRow(b);
    if(!row||row===before||!row.getClientRects().length)return;
    row.scrollIntoView({block:'start',inline:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
   });
   return;
  }
  const x=window.scrollX,y=window.scrollY;
  const restore=()=>{if(Math.abs(window.scrollY-y)>1||Math.abs(window.scrollX-x)>1)window.scrollTo({left:x,top:y,behavior:'instant'});};
  pending=requestAnimationFrame(()=>{restore();pending=requestAnimationFrame(restore);});
 },true);
 // Keep focus inside the user gesture so mobile browsers can show the keyboard.
 document.addEventListener('click',e=>{
  const input=additions.get(e)?.();
  if(!input||input.disabled||!input.getClientRects().length)return;
  input.focus({preventScroll:true});
  pending=requestAnimationFrame(()=>{
   if(document.activeElement===input)input.scrollIntoView({block:'center',inline:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  });
 });
})();
