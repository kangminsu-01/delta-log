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
// Small account-scoped receipts. Updating a device clock must never write training_data.
const deltaDeviceSync=(()=>{
 const prefix='dl_sync_',labels=['iPhone','iPad','Android','Mac','Windows','PC'];
 function device(){
  const key=scoped('deviceTag');
  let tag=deltaProdLocal.getItem(key);
  if(!/^[a-f0-9]{8}$/.test(tag||'')){
   tag=crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8,'0');
   deltaProdLocal.setItem(key,tag);
  }
  const ua=navigator.userAgent||'';
  const kind=/iPhone|iPod/.test(ua)?0:/iPad/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)?1:/Android/.test(ua)?2:/Mac/.test(ua)?3:/Windows/.test(ua)?4:5;
  return {tag,kind};
 }
 function entries(meta){
  return Object.entries(meta||{}).filter(([key,v])=>/^dl_sync_[a-f0-9]{8}$/.test(key)&&Array.isArray(v)&&
   Number.isInteger(v[0])&&labels[v[0]]&&Number.isSafeInteger(v[1])&&v[1]>0&&v[1]<8640000000000000)
   .sort((a,b)=>b[1][1]-a[1][1]);
 }
 let queue=Promise.resolve();
 const cleanName=v=>typeof v==='string'?v.replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,24):'';
 const name=()=>cleanName(deltaProdLocal.getItem(scoped('deviceName')));
 function update(at=null,upload=false,rename=null){
  if(!activeUser||!approved||!client?.auth||deltaPreview)return;
  const owner=activeUser.id,e=epoch,valid=()=>approved&&activeUser?.id===owner&&epoch===e&&!recovery;
  if(at&&upload)try{deltaProdLocal.setItem(scoped('lastUpload'),at);}catch{}
  queue=queue.then(async()=>{
   if(!valid()||!navigator.onLine)return;
   const {tag,kind}=device(),key=prefix+tag;
   const {data,error}=await client.auth.getUser();
   if(!valid())return;
   if(error||data?.user?.id!==owner)throw Error('Device list unavailable');
   let meta=data.user.user_metadata||{};
   if(at||rename!==null){
    const syncTime=at?Date.parse(at):Date.parse(deltaProdLocal.getItem(scoped('lastSync'))||'')||0;
    const last=Date.parse(deltaProdLocal.getItem(scoped('lastUpload'))||'')||0;
    const change={[key]:[kind,syncTime,last,rename===null?name():cleanName(rename)]};
    // Bound the size of device metadata in the account.
    for(const [k] of entries(meta).filter(([k])=>k!==key).slice(7))change[k]=null;
    const result=await client.auth.updateUser({data:change});
    if(!valid()||result.data?.user?.id!==owner||result.error)throw Error('Receipt unavailable');
    meta=result.data.user.user_metadata||{};
    if(rename!==null)deltaProdLocal.setItem(scoped('deviceName'),cleanName(rename));
   }
   if(!valid())return;
   deltaProdLocal.setItem(scoped('otherDevices'),JSON.stringify(entries(meta).filter(([k])=>k!==key).slice(0,7)));
   deltaProdLocal.removeItem(scoped('deviceReadFailed'));
   window.deltaPaintSync?.();return true;
  }).catch(()=>{if(valid())try{deltaProdLocal.setItem(scoped('deviceReadFailed'),'1');}catch{}});
  return queue;
 }
 function describe(local){
  if(!activeUser||!approved||deltaPreview)return '';
  try{
   const {tag,kind}=device(),time=value=>value&&Number.isFinite(new Date(value).getTime())?new Date(value).toLocaleString(document.documentElement.lang==='ko'?'ko-KR':'en-US',{hour12:false}):'—';
   const row=(id,type,at,up,own,nickname)=>(cleanName(nickname)||labels[type])+' · '+id.slice(-4).toUpperCase()+(own?local(' (이 기기)',' (this device)'):'')+'\n'+local('마지막 동기화  ','Last sync  ')+time(at)+'\n'+local('마지막 업로드  ','Last upload  ')+time(up);
   const others=entries(Object.fromEntries(JSON.parse(deltaProdLocal.getItem(scoped('otherDevices'))||'[]')));
   return [row(tag,kind,deltaProdLocal.getItem(scoped('lastSync')),deltaProdLocal.getItem(scoped('lastUpload')),true,name()),
    ...others.map(([k,v])=>row(k,...v.slice(0,3),false,v[3])),
    deltaProdLocal.getItem(scoped('deviceReadFailed'))?local('다른 기기의 최신 시각을 확인하지 못했어.','Other device times may be outdated.'):''
   ].filter(Boolean).join('\n\n');
  }catch{return '';}
 }
 return {update,describe,name,rename:value=>update(null,false,value)};
})();

