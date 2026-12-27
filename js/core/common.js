// 공통 DOM 접근 함수와 종목별 색상
const $ = id => document.getElementById(id), categories = [
    'Speed', 'Weights', 'Running', 'Sprint', 'Bouldering', 'Other', 'Plyometrics'
], colors = Object.fromEntries(categories.map((c, i) => [
    c, [
        '#ef4444', '#22c55e', '#fb923c', '#8b5cf6', '#f472b6', '#9ca3af', '#facc15'
    ][i]
]));
// 러닝은 장거리, 스프린트는 단거리·템포·플라이를 별도 분류한다.
const isRunningCategory=c=>c==='Running'||c==='Sprint';
const isSprintType=v=>['SPRINT','TEMPO','FLY','INTERVAL'].includes(String(v??'').trim().toUpperCase());
function sprintDistance331(records){
 const meters=value=>{const n=Number(value);return Number.isFinite(n)&&n>0?n:0;};
 return records.reduce((sum,w)=>sum+meters(w.distance)+(String(w.runType||'').toUpperCase()==='FLY'?meters(w.flyAccelDistance):0),0);
}
function distanceLabel331(value){return new Intl.NumberFormat(document.documentElement.lang==='ko'?'ko-KR':'en-US',{maximumFractionDigits:2}).format(value)+' m';}

