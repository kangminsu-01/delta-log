// v3.13.10 일회성 데이터 이전. 기존 부분훈련 기록 메모를 세션 훈련 메모로 모은다.
// 계정 프로필의 마커는 서버와 함께 동기화되며, 이후 입력한 부분훈련 메모는 건드리지 않는다.
const partialMemoMigrationKey31310='partialMemoToTrainingNote31310';
function partialMemoMigrationText(value){return typeof value==='string'?value.replace(/\r\n?/g,'\n').trim():'';}
function partialMemoMigrationRecord(w){return !!w&&w.category==='Speed'&&w.speedType==='partial'&&!w.meetId&&w.id!=null&&/^\d{4}-\d{2}-\d{2}$/.test(w.date||'')&&!!partialMemoMigrationText(w.memo);}
function partialMemoProfileMarker(p,marker){return {...p,migrations:{...(p.migrations||{}),[partialMemoMigrationKey31310]:marker}};}
function planPartialMemoMigration31310(rows,p){
 const state=p.migrations?.[partialMemoMigrationKey31310];
 if(state?.state==='done')return null;
 if(state?.state==='pending'&&Array.isArray(state.items))return {profile:p,items:state.items,resumed:true};
 const notes=noteMap(p),items=[],sessions=new Map(),idCounts=new Map();
 for(const w of rows){if(w?.id!=null){const id=String(w.id);idCounts.set(id,(idCounts.get(id)||0)+1);}}
 // 저장 순서를 기준으로 읽고, 해당 날짜의 같은 번호 세션 안에서만 중복 제거.
 for(const w of [...rows].reverse()){
  if(!partialMemoMigrationRecord(w)||idCounts.get(String(w.id))!==1)continue;
  const session=String(w.sessionNumber||'unassigned'),key=sessionNoteKey(w.date,session),memo=partialMemoMigrationText(w.memo);
  if(!sessions.has(key))sessions.set(key,{date:w.date,session,blocks:[]});
  const s=sessions.get(key);if(!s.blocks.includes(memo))s.blocks.push(memo);
  items.push({id:String(w.id),date:w.date,session,memo:w.memo});
 }
 for(const [key,s] of sessions){
  let merged=partialMemoMigrationText(notes.sessions[key]);
  for(const b of s.blocks){
   // 이미 포함된 전체 블록은 다시 추가하지 않는다. 일일 메모의 존재 여부와 관계없이 세션에 보관한다.
   if(('\n'+merged+'\n').includes('\n'+b+'\n'))continue;
   merged=[merged,b].filter(Boolean).join('\n\n');
  }
  if(merged)notes.sessions[key]=merged;
 }
 return {profile:partialMemoProfileMarker({...p,trainingNotes:notes},{state:'pending',items}),items,resumed:false};
}
function clearMigratedPartialMemos31310(rows,items){
 const byId=new Map(items.map(x=>[x.id,x]));let count=0;
 const next=rows.map(w=>{
  const item=byId.get(String(w.id));
  if(!item||!partialMemoMigrationRecord(w)||w.date!==item.date||String(w.sessionNumber||'unassigned')!==item.session||w.memo!==item.memo)return w;
  count++;return {...w,memo:''};
 });
 return {rows:next,count};
}
// 프로필을 먼저 내구성 있게 기록해 원본 메모가 이동되기 전 삭제되는 일이 없도록 한다.
// 원본 메모 및 기존 훈련 메모의 로컬 복구 사본은 유지한다. 진행 중 중단돼도 같은 ID의 기존 메모만 재개한다.
function runPartialMemoMigration31310(){
 if(!approved||!activeUser)return false;
 // JSON 읽기 오류를 빈 데이터로 간주해 영구 완료 처리하지 않는다.
 let sourceRows,sourceProfile;try{
  const rawRows=accountStore.getItem('trainingWorkouts'),rawProfile=accountStore.getItem('trainingProfile');
  sourceRows=rawRows===null?[]:JSON.parse(rawRows);sourceProfile=rawProfile===null?{}:JSON.parse(rawProfile);
  if(!Array.isArray(sourceRows)||!sourceProfile||typeof sourceProfile!=='object'||Array.isArray(sourceProfile))return false;
 }catch(err){console.error('Partial memo migration: invalid stored data',err);return false;}
 // 미분류·기타 운동은 그대로 보존하며, 이전 함수가 진행 여부를 결정한다.
 const plan=planPartialMemoMigration31310(sourceRows,sourceProfile);
 if(!plan)return false;
 try{
  if(!plan.resumed&&plan.items.length){
   const backupKey=scoped('partialMemoMigrationBackup31310');
   // 기존 로컬 복구 사본은 덮어쓰지 않는다.
   if(deltaProdLocal.getItem(backupKey)===null){
    const backup=JSON.stringify({items:plan.items,trainingNotes:sourceProfile.trainingNotes||{},createdAt:new Date().toISOString()});
    deltaProdLocal.setItem(backupKey,backup);
    if(deltaProdLocal.getItem(backupKey)!==backup)throw Error('Migration backup verification failed');
   }
   accountStore.setItem('trainingProfile',JSON.stringify(plan.profile));profile=plan.profile;
  }
  const cleared=clearMigratedPartialMemos31310(sourceRows,plan.items);
  if(cleared.count){accountStore.setItem('trainingWorkouts',JSON.stringify(cleared.rows));workouts=cleared.rows.map(normalizeCategory).map(cleanAggregateRpe);}
  const completed=partialMemoProfileMarker(plan.profile,{state:'done',movedRecords:plan.items.length});
  accountStore.setItem('trainingProfile',JSON.stringify(completed));profile=completed;
  return true;
 }catch(err){console.error('Partial memo migration: old notes kept or resumable',err);return false;}
}

