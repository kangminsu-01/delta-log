/* Run with node tests/delta-sync-merge.cjs. No network or real account. */
const vm=require('node:vm'),fs=require('node:fs'),assert=require('node:assert/strict');
const code=fs.readFileSync(__dirname+'/../js/core/database.js','utf8');
const source=code.slice(code.indexOf('const deltaDeviceSync='));
const snap=(...ids)=>({workouts:ids.map(id=>({id,date:'2026-07-01'})),profile:{},sleepRecords:{}});
const store=new Map(),bases=new Map();
const local={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k)};
const ctx={console,approved:true,activeUser:{id:'a'},epoch:1,stamp:'t1',generation:0,dirty:false,syncBusy:false,conflict:false,deltaPreview:false,navigator:{onLine:true},window:{},document:{querySelector(){}},$:()=>({classList:{contains:()=>false},dataset:{}}),deltaProdLocal:local,accountStore:local,scoped:x=>x,runExerciseMemoCleanup330:()=>false,status(){},alert(){},dlText:x=>x,refreshData(){},scheduleSync(){}};
vm.runInNewContext(source+`
syncBases.read=async id=>bases.get(id);
syncBases.save=async(id,stamp,data)=>bases.set(id,{stamp,data});
`,Object.assign(ctx,{bases}));
const plan=ctx.planTrainingMerge;
const ids=x=>Array.from(x.workouts,w=>w.id).sort();
let a=snap('a','b'),b=snap('a','c'),common=snap('a');
a.sleepRecords['2026-07-01']={weight:70};
b.sleepRecords['2026-07-02']={weight:72};
a.profile.trainingNotes={sessions:{one:'A'}};b.profile.trainingNotes={sessions:{two:'B'}};
let p=plan(common,a,b);
assert.equal(p.review,false);assert.deepEqual(ids(p.build()),['a','b','c']);
assert.equal(Object.keys(p.build().sleepRecords).length,2);
assert.deepEqual(Object.keys(p.build().profile.trainingNotes.sessions).sort(),['one','two']);
assert.equal(plan(common,snap('a','b'),snap('a','b')).build().workouts.length,2);
assert.throws(()=>plan(common,snap('a','a'),b));
assert.throws(()=>plan(common,snap(''),b));
assert.throws(()=>plan(common,{workouts:[]},b));
let edit=snap('a');edit.workouts[0].time=5;
let other=snap('a');other.workouts[0].time=6;
assert.equal(plan(common,edit,common).build().workouts[0].time,5);
for(const [x,y] of [[edit,other],[edit,snap()],[common,snap()],[snap(),common]]){
 const m=plan(common,x,y);assert(m.review);assert.throws(()=>m.build());
 m.decisions[0].choice='left';assert.equal(JSON.stringify(m.build()),JSON.stringify(x));
}
assert(plan(null,snap('a','b'),snap('a','c')).review);
let server,writes,inject,accept;
ctx.client={from:()=>({select(){return this},eq(){return this},async maybeSingle(){return {data:server}}}),
 async rpc(name,args){
  if(name==='is_approved')return {data:true};
  assert.equal(name,'save_training_snapshot');
  if(args.expected!==server.updated_at)return {error:{message:'SYNC_CONFLICT'}};
  if(inject==='race')return {error:{message:'SYNC_CONFLICT'}};
  if(inject==='edit'){ctx.generation++;local.setItem('trainingWorkouts',JSON.stringify(snap('a','b','z').workouts));}
  writes++;server={updated_at:'t3',data:args.payload};return {data:'t3'};
 }};