// 세 칸 선택 버튼은 원래 select 값을 그대로 사용하므로 저장 형식이 변하지 않는다.
function attachThreeChoices(select,choices,label){
 if(select.deltaChoicePaint)return select.deltaChoicePaint;
 const row=document.createElement('span');row.className='delta-three-choice';row.setAttribute('role','group');row.setAttribute('translate','no');
 select.hidden=true;select.tabIndex=-1;select.setAttribute('aria-hidden','true');select.after(row);
 const buttons=choices.map(([v,ko,en])=>{const b=document.createElement('button');b.type='button';b.dataset.value=v;b.onclick=()=>{if(select.disabled)return;select.value=v;select.dispatchEvent(new Event('change',{bubbles:true}));paint();};row.append(b);return {b,v,ko,en};});
 function paint(){const ko=document.documentElement.lang==='ko';row.setAttribute('aria-label',label[ko?0:1]);for(const x of buttons){const title=ko?x.ko:x.en;if(x.b.textContent!==title)x.b.textContent=title;const on=select.value===x.v;x.b.classList.toggle('active',on);x.b.setAttribute('aria-pressed',String(on));x.b.disabled=select.disabled;}}
 select.deltaChoicePaint=paint;select.addEventListener('change',paint);paint();return paint;
}
// Advance to the minute field after entering a two-digit hour on a mobile keyboard.
function advanceClock315(input,event,next,duration=false){
 if(document.activeElement!==input||event.isComposing||event.inputType?.startsWith('delete')||
    !/^\d{2}:\d{2}$/.test(input.value)||parseSleepClock(input.value,duration)==null)return;
 const target=next();
 if(target){target.focus();target.select();}
}
function parseSleepClock(value,duration=false){
 const m=/^(\d{1,2}):?(\d{2})$/.exec(value);
 if(!m||+m[2]>59)return null;
 const total=Number(m[1])*60+Number(m[2]);
 return total<(duration?1441:1440)?total:null;
}
function sleepClockText(n){return n==null?'':String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');}
function attachSleepTimeAdvance(hours,minutes,mode='workout'){
 const wrap=document.createElement('div');
 wrap.className='sleep-clock315';
 const anchor=hours.closest('label');
 if(mode==='daily'){anchor.before(wrap);anchor.hidden=true;minutes.closest('label').hidden=true;}
 else{anchor.parentElement.before(wrap);anchor.parentElement.hidden=true;anchor.parentElement.style.setProperty('display','none','important');}
 const labels=[],naps=[];
 const extra=document.createElement('div'),add=document.createElement('button'),summary=document.createElement('div'),total=document.createElement('strong'),caption=document.createElement('span'),serialized=document.createElement('input');
 serialized.type='hidden';
 if(mode==='workout')serialized.id='sleepExtras';
 if(mode==='competition')serialized.name='sleepExtras';
 add.type='button';add.className='secondary-button';
 summary.className='sleep-total315';summary.setAttribute('aria-live','polite');summary.append(caption,total);
 labels.push(()=>{caption.textContent=dlText('총수면','Total sleep');add.textContent=dlText('＋ 수면 추가','＋ Add sleep');});
 function segment(parent,primary){
 const pair=document.createElement('div');pair.className='sleep-pair315';parent.append(pair);

 function make(key,ko,en,parent){
  const label=document.createElement('label'),title=document.createElement('span'),x=document.createElement('input');
  label.append(title,x);parent.append(label);const translate=()=>title.textContent=dlText(ko,en);translate();if(primary)labels.push(translate);
  x.type='text';x.inputMode='numeric';x.placeholder='HH:MM';x.autocomplete='off';x.maxLength=5;
  if(primary&&mode==='workout')x.id=key;
  if(primary&&mode==='competition')x.name=key;
  x.oninput=e=>{
   x.setCustomValidity('');
   if(!e.inputType?.startsWith('delete')&&/^\d{3,4}$/.test(x.value))x.value=x.value.slice(0,2)+':'+x.value.slice(2);
   if(x!==duration)calculate();
   sync();
   advanceClock315(x,e,()=>{
    if(x===bed)return wake;
    if(x===wake)return duration;
    const clocks=[...wrap.querySelectorAll('input:not([type=hidden])')];
    return clocks[clocks.indexOf(x)+1];
   },x===duration);
  };
  x.onblur=()=>{
   if(/^\d{2}:\d$/.test(x.value)){
    const digits=x.value.replace(':','');x.value='0'+digits[0]+':'+digits.slice(1);
    if(x!==duration)calculate();sync();
   }
   if(validate(x)&&x.value)x.value=sleepClockText(parseSleepClock(x.value,x===duration));};
  return x;
 }
 const bed=make('bedtime','취침 시간','Bedtime',pair),wake=make('wakeTime','기상 시간','Wake time',pair),duration=make('sleepDuration','구간 수면시간','Sleep duration',parent);
 function calculate(){
  const b=parseSleepClock(bed.value),w=parseSleepClock(wake.value);
  if(b!=null&&w!=null){duration.value=sleepClockText((w-b+1440)%1440);duration.setCustomValidity('');}
 }
 function validate(x){
  const ok=!x.value||parseSleepClock(x.value,x===duration)!=null;
  x.setCustomValidity(ok?'':dlText('HH:MM 형식의 시간을 확인해 주세요.','Check the time (HH:MM).'));return ok;
 }
 return {
  load(r={}){bed.value=r.bedtime||'';wake.value=r.wakeTime||'';duration.value=r.sleepDuration??sleepClockText(r.minutes);for(const x of [bed,wake,duration])x.setCustomValidity('');},
  validate(){for(const x of [bed,wake,duration])if(!validate(x)){x.reportValidity();return false;}return true;},
  data(){return {bedtime:bed.value,wakeTime:wake.value,sleepDuration:duration.value};},
  record(){return {bedtime:sleepClockText(parseSleepClock(bed.value)),wakeTime:sleepClockText(parseSleepClock(wake.value)),minutes:parseSleepClock(duration.value,true)};}
 };
 }
 const main=segment(wrap,true);
 wrap.append(extra,add,summary,serialized);
 function sync(){
  const parts=[main,...naps].map(x=>x.record().minutes).filter(n=>n!=null);
  const n=parts.length?parts.reduce((a,b)=>a+b,0):null;
  hours.value=n==null?'':Math.floor(n/60);minutes.value=n==null?'':n%60;
  total.textContent=sleepClockText(n)||'--:--';
  serialized.value=JSON.stringify(naps.map(x=>x.data()));
  return n;
 }
 function appendNap(r={}){
  const box=document.createElement('div'),remove=document.createElement('button');
  box.className='sleep-nap315';extra.append(box);
  const row=segment(box,false);row.load(r);naps.push(row);
  remove.type='button';remove.textContent='−';remove.setAttribute('aria-label',dlText('추가 수면 삭제','Remove sleep'));box.append(remove);
  remove.onclick=()=>{naps.splice(naps.indexOf(row),1);box.remove();sync();wrap.dispatchEvent(new Event('input',{bubbles:true}));};
 }
 add.onclick=()=>{appendNap();sync();extra.lastElementChild.querySelector('input').focus();};
 function restore(list){
  extra.replaceChildren();naps.length=0;
  if(Array.isArray(list))for(const r of list)if(r&&typeof r==='object')appendNap(r);
  sync();
 }
 function refresh(){labels.forEach(fn=>fn());}
 refresh();
 if(mode==='workout')new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 return {
  load(r={}){
   const list=Array.isArray(r.naps)?r.naps:[];
   const napMinutes=list.reduce((n,x)=>n+Number(x?.minutes||0),0);
   const primary=r.minutes==null?null:Math.max(0,r.minutes-napMinutes);
   main.load({...r,minutes:primary===0&&napMinutes?null:primary});restore(list);
  },
  restoreDraft(){let list=[];try{list=JSON.parse(serialized.value||'[]');}catch{}restore(list);},
  validate(){
   if(![main,...naps].every(x=>x.validate()))return false;
   if(sync()>1440){alert(dlText('총수면은 24시간을 넘을 수 없어요.','Total sleep cannot exceed 24 hours.'));return false;}
   return true;
  },
  times(){const {bedtime,wakeTime}=main.record();return {bedtime,wakeTime,naps:naps.map(x=>x.record()).filter(r=>r.minutes!=null||r.bedtime||r.wakeTime)};}
 };
}
const tempoPercents331=[60,70,80];
const sprintTempoPercents340=[...tempoPercents331,90];
function setTempoChoices331(select,enabled,numeric=false){
 if(!select._tempoControl331){
  const percents=numeric?sprintTempoPercents340:tempoPercents331;
  attachThreeChoices(select,percents.map(v=>[numeric?String(v):v+'%',v+'%',v+'%']),['강도','Intensity']);
  const row=select.nextElementSibling;
  if(numeric)row.classList.add('sprint-tempo-choices340');
  const existing=document.createElement('small');existing.className='tempo-existing331';existing.hidden=true;row.after(existing);
  const original=select.deltaChoicePaint;
  select._tempoControl331={row,existing,active:false,values:percents.map(v=>numeric?String(v):v+'%')};
  select.deltaChoicePaint=function(){original();const c=select._tempoControl331,legacy=c.active&&select.value&&!c.values.includes(select.value);c.existing.hidden=!legacy;
   if(legacy)c.existing.textContent=(document.documentElement.lang==='ko'?'기존 기록: ':'Existing record: ')+select.value+(numeric?'%':'');};
  select.addEventListener('change',()=>select.deltaChoicePaint());
 }
 const c=select._tempoControl331;c.active=enabled;c.row.hidden=!enabled;select.hidden=enabled;select.tabIndex=enabled?-1:0;select.setAttribute('aria-hidden',String(enabled));select.deltaChoicePaint();
}
const upperPlace=v=>String(v??'').replace(/[a-z]/g,c=>c.toUpperCase());
const speedModeChoices=[['','일반','Normal'],['accelerate','엑셀','Accelerate'],['weighted','저항','Resistance']];
// Legacy weighted records without a resistance type are weight records.
const resistanceChoices=[['weight','중량','Weight'],['band','밴드','Band']];
const bandLevels=[['light','약함','Light resistance'],['medium','보통','Medium resistance'],['heavy','강함','Heavy resistance'],['extra-heavy','매우 강함','Extra heavy resistance']];
function bandLabel(v){const x=bandLevels.find(b=>b[0]===v);return x?x[document.documentElement.lang==='ko'?1:2]:'—';}
function bandOptions(){return bandLevels.map(b=>'<option value="'+b[0]+'">'+b[2]+'</option>').join('');}
function loadFields(mode,kind,kg,band){
 const isBand=mode==='weighted'&&kind==='band';
 return {speedLoadMode:mode||null,speedResistanceType:mode==='weighted'?(isBand?'band':'weight'):null,speedLoadKg:mode&&!isBand&&String(kg??'').trim()!==''?Number(kg):null,speedBandLevel:isBand?(band||null):null};
}
function validLoad(w){return !w.speedLoadMode||(w.speedResistanceType==='band'?bandLevels.some(b=>b[0]===w.speedBandLevel):Number.isFinite(w.speedLoadKg)&&w.speedLoadKg>=0);}
function speedLoadSignature(w){return [w.speedLoadMode||'normal',w.speedResistanceType==='band'?'band':'weight',w.speedResistanceType==='band'?w.speedBandLevel:w.speedLoadKg??null];}
function speedLoadText(w){const ko=document.documentElement.lang==='ko';if(!w.speedLoadMode)return '';if(w.speedResistanceType==='band')return (ko?'저항 · 밴드 ':'Resistance · Band ')+bandLabel(w.speedBandLevel);return (w.speedLoadMode==='accelerate'?(ko?'엑셀':'Accelerate'):(ko?'저항 · 중량':'Resistance · Weight'))+(w.speedLoadKg!=null?' '+w.speedLoadKg+' kg':'');}
function readSpeedLoad(row=null){return loadFields($('speedLoadMode')?.value,$('speedResistanceType')?.value,row?row.querySelector('[data-k=loadkg]')?.value:$('fullLoadKg')?.value,row?row.querySelector('[data-k=bandlevel]')?.value:$('speedBandLevel')?.value);}
function setSpeedLoad(w){$('speedLoadMode').value=w.speedLoadMode||'';$('speedResistanceType').value=w.speedResistanceType==='band'?'band':'weight';$('fullLoadKg').value=w.speedLoadKg??'';$('speedBandLevel').value=w.speedBandLevel||'medium';window.deltaSyncSpeedMode?.();}
function refreshThreeChoices(){document.querySelectorAll('select').forEach(s=>s.deltaChoicePaint?.());}
document.addEventListener('DOMContentLoaded',()=>{new MutationObserver(refreshThreeChoices).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});});
// HTML 출력용 문자 이스케이프
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));
// 날짜 및 저장 데이터 읽기
const dateString = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, today = () => dateString(new Date());
const load = (k, f) => {
    try {
        return JSON.parse(accountStore.getItem(k)) ?? f;
    }
    catch {
        return f;
    }
};
// 숫자 표시 및 입력값 변환
const fmt = (v, d = 3) => Number.isFinite(v) ? v.toFixed(d) : '--', avg = a => a.length ? a.reduce((s, v) => s + v, 0) / a.length : null;
const num = id => $(id).value.trim() === '' ? null : Number($(id).value);