function syncReason43(err){
 const m=String(err?.message||'');
 if(/fetch|network|timeout|offline/i.test(m))return 'network';
 if(/jwt|expired|auth|permission|access denied/i.test(m)||err?.code==='42501')return 'auth';
 if(/quota|storage.*full/i.test(m))return 'storage';
 return 'unknown';
}
// 동기화용 데이터 스냅샷
function snapshot(){
 // A damaged value must stop sync instead of being sent as an empty log.
 const read=(key,fallback)=>JSON.parse(accountStore.getItem(key)??fallback);
 return {workouts:read('trainingWorkouts','[]'),profile:read('trainingProfile','{}'),sleepRecords:read('athlogSleep','{}')};
}
function refreshData(){workouts=load('trainingWorkouts',[]).map(normalizeCategory).map(cleanAggregateRpe);profile=load('trainingProfile',{});sleepRecords=load('athlogSleep',{});if(deltaPreview)runExerciseMemoCleanup330();// 동기화가 작성 중인 입력 폼을 초기화하지 않도록 보호한다.
if(!$('entryPage').classList.contains('active'))resetForm();loadProfile();renderAll();refreshRename();window.deltaIdentity?.refresh();}
// 서버 데이터 로컬 적용
function applyRemote(row){
 const data=row.data;
 if(!syncShape(data)||!row.updated_at)throw Error('Invalid server record');
 const updates=[['trainingWorkouts',data.workouts],['trainingProfile',data.profile],['athlogSleep',data.sleepRecords],['stamp',row.updated_at]];
 const undo=[];
 applying=true;
 try{
  for(const [field,value] of updates){
   const key=scoped(field),before=deltaProdLocal.getItem(key);
   deltaProdLocal.setItem(key,JSON.stringify(value));undo.push([key,before]);
  }
  deltaProdLocal.removeItem(scoped('dirty'));
  stamp=row.updated_at;dirty=false;
 }catch(error){
  for(const [key,value] of undo.reverse())value===null?deltaProdLocal.removeItem(key):deltaProdLocal.setItem(key,value);
  throw error;
 }finally{applying=false;}
 refreshData();
}
// 동기화 예약 및 실행
function scheduleSync(){if(deltaPreview)return;clearTimeout(timer);timer=setTimeout(sync,700);}
// One acknowledged snapshot per account. Never infer a baseline from unsynced data.
const syncBases=(()=>{
 let connection;
 function open(){
  if(!connection)connection=new Promise((resolve,reject)=>{
   const req=indexedDB.open('delta-log-sync-base',1);
   req.onupgradeneeded=()=>req.result.createObjectStore('accounts');
   req.onerror=req.onblocked=()=>reject(Error('Sync base unavailable'));
   req.onsuccess=()=>resolve(req.result);
  });
  return connection;
 }
 async function access(owner,action,value){
  try{
   const db=await open();
   return await new Promise((resolve,reject)=>{
    const tx=db.transaction('accounts',action==='get'?'readonly':'readwrite');
    const store=tx.objectStore('accounts');
    const q=action==='put'?store.put(value,owner):store[action](owner);
    tx.oncomplete=()=>resolve(action==='get'?q.result:true);
    tx.onerror=tx.onabort=()=>reject(tx.error);
   });
  }catch{return null;}
 }
 return {read:owner=>access(owner,'get'),save:(owner,stamp,data)=>access(owner,'put',{stamp,data}),remove:owner=>access(owner,'delete')};
})();

