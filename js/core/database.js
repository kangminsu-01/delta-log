// Supabase 연결 설정: 인증 및 클라우드 데이터 연결
// 로그인 유지 설정: 켜면 로컬 저장소, 끄면 현재 브라우저 세션에만 인증 저장
const staySwitch=document.getElementById('staySignedIn');
staySwitch.checked=deltaProdLocal.getItem('deltaStaySignedIn')!=='0';
let staySignedIn=staySwitch.checked;
// SDK의 저장소 어댑터가 실제로 사용한 인증 키만 기록한다.
const authStorageKeys=new Set();
// 기존 프로젝트의 저장 키도 포함해 오프라인 시작 직후의 토큰을 안전하게 이동한다.
const authStoragePrefix='sb-gvdtazabgrrefbzsrmfh-auth-token';
function setStaySignedIn(next){
 next=!!next;if(next===staySignedIn){staySwitch.checked=next;return true;}
 const source=staySignedIn?deltaProdLocal:deltaProdSession,target=next?deltaProdLocal:deltaProdSession;
 const keys=new Set([...authStorageKeys,'deltaOfflineUser']);
 let before=[],preference=null;
 try{
  for(const store of [source,target])for(let i=0;i<store.length;i++){
   const key=store.key(i);if(key&&(key===authStoragePrefix||key.startsWith(authStoragePrefix+'-')))keys.add(key);
  }
  before=[...keys].map(key=>({key,sourceValue:source.getItem(key),targetValue:target.getItem(key)}));
  preference=deltaProdLocal.getItem('deltaStaySignedIn');
  // 저장 대상에 현재 인증 세션 및 오프라인 승인 표식을 먼저 복사하고 확인한다.
  for(const row of before){
   if(row.sourceValue===null)target.removeItem(row.key);else target.setItem(row.key,row.sourceValue);
   if(target.getItem(row.key)!==row.sourceValue)throw Error('Session storage verification failed');
  }
  deltaProdLocal.setItem('deltaStaySignedIn',next?'1':'0');
  for(const row of before)source.removeItem(row.key);
  staySignedIn=next;staySwitch.checked=next;return true;
 }catch(error){
  // 저장 실패 시 기존 정책과 기존 세션을 최대한 복구한다. 운동 데이터는 이동하지 않는다.
  for(const row of before){
   try{if(row.sourceValue===null)source.removeItem(row.key);else source.setItem(row.key,row.sourceValue);}catch{}
   try{if(row.targetValue===null)target.removeItem(row.key);else target.setItem(row.key,row.targetValue);}catch{}
  }
  if(before.length)try{if(preference===null)deltaProdLocal.removeItem('deltaStaySignedIn');else deltaProdLocal.setItem('deltaStaySignedIn',preference);}catch{}
  staySwitch.checked=staySignedIn;return false;
 }
}
window.deltaSetStaySignedIn=setStaySignedIn;
staySwitch.addEventListener('change',()=>{if(!setStaySignedIn(staySwitch.checked))staySwitch.checked=staySignedIn;});
// 다른 탭이 정책을 바꾸면 이후 SDK 저장도 새 정책을 따르도록 한다.
window.addEventListener('storage',e=>{if(e.key==='deltaStaySignedIn'&&e.storageArea===deltaProdLocal){staySignedIn=e.newValue!=='0';staySwitch.checked=staySignedIn;}});
const authStorage={getItem(key){authStorageKeys.add(key);return (staySignedIn?deltaProdLocal:deltaProdSession).getItem(key);},setItem(key,value){authStorageKeys.add(key);const target=staySignedIn?deltaProdLocal:deltaProdSession;const other=staySignedIn?deltaProdSession:deltaProdLocal;target.setItem(key,value);other.removeItem(key);},removeItem(key){authStorageKeys.add(key);deltaProdLocal.removeItem(key);deltaProdSession.removeItem(key);}};
const client=deltaPreview?null:window.supabase?.createClient(window.deltaSupabaseConfig.url,window.deltaSupabaseConfig.publishableKey,{auth:{storage:authStorage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
let signup=false, timer, channel, epoch=0, recovery=false;
const message=t=>$('authMessage').textContent=t, status=t=>{
 const el=$('cloudStatus');
 el.dataset.sync=t.startsWith('Sync failed')?'failed':t==='Synced'?'ok':t==='Syncing'?'busy':'waiting';
 el.textContent=dlText('동기화 상태 확인 중','Checking sync status');
 $('resolveConflict').hidden=!conflict;
 window.deltaPaintSync?.();
};
function syncReason43(err){
 const m=String(err?.message||'');
 if(/fetch|network|timeout|offline/i.test(m))return 'network';
 if(/jwt|expired|auth|permission|access denied/i.test(m)||err?.code==='42501')return 'auth';
 if(/quota|storage.*full/i.test(m))return 'storage';
 return 'unknown';
}
// 동기화용 데이터 스냅샷
function snapshot(){return {workouts:load('trainingWorkouts',[]),profile:load('trainingProfile',{}),sleepRecords:load('athlogSleep',{})};}
function refreshData(){workouts=load('trainingWorkouts',[]).map(normalizeCategory).map(cleanAggregateRpe);profile=load('trainingProfile',{});sleepRecords=load('athlogSleep',{});if(deltaPreview)runExerciseMemoCleanup330();// 동기화가 작성 중인 입력 폼을 초기화하지 않도록 보호한다.
if(!$('entryPage').classList.contains('active'))resetForm();loadProfile();renderAll();refreshRename();window.deltaIdentity?.refresh();}
// 서버 데이터 로컬 적용
function applyRemote(row){applying=true;try{const d=row?.data||{};for(const [k,v] of Object.entries({trainingWorkouts:d.workouts||[],trainingProfile:d.profile||{},athlogSleep:d.sleepRecords||{}}))accountStore.setItem(k,JSON.stringify(v));stamp=row?.updated_at||null;deltaProdLocal.setItem(scoped('stamp'),JSON.stringify(stamp));dirty=false;deltaProdLocal.removeItem(scoped('dirty'));refreshData();}finally{applying=false;}}
// 동기화 예약 및 실행
function scheduleSync(){if(deltaPreview)return;clearTimeout(timer);timer=setTimeout(sync,700);}
async function sync(){if(deltaPreview)return;if(!approved||!activeUser||syncBusy||conflict)return;if(!navigator.onLine){status('Offline · saved on this device');return;}const e=epoch;syncBusy=true;status('Syncing');try{const {data:ok,error:ae}=await client.rpc('is_approved');if(e!==epoch)return;if(ae)throw ae;if(!ok){deltaProdLocal.removeItem('deltaOfflineUser');deltaProdSession.removeItem('deltaOfflineUser');lock();message('Approval required.');return;}if(dirty){const g=generation;const {data,error}=await client.rpc('save_training_snapshot',{payload:snapshot(),expected:stamp});if(e!==epoch)return;if(error){if(String(error.message).includes('SYNC_CONFLICT')){conflict=true;status('Conflict · local changes preserved. Export a backup before resolving.');return;}throw error;}stamp=data;deltaProdLocal.setItem(scoped('stamp'),JSON.stringify(stamp));if(g===generation){dirty=false;deltaProdLocal.removeItem(scoped('dirty'));}else scheduleSync();}else{const {data,error}=await client.from('training_data').select('data,updated_at').eq('user_id',activeUser.id).maybeSingle();if(e!==epoch)return;if(error)throw error;if(!dirty&&data?.updated_at!==stamp&&data)applyRemote(data);}// 최초 정상 동기화 이후의 최신 저장 데이터만 이전한다. 편집 중에는 건드리지 않는다.
if(!dirty&&!conflict&&!$('entryPage')?.classList.contains('active')&&!document.querySelector('dialog[open]')&&runExerciseMemoCleanup330()){loadProfile();renderAll();}
if(e!==epoch)return;if(!dirty)deltaProdLocal.setItem(scoped('lastSync'),new Date().toISOString());status(dirty?'Pending sync':'Synced');}catch(err){if(e===epoch){$('cloudStatus').dataset.reason=syncReason43(err);status('Sync failed');}}finally{if(e===epoch){syncBusy=false;window.deltaPaintSync?.();}}}
