// Supabase 연결 설정: 인증 및 클라우드 데이터 연결
// 로그인 유지 설정: 켜면 로컬 저장소, 끄면 현재 브라우저 세션에만 인증 저장
const staySwitch=document.getElementById('staySignedIn');
staySwitch.checked=deltaProdLocal.getItem('deltaStaySignedIn')!=='0';
let staySignedIn=staySwitch.checked;
staySwitch.addEventListener('change',()=>{staySignedIn=staySwitch.checked;deltaProdLocal.setItem('deltaStaySignedIn',staySignedIn?'1':'0');if(!staySignedIn)deltaProdLocal.removeItem('deltaOfflineUser');deltaProdSession.removeItem('deltaOfflineUser');});
const authStorage={getItem(key){return (staySignedIn?deltaProdLocal:deltaProdSession).getItem(key);},setItem(key,value){const target=staySignedIn?deltaProdLocal:deltaProdSession;const other=staySignedIn?deltaProdSession:deltaProdLocal;target.setItem(key,value);other.removeItem(key);},removeItem(key){deltaProdLocal.removeItem(key);deltaProdSession.removeItem(key);}};
const client=deltaPreview?null:window.supabase?.createClient('https://gvdtazabgrrefbzsrmfh.supabase.co','sb_publishable_dHIELpmMTPAFPGbMqA1E3w_-M5VAltz',{auth:{storage:authStorage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
let signup=false, timer, channel, epoch=0, recovery=false;
const message=t=>$('authMessage').textContent=t, status=t=>{$('cloudStatus').textContent=t;$('resolveConflict').hidden=!conflict;$('cloudStatus').style.color=t==='Synced'?'#9ee4bd':'#e9c68a';};
// 동기화용 데이터 스냅샷
function snapshot(){return {workouts:load('trainingWorkouts',[]),profile:load('trainingProfile',{}),sleepRecords:load('athlogSleep',{})};}
function refreshData(){workouts=load('trainingWorkouts',[]).map(normalizeCategory).map(cleanAggregateRpe);profile=load('trainingProfile',{});sleepRecords=load('athlogSleep',{});// 동기화가 작성 중인 입력 폼을 초기화하지 않도록 보호한다.
if(!$('entryPage').classList.contains('active'))resetForm();loadProfile();renderAll();refreshRename();}
// 서버 데이터 로컬 적용
function applyRemote(row){applying=true;try{const d=row?.data||{};for(const [k,v] of Object.entries({trainingWorkouts:d.workouts||[],trainingProfile:d.profile||{},athlogSleep:d.sleepRecords||{}}))accountStore.setItem(k,JSON.stringify(v));stamp=row?.updated_at||null;deltaProdLocal.setItem(scoped('stamp'),JSON.stringify(stamp));dirty=false;deltaProdLocal.removeItem(scoped('dirty'));refreshData();}finally{applying=false;}}
// 동기화 예약 및 실행
function scheduleSync(){if(deltaPreview)return;clearTimeout(timer);timer=setTimeout(sync,700);}
async function sync(){if(deltaPreview)return;if(!approved||!activeUser||syncBusy||conflict)return;if(!navigator.onLine){status('Offline · saved on this device');return;}const e=epoch;syncBusy=true;status('Syncing');try{const {data:ok,error:ae}=await client.rpc('is_approved');if(e!==epoch)return;if(ae)throw ae;if(!ok){deltaProdLocal.removeItem('deltaOfflineUser');deltaProdSession.removeItem('deltaOfflineUser');lock();message('Approval required.');return;}if(dirty){const g=generation;const {data,error}=await client.rpc('save_training_snapshot',{payload:snapshot(),expected:stamp});if(e!==epoch)return;if(error){if(error.message.includes('SYNC_CONFLICT')){conflict=true;status('Conflict · local changes preserved. Export a backup before resolving.');return;}throw error;}stamp=data;deltaProdLocal.setItem(scoped('stamp'),JSON.stringify(stamp));if(g===generation){dirty=false;deltaProdLocal.removeItem(scoped('dirty'));}else scheduleSync();}else{const {data,error}=await client.from('training_data').select('data,updated_at').eq('user_id',activeUser.id).maybeSingle();if(e!==epoch)return;if(error)throw error;if(!dirty&&data?.updated_at!==stamp&&data)applyRemote(data);}if(!dirty)deltaProdLocal.setItem(scoped('lastSync'),new Date().toISOString());status(dirty?'Pending sync':'Synced');}catch(err){status('Sync failed · '+err.message);}finally{syncBusy=false;}}