function syncEqual(a,b){
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&syncEqual(a[k],b[k]));
}
function syncShape(d){
 const obj=x=>x&&typeof x==='object'&&!Array.isArray(x);
 return obj(d)&&Array.isArray(d.workouts)&&obj(d.profile)&&obj(d.sleepRecords);
}
function planTrainingMerge(base,local,server){
 if(!syncShape(local)||!syncShape(server)||(base&&!syncShape(base)))throw Error('Invalid snapshot');
 const decisions=[],additions=[[],[]];
 function index(rows){
  const map=new Map();
  for(const w of rows){
   if(!w||!['string','number'].includes(typeof w.id)||!String(w.id).trim()||map.has(String(w.id)))throw Error('Ambiguous workout ID');
   map.set(String(w.id),w);
  }
  return map;
 }
 const b=index(base?.workouts||[]),l=index(local.workouts),s=index(server.workouts);
 const ids=[...new Set([...s.keys(),...l.keys()])];
 function choose(label,before,left,right,workout=false){
  if(syncEqual(left,right))return ()=>left;
  if(base){
   if(before===undefined&&left===undefined)return ()=>right;
   if(before===undefined&&right===undefined)return ()=>left;
   if(left!==undefined&&right!==undefined){
    if(syncEqual(before,left))return ()=>right;
    if(syncEqual(before,right))return ()=>left;
   }
  }else if(workout&&(left===undefined||right===undefined)){
   additions[left===undefined?1:0].push(left??right);
   return ()=>left??right;
  }
  const item={label,left,right,choice:null};decisions.push(item);
  return ()=>{
   if(!['left','right'].includes(item.choice))throw Error('Unresolved conflict');
   return item[item.choice];
  };
 }
 const rows=ids.map(id=>{
  const a=l.get(id),r=s.get(id),w=a||r;
  return choose([w.date,w.category,w.exercise,id].filter(Boolean).join(' · '),b.get(id),a,r,true);
 });
 function fields(label,old={},a={},r={}){
  const entries=[...new Set([...Object.keys(r),...Object.keys(a)])].map(k=>{
   const get=o=>Object.hasOwn(o,k)?o[k]:undefined;
   if(base&&['trainingNotes','days','sessions'].includes(k)&&
      [get(a),get(r)].every(x=>x&&typeof x==='object'&&!Array.isArray(x))&&
      (!get(old)||typeof get(old)==='object')){
    return [k,fields(label+' · '+k,get(old)||{},get(a),get(r))];
   }
   return [k,choose(label+' · '+k,get(old),get(a),get(r))];
  });
  return ()=>Object.fromEntries(entries.map(([k,get])=>[k,get()]).filter(([,v])=>v!==undefined));
 }
 const profile=fields('프로필 / Profile',base?.profile,local.profile,server.profile);
 const sleep=fields('컨디션 / Condition',base?.sleepRecords,local.sleepRecords,server.sleepRecords);
 return {decisions,additions,review:!!(decisions.length||additions.some(x=>x.length)),
  build:()=>({workouts:rows.map(get=>get()).filter(Boolean),profile:profile(),sleepRecords:sleep()})};
}

