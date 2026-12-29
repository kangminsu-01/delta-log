// Each input card represents one set. Older grouped sets are expanded only when opened for editing.
function plyoSetCount(value){
 const count=Number(value);
 return Number.isSafeInteger(count)&&count>0?count:1;
}
function plyoEA(row){
 return {weightEA:row.querySelector('[data-ea=weight]').checked,repsEA:row.querySelector('[data-ea=reps]').checked};
}
function plyoRow(w={}){
 const box=$('plyoRows'),row=document.createElement('div');
 row.className='weight-extra';
 row.innerHTML='<div class="plyo-head"><strong></strong><button type="button" class="plyo-remove" aria-label="Remove set" translate="no" data-entry-minus>−</button></div><div class="row">'+
 [['height','HEIGHT (cm)'],['distance','DISTANCE (m)'],['plyoWeight','WEIGHT (kg)'],['reps','REPS']].map(([k,l])=>{
  const ea=k==='plyoWeight'?'weight':k==='reps'?'reps':null;
  const field=`<label>${l}<input type="number" min="${k==='reps'?1:0}" step="${k==='reps'?1:'any'}" inputmode="${k==='reps'?'numeric':'decimal'}" data-plyo="${k}"></label>`;
  return ea?`<div class="plyo-field">${field}<label class="ea-check"><input type="checkbox" data-ea="${ea}" aria-label="${ea} EA">EA</label></div>`:field;
 }).join('')+
 '<input type="hidden" data-plyo="sets" value="1"><input type="hidden" data-plyo="restSeconds"></div>';
 box.append(row);
 setEA(row,w,false);
 for(const el of row.querySelectorAll('input[data-plyo]'))el.value=el.dataset.plyo==='sets'?1:w[el.dataset.plyo]??'';
 row.querySelector('button').onclick=()=>{if(box.children.length>1)row.remove();numberPlyo();};
 numberPlyo();return row;
}
function plyoRecordRows(w){return Array.from({length:plyoSetCount(w.sets)},()=>plyoRow(w));}
// Previous drafts carried the quantity in each row. Keep the same total sets and measurements.
function expandPlyoDraftRows(){
 for(const row of [...$('plyoRows').children]){
  const values=Object.fromEntries([...row.querySelectorAll('input[data-plyo]')].map(el=>[el.dataset.plyo,el.value]));
  Object.assign(values,plyoEA(row));
  const count=plyoSetCount(values.sets);row.querySelector('[data-plyo=sets]').value=1;
  let previous=row;
  for(let i=1;i<count;i++){const next=plyoRow(values);previous.after(next);previous=next;}
 }
 numberPlyo();
}
function numberPlyo(){
 const rows=[...$('plyoRows').children];
 rows.forEach((r,i)=>{r.querySelector('strong').textContent='SET '+(i+1);r.querySelector('button').hidden=rows.length===1;});
}
function refreshPlyo(){
 const active=$('category').value==='Plyometrics';$('plyoFields').hidden=!active;
 for(const el of $('plyoRows').querySelectorAll('input'))el.disabled=!active;
 if(active&&!$('plyoRows').children.length)plyoRow();
}
$('addPlyo').onclick=()=>plyoRow();
const plyoUpdate=updateFields;updateFields=function(){plyoUpdate();refreshPlyo();};
const plyoReset=resetForm;resetForm=function(...a){$('plyoRows').replaceChildren();plyoReset(...a);refreshPlyo();};
const plyoEdit=editWorkout;editWorkout=function(id){
 plyoEdit(id);const w=workouts.find(x=>String(x.id)===String(id));
 if(w?.category==='Plyometrics'&&String(editingId)===String(id)){$('plyoRows').replaceChildren();plyoRecordRows(w);refreshPlyo();}
};
function savePlyo(e){
 e.preventDefault();
 const exercise=$('exercise').value.trim().replace(/\s+/g,' ').toUpperCase(),rpe=num('rpe');
 if(!exercise)return alert('Enter an exercise name.');
 if(rpe!==null&&(!Number.isFinite(rpe)||rpe<1||rpe>10))return alert('Check RPE.');
 const base={category:'Plyometrics',exercise,date:$('date').value,sessionNumber:$('sessionNumber').value,sessionPeriod:$('sessionPeriod').value,rpe:rpe??null,memo:$('memo').value,time:0,weight:0,failed:false,reaction:null,netTime:null};
 const batch=[];
 for(const row of $('plyoRows').children){
  const v=Object.fromEntries([...row.querySelectorAll('input[data-plyo]')].map(el=>[el.dataset.plyo,el.value===''?null:Number(el.value)]));
  if(!Number.isInteger(v.reps)||v.reps<1||Object.values(v).some(n=>n!==null&&(!Number.isFinite(n)||n<0)))return alert('Check reps and measurements.');
  batch.push({...base,...v,...plyoEA(row),sets:1,id:batch.length===0&&editingId?editingId:newWeightId()});
 }
 if(!persist([...batch,...workouts.filter(w=>String(w.id)!==String(editingId))]))return;
 selectedDate=base.date;currentMonth=new Date(base.date+'T12:00:00');resetForm(base.date,base.category,'full','',base.sessionNumber,base.sessionPeriod);renderAll();
}
refreshPlyo();
