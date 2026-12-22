// Keep the visible viewport stable when the user adds an attempt, REP or SET.
(function(){
 const selector='#addSpeedAttempt,#addPart,#partFields [data-add],#addRun,#addSprintExercise330,#sprintExercises330 [data-add-rep],#addBoulder330,#boulderFields330 [data-add-rep],#speedExtraExercises .speed-add-button,#speedSupersetPanel .speed-add-button,#addPlyo';
 const form=$('workoutForm');
 form.addEventListener('pointerdown',e=>{if(e.target.closest(selector))e.preventDefault();},true);
 form.addEventListener('click',e=>{
  const b=e.target.closest(selector);if(!b)return;const x=window.scrollX,y=window.scrollY;
  const restore=()=>{if(Math.abs(window.scrollY-y)>1||Math.abs(window.scrollX-x)>1)window.scrollTo({left:x,top:y,behavior:'instant'});};
  queueMicrotask(restore);
  requestAnimationFrame(()=>{restore();requestAnimationFrame(restore);});
 },true);
})();