function reviewTrainingMerge(plan){
 return new Promise(resolve=>{
  const d=document.createElement('div'),t=dlText;
  d.id='deltaSyncReview';d.setAttribute('role','region');d.setAttribute('aria-labelledby','mergeHeading');
  const page=document.createElement('div');d.append(page);
  const add=(tag,text,parent=page)=>{const el=document.createElement(tag);el.textContent=text;parent.append(el);return el;};
  const cancel=add('button',t('‹  돌아가기','‹  Back'));
  add('h2',t('훈련 기록 합치기','Merge records')).id='mergeHeading';
  add('p',t('서로 다른 훈련은 함께 유지해. 같은 기록에 변경이 겹치면 남길 내용을 골라 줘. 저장 전에는 돌아가도 돼.','Separate workouts are kept. Choose which changes to keep for each conflict. You can go back before saving.'));
  const device=deltaDeviceSync.name()||t('이 기기','This device');
  if(plan.additions.some(a=>a.length)){
   add('p',t('이전 동기화 기준이 없어. 아래 한쪽에만 있는 훈련은 모두 유지해. 삭제했던 기록도 다시 나타날 수 있어.','No previous baseline. All one-sided workouts below will be kept, including possible previous deletions.'));
   plan.additions.forEach((rows,i)=>{
    if(!rows.length)return;
    const byDate=new Map();
    for(const w of rows)byDate.set(w.date,(byDate.get(w.date)||0)+1);
    add('h3',(i?t('서버에만 있음','Server only'):t('이 기기에만 있음','Device only'))+' · '+rows.length);
    for(const [date,n] of [...byDate].sort())add('div',date+' · '+n+t('건',' records'));
   });
  }
  const progress=add('h3','');
  const labels={date:'날짜',exercise:'운동',category:'종목',sets:'세트',weight:'중량',reps:'반복',memo:'메모',session:'세션',place:'장소',time:'시간',note:'메모',duration:'시간',rpe:'RPE'};
  function describe(v){
   if(v===undefined)return t('기록 삭제','Delete record');
   if(v===null||v==='')return '—';
   if(typeof v!=='object')return String(v);
   return Object.entries(v).map(([k,x])=>(Array.isArray(v)?Number(k)+1:t(labels[k]||k,k))+' · '+describe(x)).join('\n')||'—';
  }
  for(const item of plan.decisions){
   const group=add('div','');group.className='mergeItem';
   add('h3',item.label,group);
   const buttons=[];
   for(const side of ['left','right']){
    const v=item[side],other=item[side==='left'?'right':'left'];
    const b=add('button',side==='left'?device:t('서버','Server'),group);
    b.type='button';b.setAttribute('aria-pressed','false');buttons.push(b);
    let diff=v;
    if(v&&other&&typeof v==='object'&&typeof other==='object'&&!Array.isArray(v))
     diff=Object.fromEntries([...new Set([...Object.keys(v),...Object.keys(other)])].filter(k=>!syncEqual(v[k],other[k])).map(k=>[k,v[k]??'—']));
    add('span',describe(diff),b);
    b.onclick=()=>{item.choice=side;for(const x of buttons)x.setAttribute('aria-pressed',String(x===b));update();};
    if(v&&typeof v==='object'){
     const detail=add('details','',group);add('summary',t('전체 기록 보기','Full record'),detail);add('pre',describe(v),detail);
    }
   }
  }
  const backup=add('button',t('이 기기 백업 내보내기','Export device backup'));
  backup.onclick=()=>exportData();
  const save=add('button',t('합쳐서 이 기기와 서버에 저장','Merge and save to both'));save.className='primary';
  function update(){
   const n=plan.decisions.filter(x=>!x.choice).length;
   progress.textContent=n?t('선택할 기록 '+n+'건',n+' remaining'):t('저장 준비 완료','Ready to save');
   save.disabled=n>0;
  }
  const previous=document.activeElement,background=[...document.querySelectorAll('body>main,body>nav')].filter(x=>!x.inert);
  history.pushState({...history.state,deltaMerge:true},'','#sync-review');
  function finish(saveIt=false,back=true){
   if(!d.isConnected)return;
   window.removeEventListener('popstate',pop,true);window.removeEventListener('keydown',key,true);
   d.remove();for(const el of background)el.inert=false;
   if(back&&history.state?.deltaMerge)history.back();
   previous?.focus({preventScroll:true});resolve(saveIt);
  }
  function pop(){finish(false,false);}
  function key(e){if(e.key==='Escape'){e.stopImmediatePropagation();finish();}}
  window.addEventListener('popstate',pop,true);window.addEventListener('keydown',key,true);
  d.close=()=>finish();cancel.onclick=d.close;save.onclick=()=>finish(true);
  update();for(const el of background)el.inert=true;
  document.body.append(d);cancel.focus({preventScroll:true});
 });
}
// Include the local write generation and persisted stamp in every asynchronous check.
async function sync(review=false){
 if(deltaPreview||!approved||!activeUser||syncBusy||(conflict&&review!==true))return;
 if(!navigator.onLine){status('Offline');return;}
 const e=epoch,owner=activeUser.id;
 const current=()=>epoch===e&&approved&&activeUser?.id===owner;
 const read=()=>client.from('training_data').select('data,updated_at').eq('user_id',owner).maybeSingle();
 const save=(payload,expected)=>client.rpc('save_training_snapshot',{payload,expected});
 const collided=error=>String(error?.message).includes('SYNC_CONFLICT');
 function pause(){conflict=true;status('Conflict');}
 syncBusy=true;status('Syncing');
 try{
  const {data:ok,error:ae}=await client.rpc('is_approved');
  if(!current())return;
  if(ae)throw ae;
  if(!ok){deltaProdLocal.removeItem('deltaOfflineUser');deltaProdSession.removeItem('deltaOfflineUser');lock();message('Approval required.');return;}
  const g=generation,expected=stamp,local=snapshot(),uploading=dirty;
  const stable=()=>current()&&g===generation&&stamp===expected&&(dirty||deltaProdLocal.getItem(scoped('dirty'))!=='1')&&
   JSON.parse(deltaProdLocal.getItem(scoped('stamp'))||'null')===expected&&syncEqual(snapshot(),local);
  if(!syncShape(local)||!stable())throw Error('Local state changed');
  if(dirty){
   const result=conflict?null:await save(local,expected);
   if(!current())return;
   if(result?.error&&!collided(result.error))throw result.error;
   if(result&&!result.error){
    if(!result.data)throw Error('Missing revision');
    // A later local save still descends from the acknowledged payload.
    const newerEdit=g!==generation;
    if(newerEdit){
     if(stamp!==expected||JSON.parse(deltaProdLocal.getItem(scoped('stamp'))||'null')!==expected){pause();return;}
    }else if(!stable()){pause();return;}
    deltaProdLocal.setItem(scoped('stamp'),JSON.stringify(result.data));stamp=result.data;
    if(!newerEdit){dirty=false;conflict=false;deltaProdLocal.removeItem(scoped('dirty'));}
    await syncBases.save(owner,stamp,local);
   }else{
    const [{data:row,error},cached]=await Promise.all([read(),syncBases.read(owner)]);
    if(!current())return;
    if(error)throw error;
    if(!stable()||!row?.updated_at||!syncShape(row.data)){pause();return;}
    const base=expected&&cached?.stamp===expected?cached.data:null;
    let plan;
    try{plan=planTrainingMerge(base,local,row.data);}
    catch{pause();if(review===true)alert(dlText('기록 ID가 없거나 중복되어 병합을 중단했어. 양쪽 기록을 백업해 줘.','Missing or duplicate IDs. Back up both copies.'));return;}
    if(plan.review){
     pause();
     if(review!==true||!await reviewTrainingMerge(plan))return;
     if(!stable()){if(current())alert(dlText('기록이 변경됐어. 다시 확인해 줘.','Data changed. Review again.'));return;}
    }
    const merged=plan.build();
    // Even for a manual resolution, never write without checking the reviewed revision.
    const saved=await save(merged,row.updated_at);
    if(!current())return;
    if(saved.error){
     if(!collided(saved.error))throw saved.error;
     pause();if(review===true)alert(dlText('서버 기록이 바뀌어서 저장하지 않았어. 다시 확인해 줘.','Server changed. Review again.'));return;
    }
    if(!saved.data||!stable()){pause();return;}
    applyRemote({data:merged,updated_at:saved.data});
    conflict=false;
    await syncBases.save(owner,saved.data,merged);
   }
  }else{
   const {data:row,error}=await read();
   if(!current())return;
   if(error)throw error;
   if(!dirty&&!stable())throw Error('Local state changed');
   if(!dirty&&row){
    if(!syncShape(row.data)||!row.updated_at)throw Error('Invalid remote snapshot');
    if(row.updated_at!==stamp)applyRemote(row);
    if(!dirty&&syncEqual(snapshot(),row.data))await syncBases.save(owner,row.updated_at,row.data);
   }
  }
  if(!current())return;
  if(dirty&&!conflict&&g!==generation)scheduleSync();
  if(!dirty&&!conflict&&!$('entryPage')?.classList.contains('active')&&!document.querySelector('dialog[open]')&&runExerciseMemoCleanup330()){loadProfile();renderAll();}
  if(!dirty&&!conflict){
   const at=new Date().toISOString();
   deltaProdLocal.setItem(scoped('lastSync'),at);
   deltaDeviceSync.update(at,uploading);
  }
  status(dirty?'Pending sync':'Synced');
 }catch(err){
  if(current()){
   $('cloudStatus').dataset.reason=syncReason43(err);status('Sync failed');
   if(review===true)alert(dlText('병합을 완료하지 못했어. 연결과 저장 공간을 확인하고 다시 시도해 줘.','Merge incomplete. Check connection and storage, then retry.'));
  }
 }finally{
  if(current()){syncBusy=false;window.deltaPaintSync?.();}
 }
}
