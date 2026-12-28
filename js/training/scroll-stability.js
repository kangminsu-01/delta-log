// Count edits keep the visible field. An explicit add reveals only the newly
// appended attempt in the clicked exercise, set or superset member.
(function(){
 const attempts='#addSpeedAttempt,#partFields [data-add],#addRun,#sprintExercises330 [data-add-rep],#addBoulder330,#boulderFields330 [data-add-rep],#speedExtraExercises .rep-add,#speedSupersetPanel .rep-add,#compIndependentForm [data-add="practice"],#compIndependentForm [data-add="qualification"]';
 const other='#addPart,#addSprintExercise330,#speedExtraExercises .speed-add-button,#speedSupersetPanel .speed-add-button,#addPlyo';
 const selector=attempts+','+other;
 function lastRow(b){
  if(b.id==='addSpeedAttempt')return $('queuedSpeed').lastElementChild;
  if(b.matches('#partFields [data-add]'))return b.parentElement.querySelector('[data-reps]').lastElementChild;
  if(b.matches('#speedExtraExercises .rep-add'))return b.previousElementSibling;
  if(b.matches('#speedSupersetPanel .rep-add'))return b.closest('.ss-member').querySelector('.ss-attempts').lastElementChild;
  if(b.id==='addRun')return $('runRows').lastElementChild;
  if(b.id==='addBoulder330')return $('boulderSets330').lastElementChild;
  return b.parentElement.querySelector('.run-rows330,.boulder-reps330,.compRows')?.lastElementChild;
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
  if(b.matches(attempts)&&!(b.id==='addBoulder330'&&$('boulderType330').value==='endurance')){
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
})();
