/* 볼더링과 지구력: 기존 Bouldering 분류에 세부 운동을 저장한다. */
(function(){
 const t=noteT, form=$('workoutForm');
 const panel=document.createElement('section');panel.id='boulderFields330';panel.hidden=true;
 panel.innerHTML='<label><span data-boulder-title></span><select id="boulderType330"><option value="boulder">Bouldering</option><option value="endurance">Endurance</option><option value="lead">Lead</option></select></label><div id="boulderSets330"></div><button type="button" class="speed-add-button" id="addBoulder330"></button>';
 $('partFields').after(panel);
 const type=$('boulderType330'),sets=$('boulderSets330'),add=$('addBoulder330');
 attachThreeChoices(type,[['boulder','볼더링','Bouldering'],['endurance','지구력','Endurance'],['lead','리드','Lead']],['훈련 종류','Training type']);
 const field=(k)=>'<label><span data-label="'+k+'"></span><input data-boulder="'+k+'" autocomplete="off"></label>';
 const input=(row,k)=>row.querySelector('[data-boulder="'+k+'"]');
 const allRows=()=>[...sets.querySelectorAll('.boulder-rep330')];
 function suggestions(row,k){
  const x=input(row,k),list=document.createElement('datalist');list.id='boulder-suggest-'+newWeightId();x.setAttribute('list',list.id);row.append(list);
  const values=[...new Set(workouts.filter(w=>w.category==='Bouldering').map(w=>String(k==='route'?w.routeName||w.exercise||'':w.grade||'')).filter(Boolean))].sort();
  list.replaceChildren(...values.map(v=>new Option(v)));
 }
 function paint(){
  panel.querySelector('[data-boulder-title]').textContent=t('훈련 종류','Training type');add.textContent=type.value!=='boulder'?t('+ 세트 추가','+ Add set'):t('+ 시도 추가','+ Add attempt');
  panel.classList.toggle('endurance330',type.value!=='boulder');
  [...sets.children].forEach((group,i)=>{
   group.querySelector('.boulder-set-title330').textContent=type.value!=='boulder'?'SET '+(i+1):t('볼더링 ','Bouldering ')+(i+1);
   group.querySelector('[data-delete]').hidden=sets.children.length===1;
   group.querySelector('[data-add-rep]').hidden=type.value==='boulder';group.querySelector('[data-add-rep]').textContent=t('+ 횟수 추가','+ Add rep');
   [...group.querySelectorAll('.boulder-rep330')].forEach((row,j)=>{
    row.querySelector('strong').textContent='REP '+(j+1);
    row.querySelector('.boulder-rep-head331').hidden=type.value==='boulder';
    row.querySelector('[data-remove]').hidden=type.value==='boulder'||group.querySelector('.boulder-reps330').children.length===1;
    row.querySelector('[data-label="route"]').textContent=type.value!=='boulder'?t('루트명','Route'):t('루트명 (선택)','Route (optional)');
    row.querySelector('[data-label="grade"]').textContent=type.value!=='boulder'?t('난이도','Grade'):t('난이도 (선택)','Grade (optional)');
    row.querySelector('[data-label="holds"]').textContent=t('홀드 개수','Holds');
    row.querySelector('[data-label="memo"]').textContent=t('시도 메모 (선택)','Attempt note (optional)');
    row.querySelector('.boulder-holds330').hidden=type.value==='boulder';
    const memo=row.querySelector('.boulder-memo330');
    memo.hidden=false;
    if(type.value==='boulder'){
     row.prepend(memo);row.querySelector('[data-label=memo]').textContent=t('자유 메모','Notes');
     input(row,'memo').placeholder=t('예) 60분 · 슬랩과 오버행 위주','e.g. 60 min on slabs');input(row,'memo').rows=4;
    }else{row.append(memo);input(row,'memo').placeholder='';input(row,'memo').rows=2;}
   });
  });type.deltaChoicePaint?.();
 }
 function rep(group,w={}){
  const row=document.createElement('div');row.className='boulder-rep330';
  row.innerHTML='<div class="boulder-rep-head331 weight-set-head"><strong></strong><button type="button" class="secondary-button weight-set-remove" data-remove aria-label="Remove rep" translate="no" data-entry-minus>−</button></div><div class="boulder-fields-row330">'+field('route')+field('grade')+'<label class="boulder-holds330"><span data-label="holds"></span><input data-boulder="holds" inputmode="numeric"></label></div><label class="boulder-memo330"><span data-label="memo"></span><textarea data-boulder="memo" rows="2"></textarea></label>';
  const box=group.querySelector('.boulder-reps330');box.append(row);input(row,'route').value=w.routeName??w.exercise??'';input(row,'grade').value=w.grade??'';input(row,'holds').value=w.holdCount??'';input(row,'memo').value=w.memoKind==='attempt'?w.memo||'':w.attemptMemo||'';
  if(w.id!=null)row.dataset.originalId=String(w.id);
  suggestions(row,'route');suggestions(row,'grade');
  input(row,'holds').addEventListener('input',e=>{const x=e.target,v=x.value.replace(/\D/g,'');if(x.value!==v)x.value=v;});
  row.querySelector('[data-remove]').onclick=()=>{if(box.children.length>1)row.remove();paint();};paint();return row;
 }
 function group(records=[]){
  const g=document.createElement('div');g.className='weight-extra boulder-set330';g.innerHTML='<div class="boulder-set-head331 weight-set-head"><strong class="boulder-set-title330"></strong><button type="button" class="secondary-button weight-set-remove" data-delete aria-label="Remove set" translate="no" data-entry-minus>−</button></div><div class="boulder-reps330"></div><button type="button" class="speed-add-button" data-add-rep></button>';
  sets.append(g);g.querySelector('[data-add-rep]').onclick=()=>{const previous=g.querySelector('.boulder-reps330').lastElementChild;rep(g,previous?{routeName:input(previous,'route').value,grade:input(previous,'grade').value,holdCount:input(previous,'holds').value}:{});};
  g.querySelector('[data-delete]').onclick=()=>{if(sets.children.length>1)g.remove();paint();};(records.length?records:[{}]).forEach(w=>rep(g,w));return g;
 }
 function load(rows){sets.replaceChildren();type.value=['lead','endurance'].includes(rows[0]?.boulderType)?rows[0].boulderType:'boulder';previousType=type.value;if(type.value!=='boulder'){const map=new Map();for(const w of rows){const key=String(w.boulderSet||1);if(!map.has(key))map.set(key,[]);map.get(key).push(w);}for(const list of map.values())group(list);}else for(const w of rows)group([w]);if(!sets.children.length)group();paint();}
 function snapshot(){return {type:type.value,sets:[...sets.children].map(g=>[...g.querySelectorAll('.boulder-rep330')].map(r=>({routeName:input(r,'route').value,grade:input(r,'grade').value,holdCount:input(r,'holds').value,memo:input(r,'memo').value,memoKind:'attempt',id:r.dataset.originalId||undefined})))};}
 function restore(data){if(!data)return;sets.replaceChildren();type.value=data.type;previousType=type.value;for(const rows of data.sets||[])group(rows);if(!sets.children.length)group();paint();}
 function refresh(){panel.hidden=$('category').value!=='Bouldering';if(!panel.hidden){$('exerciseWrap').hidden=true;$('exercise').required=false;if(!sets.children.length)group();}paint();}
 add.onclick=()=>group();let previousType=type.value;type.onchange=()=>{if(type.value!==previousType&&allRows().some(r=>input(r,'route').value||input(r,'grade').value||input(r,'holds').value||input(r,'memo').value)){if(!confirm(t('클라이밍 종류를 바꾸면 현재 입력한 내용이 지워져. 변경할까?','Change the current climbing type and clear its draft?'))){type.value=previousType;paint();return;}sets.replaceChildren();group();}previousType=type.value;paint();};
 let prior=updateFields;updateFields=function(){prior();refresh();};
 const priorReset=resetForm;resetForm=function(...a){sets.replaceChildren();type.value='boulder';previousType='boulder';const r=priorReset(...a);refresh();return r;};
 const priorEdit=editWorkout;editWorkout=function(id){priorEdit(id);const w=workouts.find(x=>String(x.id)===String(id));if(w?.category==='Bouldering'&&String(editingId)===String(id))load([w]);};
 const priorSubmit=form.onsubmit;form.onsubmit=function(e){if($('category').value!=='Bouldering')return priorSubmit.call(this,e);e.preventDefault();
  const d=snapshot(),rows=[],groupId=newWeightId(),endurance=d.type!=='boulder';for(const [si,set] of d.sets.entries())for(const [ri,w] of set.entries()){
   const route=w.routeName.trim(),grade=w.grade.trim(),holds=w.holdCount===''?null:Number(w.holdCount);
   if(endurance&&(!route||!grade||!Number.isInteger(holds)||holds<=0))return alert(t('루트명·난이도'+(endurance?'·홀드 개수를':'를')+' 확인해 줘.','Check route, grade and hold count.'));
   const old=workouts.find(x=>String(x.id)===String(w.id))||{};
   rows.push({...old,id:w.id||(!rows.length&&editingId?editingId:newWeightId()),date:$('date').value,sessionNumber:$('sessionNumber').value,sessionPeriod:$('sessionPeriod').value,location:$('trainingLocation').value,category:'Bouldering',exercise:route||'Bouldering',routeName:route,grade,boulderType:d.type,boulderGroup:old.boulderGroup||groupId,boulderSet:si+1,boulderRep:ri+1,holdCount:endurance?holds:null,memo:w.memo,memoKind:'attempt',weight:0,reps:1,sets:1,time:null,reaction:null,netTime:null,failed:false});
  }
  const ids=new Set(rows.map(w=>String(w.id)));if(editingId)ids.add(String(editingId));if(!persist([...rows,...workouts.filter(w=>!ids.has(String(w.id)))]))return;
  selectedDate=$('date').value;currentMonth=new Date(selectedDate+'T12:00:00');resetForm(selectedDate,'Bouldering','full','',$('sessionNumber').value,$('sessionPeriod').value);renderAll();
 };
 window.deltaBoulder330={snapshot,restore,load,nodes:allRows};new MutationObserver(paint).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});refresh();
})();
