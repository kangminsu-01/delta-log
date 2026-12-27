// 휴식일에도 훈련을 생성하지 않고 날짜별 신체 데이터를 기록한다.
(()=>{
 const t=(ko,en)=>document.documentElement.lang==='ko'?ko:en;
 window.deltaDailyBodyButton=(container,date)=>{
  const button=document.createElement('button');button.type='button';button.className='secondary-button';button.textContent=t('컨디션 기록 수정','Edit daily condition');const actions=document.createElement('div');actions.className='daily-body-actions318';actions.append(button);container.append(actions);
  button.onclick=()=>{
   const owner=activeUser?.id;if(!approved||!owner)return;
   const previous=sleepRecords[date]||{},dlg=document.createElement('dialog'),form=document.createElement('form');dlg.append(form);document.body.append(dlg);
   const heading=document.createElement('h3');heading.textContent=date;form.append(heading);
   const fields={},conditionRow=document.createElement('div');conditionRow.className='row daily-condition-row';form.append(conditionRow);
   for(const [key,ko,en,value,min,max,step] of [['score','수면 점수','Sleep score',previous.score,0,100,1],['hours','수면 시간 (시)','Sleep hours',previous.minutes==null?null:Math.floor(previous.minutes/60),0,24,1],['minutes','수면 시간 (분)','Sleep minutes',previous.minutes==null?null:previous.minutes%60,0,59,1],['weight','체중 (kg)','Weight (kg)',previous.weight,0.01,1000,'any'],['fatigue','피로도 (1–10)','Fatigue (1–10)',previous.fatigue,1,10,1],['stress','스트레스 (1–10)','Stress (1–10)',previous.stress,1,10,1]]){
    const label=document.createElement('label'),input=document.createElement('input');label.textContent=t(ko,en);input.type=key==='weight'?'text':'number';if(key==='hours'||key==='minutes')input.inputMode='numeric';if(key==='weight'){input.inputMode='decimal';input.pattern='[0-9]+([.,][0-9]+)?';}input.min=min;input.max=max;input.step=step;input.value=value??'';label.append(input);(['score','fatigue','stress'].includes(key)?conditionRow:form).append(label);fields[key]=input;
   }
   const clock=attachSleepTimeAdvance(fields.hours,fields.minutes,'daily');clock.load(previous);
   const buttons=document.createElement('div');buttons.className='row';const cancel=document.createElement('button'),save=document.createElement('button');cancel.type='button';cancel.className='secondary-button';cancel.textContent=t('취소','Cancel');save.type='submit';save.className='primary';save.textContent=t('저장','Save');buttons.append(cancel,save);form.append(buttons);cancel.onclick=()=>dlg.close();
   dlg.addEventListener('close',()=>dlg.remove(),{once:true});
   form.onsubmit=e=>{e.preventDefault();if(!approved||activeUser?.id!==owner)return dlg.close();if(!clock.validate()||!form.reportValidity())return;const v=k=>fields[k].value===''?null:Number(fields[k].value.replace(',','.')),h=v('hours'),m=v('minutes'),score=v('score'),weight=v('weight'),fatigue=v('fatigue'),stress=v('stress'),minutes=h==null&&m==null?null:(h??0)*60+(m??0);if(weight!=null&&(!Number.isFinite(weight)||weight<=0||weight>1000))return alert(t('체중을 확인해 줘.','Check body weight.'));if(minutes>1440)return alert(t('수면 시간은 24시간 이하로 입력해 주세요.','Sleep duration must not exceed 24 hours.'));if(!sleepRecords[date]&&!clock.times().naps.length&&!clock.times().bedtime&&!clock.times().wakeTime&&[score,weight,minutes,fatigue,stress].every(x=>x==null))return dlg.close();
    const next={...sleepRecords,[date]:{...sleepRecords[date],...clock.times(),score,weight,minutes,fatigue,stress}};try{accountStore.setItem('athlogSleep',JSON.stringify(next));}catch{return alert(t('저장 실패','Save failed'));}sleepRecords=next;dlg.close();renderAll();window.deltaProfileRefresh?.();
   };dlg.showModal();
  };
 };
})();