// v3.13.30: remove the old exercise memo field while preserving per-attempt and session notes.
function planExerciseMemoCleanup330(rows) {
 const partialCounts=new Map(),key=w=>JSON.stringify([w.date,String(w.sessionNumber||'unassigned'),w.partGroup||w.speedSub||w.exercise||'',String(w.memo||'').trim()]);
 for(const w of rows)if(w.category==='Speed'&&w.speedType==='partial'&&!w.meetId&&w.memoKind!=='attempt'&&String(w.memo||'').trim())partialCounts.set(key(w),(partialCounts.get(key(w))||0)+1);
 const removed=[];
 const next=rows.map(w=>{
  if(w.meetId||w.memoKind==='attempt'||!String(w.memo||'').trim())return w;
  const generic=w.category!=='Speed'||(w.speedType==='partial'&&partialCounts.get(key(w))>1);
  if(!generic)return w;
  removed.push({id:w.id,memo:w.memo});return {...w,memo:''};
 });return {next,removed};
}
function runExerciseMemoCleanup330(){
 if(!approved||!activeUser)return false;
 try {
  const raw=accountStore.getItem('trainingWorkouts'),rows=raw==null?[]:JSON.parse(raw);
  if(!Array.isArray(rows))return false;
  const plan=planExerciseMemoCleanup330(rows);if(!plan.removed.length)return false;
  const backupKey=scoped('exerciseMemoCleanupBackup330'),old=JSON.parse(deltaProdLocal.getItem(backupKey)||'[]');
  const merged=[...old,...plan.removed.filter(x=>!old.some(y=>String(y.id)===String(x.id)&&y.memo===x.memo))];
  const backup=JSON.stringify(merged);deltaProdLocal.setItem(backupKey,backup);if(deltaProdLocal.getItem(backupKey)!==backup)throw Error('Unable to preserve memo backup');
  accountStore.setItem('trainingWorkouts',JSON.stringify(plan.next));workouts=plan.next.map(normalizeCategory).map(cleanAggregateRpe);return true;
 }catch(error){console.error('Exercise memo cleanup skipped',error);return false;}
}
