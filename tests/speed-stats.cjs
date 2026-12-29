// Run with node tests/speed-stats.cjs. Production functions with isolated inputs.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=f=>fs.readFileSync(path.join(__dirname,'..','js',f+'.js'),'utf8');
function slice(file,from,to){
 const s=read(file),i=s.indexOf(from),j=s.indexOf(to,i+1);
 assert(i>=0&&j>i,file+' '+from);
 return s.slice(i,j);
}

const api=new Function('window','profile','workouts','customRange','document','$','Option','openPage','selectDate','requestAnimationFrame',
 "const today=()=> '2026-12-29',period=0,t=x=>x;"+
 slice('training/exercise-tools','const typeOf','const defaultPartSegments')+
 slice('training/workout-form','function baseSpeedTimeLimit','function speedAttemptPlaceholder')+
 slice('calendar/calendar','function meetDays315','function competitionCalendarResult')+
 slice('statistics/statistics','function withinStatsPeriod','function group(')+
 slice('23','const meets=','const chooser=')+
 slice('23','const seconds=','function saveProfileFields')+
 slice('23','function measured','function rebuild')+
 slice('23','let statisticsSeason331','function stats()')+
 'function isFull(w){return w.category==="Speed"&&typeOf(w)==="full"};return {statsEntries331,bestEntries331,renderPBStats331}');
const node=()=>({children:[],dataset:{},classList:{add(){}},setAttribute(){},append(...args){this.children.push(...args)},replaceChildren(...args){this.children=args}});
const $els={pbStats:node(),speedFilter:{value:'full'},summarySport:{value:'Speed'}},doc={createElement:node,documentElement:{lang:'ko'}};
const meet={id:'M',start:'2024-05-18',end:'2024-05-19',qualificationDate:'2024-05-18',finalsDate:'2024-05-19',hubAthleteId:'A',hubEventId:'E',
 hubResult:{readings:{p1:3,q1:6.02,q2:'FS',qf:5.72,final:5.38},qualificationBest:6.02,best:5.38}};
function test(meets,rows=[],range=null,marks=[]){
 const w={},profile={speedMeets:meets,speedMarks:marks};
 new Function('window','profile','workouts',read('profile/hub-link/import'))(w,profile,rows);
 const nav=[];
 const f=api(w,profile,rows,range,doc,k=>$els[k],function(){},p=>nav.push(p),d=>nav.push(d),fn=>fn());
 f.renderPBStats331();
 const items=f.statsEntries331();
 const best=f.bestEntries331(items,'2024');
 assert.equal(w.deltaPerformanceRecords331(items,'2024').officialPB,best.officialPB?.value??null);
 return {best,nav,grid:$els.pbStats.children[1]};
}
const x=test([meet]);
assert.equal(x.best.officialPB.value,5.38);
assert.equal(x.best.officialSB.date,meet.end);
x.grid.children[2].children[1].onclick();assert.deepEqual(x.nav,['home',meet.end]);
const range=d=>[d,d];
assert.equal(test([meet],[],range(meet.start)).best.officialPB.value,6.02);
assert.equal(test([{...meet,participated:false}]).best.officialPB,null);
const unknown={...meet,qualificationDate:null,finalsDate:null};
assert.equal(test([unknown]).best.officialPB.until,meet.end);
assert.equal(test([unknown],[],range(meet.start)).best.officialPB,null);
const base={date:meet.start,category:'Speed',speedType:'full',time:5.11,round:'q1',meetId:'M'};
const rows=[base,{...base,time:4.5,round:'p1'},{...base,time:2,failed:true},{...base,time:1,attemptCode:'FS'},{...base,time:3,speedLoadMode:'weighted'},{...base,time:1,speedType:'tempo'}];
const manual=test([],rows);
assert.equal(manual.best.officialPB.value,5.11);assert.equal(manual.best.trainingPB.value,4.5);
const edited=test([{...meet,hubLocallyEdited:true}],[{...base,round:'final',time:5.6,date:meet.end}]);
assert.equal(edited.best.officialPB.value,5.6);
const tie=test([],[],null,['2026-01-01','2024-01-01'].map(date=>({date,metric:'time',kind:'official',value:5.3})));
assert.equal(tie.best.officialPB.date,'2024-01-01');
console.log('PASS official results, date navigation, season, range, local corrections and exclusions');

// Exercise the capture/bubble handlers across a simulated DOM mutation.
{
 const clicks=[],document={addEventListener(k,fn){if(k==='click')clicks.push(fn)}};
 const ids={},instant=fn=>fn();
 new Function('document','$','requestAnimationFrame','cancelAnimationFrame','matchMedia',read('training/scroll-stability'))(
   document,id=>ids[id],instant,()=>{},()=>({matches:true}));
 for(const selector of ['#addSpeedAttempt','#addPart','#partFields [data-add]','#speedExtraExercises .rep-add','#speedSupersetPanel .rep-add','.speed-add-set','#speedSupersetPanel .speed-add-set','#compIndependentForm [data-add]']){
   const list=[{},{}],panel=selector.startsWith('#speedSupersetPanel .speed-add-set');
   const scope={querySelectorAll:()=>list,querySelector:()=>scope};
   Object.assign(ids,{partRows:scope,queuedSpeed:scope,speedSupersetPanel:scope});
   const target={id:selector.slice(1),parentElement:scope,closest:s=>s.includes('#addSpeedAttempt')?target:scope,
     matches:s=>s.split(',').some(x=>x===selector||panel&&x==='.speed-add-set')};
   const input={getClientRects:()=>[{}],focus(){document.activeElement=this},scrollIntoView(){this.visible=true}};
   const event={target,isTrusted:true};
   clicks[0](event);list.push(panel?{querySelector:()=>input}:input,{});clicks[1](event);
   assert.equal(document.activeElement,input,selector);assert(input.visible);
   document.activeElement=null;const draft={target,isTrusted:false};
   clicks[0](draft);list.push(input);clicks[1](draft);assert.equal(document.activeElement,null);
 }
}
{
 const queue={children:[],get childElementCount(){return this.children.length}};
 const count={length:0,add(){this.length++}},row={firstElementChild:{}},form={classList:{contains:()=>false},addEventListener(){}};
 const fields={category:{value:'Speed'},speedType:{},meetChoice:{},timeFields:{},speedBatch:{},workoutForm:form,
    fullCount:count,fullCountRow:row,queuedSpeed:queue,addSpeedAttempt:{onclick:()=>queue.children.push({})}};
 for(const type of ['full','tempo','partial'])for(const mode of ['','accelerate','weighted','band']){
   fields.speedType.value=type;fields.speedLoadMode={value:mode};queue.children=[];
   new Function('$','window','document','MutationObserver','Option','noteT',read('training/full-count'))(
     id=>fields[id],{deltaRefreshFullLabels(){}},{documentElement:{}},class{observe(){}},function(){},k=>k);
   assert.equal(row.hidden,type==='partial');
   count.value='4';count.onchange();assert.equal(queue.children.length,type==='partial'?0:3);
 }
}
console.log('PASS attempt count controls, new time focus, first REP and draft safeguards');