ctx.refreshData=()=>{};
ctx.reviewTrainingMerge=async()=>accept;
function init(){
 ctx.applyRemote({data:snap('a','b'),updated_at:'t1'});ctx.dirty=true;ctx.conflict=false;
 local.setItem('dirty','1');server={data:snap('a','c'),updated_at:'t2'};writes=0;accept=false;inject=null;
 bases.set('a',{stamp:'t1',data:common});
}
(async()=>{
 init();await ctx.sync();assert.equal(writes,1);assert.deepEqual(ids(ctx.snapshot()),['a','b','c']);assert(!ctx.dirty&&!ctx.conflict);
 assert.equal(bases.get('a').stamp,'t3');
 init();bases.clear();await ctx.sync();assert(ctx.conflict&&ctx.dirty);assert.equal(writes,0);
 await ctx.sync(true);assert.equal(writes,0);accept=true;await ctx.sync(true);assert.equal(writes,1);assert.deepEqual(ids(server.data),['a','b','c']);
 init();bases.get('a').stamp='wrong';await ctx.sync();assert(ctx.conflict);assert.equal(writes,0);
 init();inject='race';await ctx.sync();assert(ctx.conflict&&ctx.dirty);assert.equal(writes,0);
 init();inject='edit';await ctx.sync();assert(ctx.dirty);assert.deepEqual(ids(ctx.snapshot()),['a','b','z']);
 init();local.setItem('trainingWorkouts','{');await ctx.sync();assert.equal(writes,0);assert(ctx.dirty);
 init();const orig=local.setItem;local.setItem=(k,v)=>{if(k==='trainingProfile')throw Error('quota');orig(k,v)};
 await ctx.sync();assert.deepEqual(ids(ctx.snapshot()),['a','b']);assert(ctx.dirty);local.setItem=orig;
 init();ctx.dirty=false;local.removeItem('dirty');await ctx.sync();assert.deepEqual(ids(ctx.snapshot()),['a','c']);assert.equal(ctx.stamp,'t2');
 init();server.updated_at='t1';inject='edit';await ctx.sync();
 assert(ctx.dirty);assert.equal(ctx.stamp,'t3');assert.deepEqual(ids(ctx.snapshot()),['a','b','z']);
 init();ctx.navigator.onLine=false;await ctx.sync();assert.equal(writes,0);assert(ctx.dirty);ctx.navigator.onLine=true;
 init();bases.clear();await ctx.sync();ctx.reviewTrainingMerge=async()=>{ctx.epoch++;ctx.activeUser={id:'different'};return true;};
 await ctx.sync(true);assert.equal(writes,0);assert.deepEqual(ids(ctx.snapshot()),['a','b']);
 console.log('PASS: disjoint, dedup, notes, sleep, edits, deletion, legacy review, revision race, pending edit, malformed data, storage rollback, pull');
})().catch(e=>{console.error(e);process.exitCode=1});

async function deviceTest(){
 const meta={nickname:'test'},owner={id:'test',user_metadata:meta};
 let writes=0;
 function phone(tag,userAgent){
  const values=new Map([['deviceTag',tag]]);
  const scope={approved:true,activeUser:owner,epoch:2,recovery:false,deltaPreview:false,
   navigator:{onLine:true,userAgent},document:{documentElement:{lang:'ko'}},window:{},scoped:k=>k,
   deltaProdLocal:{setItem:(k,v)=>values.set(k,v),getItem:k=>values.get(k),removeItem:k=>values.delete(k)},
   client:{auth:{getUser:async()=>({data:{user:owner}}),updateUser:async({data})=>{
    writes++; Object.assign(meta,data);return {data:{user:owner}};
   }}}};
  return vm.runInNewContext(code.slice(code.indexOf('const deltaDeviceSync='),code.indexOf('function syncReason43('))+';deltaDeviceSync',scope);
 }
 const one=phone('1234abcd','iPhone'),two=phone('99990000','Android');
 const at='2026-07-01T01:01:01Z',later='2026-07-02T01:01:01Z';
 await one.update(at,true);await two.update(later,false);await one.update(later,false);await two.update();
 assert.equal(writes,3);assert.equal(meta.nickname,'test');
 assert.equal(meta.dl_sync_1234abcd[2],Date.parse(at));
 assert.equal(meta.dl_sync_1234abcd[1],Date.parse(later));
 assert.equal(meta.dl_sync_99990000[2],0);
 assert.match(two.describe(ko=>ko),/iPhone · ABCD/);
 assert.match(two.describe(ko=>ko),/Android · 0000 \(이 기기\)/);
 assert(!JSON.stringify(meta).includes('workouts'));
 console.log('PASS: device clocks, local device label, separate upload and sync, read-only refresh');
}
deviceTest().catch(e=>{console.error(e);process.exitCode=1});
