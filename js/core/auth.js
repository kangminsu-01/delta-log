// 관리자 접근은 서버 RPC 결과로만 결정. 오프라인/권한 오류는 닫힌 상태로 유지한다.
let adminAccessError='',adminAccessBusy=false,adminAccessRequest=0,memberRequest=0;
function setAdminAccess(allowed,error=''){
 adminAccessError=error;
 $('adminPanel').hidden=allowed!==true;
 if(allowed!==true){memberRequest++;$('memberList').replaceChildren();$('refreshMembers').disabled=false;}
 window.deltaAdminRefreshStatus?.();
}
function resetAdminAccess(){
 adminAccessRequest++;adminAccessBusy=false;setAdminAccess(false);
}
async function refreshAdminAccess(loadMembers=false){
 if(deltaPreview||!approved||!activeUser||!client){resetAdminAccess();return false;}
 if(!navigator.onLine){resetAdminAccess();setAdminAccess(false,'offline');return false;}
 if(adminAccessBusy)return false;
 const request=++adminAccessRequest,owner=activeUser.id,sessionEpoch=epoch;
 adminAccessBusy=true;
 try{
  const result=await client.rpc('is_admin');
  if(request!==adminAccessRequest||sessionEpoch!==epoch||activeUser?.id!==owner||!approved)return false;
  if(result.error){setAdminAccess(false,result.error.message||'is_admin RPC failed');return false;}
  if(typeof result.data!=='boolean'){setAdminAccess(false,'Invalid is_admin response');return false;}
  const allowed=result.data===true;setAdminAccess(allowed);
  if(allowed&&loadMembers)$('refreshMembers').click();
  return allowed;
 }catch(err){
  if(request===adminAccessRequest&&sessionEpoch===epoch&&activeUser?.id===owner)setAdminAccess(false,err?.message||String(err));
  return false;
 }finally{if(request===adminAccessRequest)adminAccessBusy=false;}
}
window.deltaRefreshAdminAccess=refreshAdminAccess;
// 로그인 잠금 및 승인 확인
function lock(){document.body.classList.remove('restoring315','auth-checking');$('authAge').value=''; window.deltaPasswordVisibility?.hideAuth();window.deltaSignupPolicy?.hideVerification();$('authPassword').value='';$('authPasswordConfirm').value='';$('authForm').hidden=false;$('authLinks').hidden=false;$('approvalActions').hidden=true;epoch++;syncBusy=false;delete $('cloudStatus').dataset.sync;delete $('cloudStatus').dataset.reason;document.body.classList.remove('authorized');approved=false;activeUser=null;resetAdminAccess();workouts=[];profile={};sleepRecords={};clearTimeout(timer);if(channel){client.removeChannel(channel);channel=null;}dirty=false;conflict=false;stamp=null;}
// 인증 성공 후 회원 확인이 끝날 때까지 입력창 유지
// A stalled SDK request must never keep the guest UI waiting indefinitely.
function authDeadline316(pending,deadline){
 let timeout;
 const limit=new Promise((_,reject)=>{
  timeout=setTimeout(()=>reject(new Error('Session check timed out')),Math.max(0,deadline-Date.now()));
 });
 return Promise.race([pending,limit]).finally(()=>clearTimeout(timeout));
}
function restoreFailed316(){
 lock();
 document.body.classList.add('delta-auth-view');
 $('approvalActions').hidden=false;
 $('gateLogout').hidden=true;
 message(dlText('로그인 상태를 확인하지 못했어. 연결을 확인하고 다시 시도해 줘.','Unable to check your session. Check your connection and retry.'));
}
async function authRead315(read,e,deadline){
 for(let attempt=0;;attempt++){
  try{
   const r=await authDeadline316(read(),deadline);
   if(!r.error)return r;
   throw r.error;
  }catch(err){
   const status=Number(err.status);
   const transient=status>=500||status===408||/network|fetch|timeout|load failed|connection|timed out/i.test(err.message||'');
   if(Date.now()>=deadline||!transient||attempt>=2||e!==epoch||!navigator.onLine)throw err;
   await new Promise(resolve=>setTimeout(resolve,600*(attempt+1)));
   if(e!==epoch||recovery||Date.now()>=deadline)throw err;
  }
 }
}
async function enter(sessionOverride){if(recovery)return;if(!client)return message('Connection library unavailable. Reopen online.');lock();$('gateLogout').hidden=false;document.body.classList.add('auth-checking');
const e=epoch,deadline=Date.now()+12000;const cachedId=(staySignedIn?deltaProdLocal:deltaProdSession).getItem('deltaOfflineUser');const restoring=!!cachedId&&!sessionOverride;
if(restoring){
 document.body.classList.add('restoring315');
 message(dlText('로그인 상태 확인 중','Checking your session'));
}
try{const result=(!navigator.onLine&&cachedId)?{data:{session:{user:{id:cachedId}}}}:sessionOverride?.user?{data:{session:sessionOverride}}:await authRead315(()=>client.auth.getSession(),e,deadline);if(result.error)throw result.error;const session=result.data.session;if(e!==epoch||recovery)return;
if(!session){
 if(restoring)message(dlText('다시 로그인해 줘.','Please sign in again.'));
 return;
}
activeUser=session.user;$('authForm').hidden=true;$('authLinks').hidden=true;$('approvalActions').hidden=false;message('Checking membership…');let member;try{if(!navigator.onLine)throw Error('Offline');await authRead315(()=>client.rpc('register_member'),e,deadline);if(e!==epoch||recovery)return;const q=await authRead315(()=>client.from('members').select('*').eq('user_id',session.user.id).single(),e,deadline);if(q.error)throw q.error;member=q.data;if(e!==epoch)return;if(member.status!=='approved'){deltaProdLocal.removeItem('deltaOfflineUser');deltaProdSession.removeItem('deltaOfflineUser');deltaProdLocal.removeItem(scoped('approved'));return message('Membership status: '+member.status);}deltaProdLocal.setItem(scoped('approved'),JSON.stringify(member));(staySignedIn?deltaProdLocal:deltaProdSession).setItem('deltaOfflineUser',activeUser.id);}catch(err){if(e!==epoch||recovery)return;if(navigator.onLine){if(restoring)return restoreFailed316();return message('Membership check failed: '+err.message);}member=JSON.parse(deltaProdLocal.getItem(scoped('approved'))||'null');if(!member||member.status!=='approved')return message('Connect online to verify approval.');}if(e!==epoch||recovery)return;approved=true;window.deltaIdentity.setMember(member);dirty=deltaProdLocal.getItem(scoped('dirty'))==='1';stamp=JSON.parse(deltaProdLocal.getItem(scoped('stamp'))||'null');refreshData();$('accountName').textContent=member.name;$('avatarFallback').textContent=(member.name||'?').slice(0,1).toUpperCase();$('memberIdentity').textContent=member.team+' · '+member.email;window.deltaIdentity.refresh();$('removePhoto').hidden=!member.avatar;$('resolveConflict').hidden=!conflict;$('memberAvatar').hidden=!member.avatar;if(member.avatar)$('memberAvatar').src=member.avatar;// On first use, load the remote baseline before presenting an empty editable log.
const firstRead=!stamp&&!dirty&&navigator.onLine;
if(firstRead){await authDeadline316(sync(),deadline);if(e!==epoch||!activeUser||!approved||recovery)return;}
document.body.classList.remove('restoring315','auth-checking');document.body.classList.add('authorized');if(window.deltaAfterLogin340)window.deltaAfterLogin340();else openPage('feed');$('authForm').hidden=true;$('authLinks').hidden=true;await refreshAdminAccess(true);if(e!==epoch)return;if(navigator.onLine){channel=client.channel('training-'+activeUser.id).on('postgres_changes',{event:'*',schema:'public',table:'training_data',filter:'user_id=eq.'+activeUser.id},()=>scheduleSync()).subscribe();}if(!firstRead||dirty)await sync();
 }catch(err){
   if(e!==epoch||recovery)return;
   if(!document.body.classList.contains('authorized')&&restoring){restoreFailed316();return;}
   throw err;
 }finally{if(e===epoch)document.body.classList.remove('restoring315','auth-checking');}
}
$('authToggle').onclick=()=>{signup=!signup;$('signupFields').hidden=!signup;$('authSubmit').textContent=signup?'Create account':'Sign in';$('authToggle').textContent=signup?'Back to sign in':'Create account';$('authPassword').autocomplete=signup?'new-password':'current-password';window.deltaSignupPolicy.setMode(signup);message(signup?'Create your account.':'Please sign in to your account.');};
// 로그인 요청 중 중복 제출 방지 및 오류 안내
let authBusy=false;
$('authForm').noValidate=true;
// 로그인 버튼은 기본 폼 제출 없이 인증 함수만 실행한다.
async function submitAuthentication(e){
 e.preventDefault(); if(authBusy||recovery)return;
 const email=$('authEmail').value.trim(),password=$('authPassword').value;
 if(!email||!password)return message('Please check your email and password.');
 const ageInput=$('authAge'),age=ageInput.value;
 if(ageInput.validity.badInput||!window.deltaSignupPolicy.validAge(age))return message(dlText('만 나이는 14 이상의 정수로 입력해 주세요.','Enter your age as a whole number of at least 14.'));
 if(signup){const error=window.deltaSignupPolicy.validate(email,password);if(error)return message(error);}
 if(!deltaPreview&&!client)return message('Connection library unavailable. Reopen online.');
 if(!deltaPreview&&!navigator.onLine)return message('Check your internet connection.');
 const creating=signup, button=$('authSubmit');
 const identity=creating?window.deltaIdentity.validateSignup():null;
 if(creating&&!identity)return message(dlText('한글·영문 성과 이름 및 소속을 확인해 주세요.','Enter Korean and English family/given names and team.'));
 const name=identity?window.deltaIdentity.display(identity,true):'',team=identity?.team||'';
 authBusy=true;button.disabled=true;$('authToggle').disabled=true;
 button.textContent=creating?'Creating account…':'Signing in…';message(button.textContent);
 try{
  const r=creating?await client.auth.signUp({email,password,options:{data:{name,team,deltaIdentity:identity,...(age!==''?{deltaAge:Number(age)}:{}),privacyConsentVersion:window.deltaSignupPolicy.version,privacyConsentAt:new Date().toISOString(),age14Confirmed:true},emailRedirectTo:window.deltaSignupPolicy.redirectURL}}):await client.auth.signInWithPassword({email,password});
  if(r.error){if(!creating&&r.error.code==='email_not_confirmed'){window.deltaSignupPolicy.showVerification(email);return;}const invalid=!creating&&(r.error.code==='invalid_credentials'||/invalid login credentials|invalid email or password/i.test(r.error.message||''));return message(invalid?'Please check your email and password.':r.error.message);}
  if(creating){
   // 서버의 이메일 확인 설정이 잘못되었을 때 인증을 건너뛰지 않는다.
   if(r.data.session){await client.auth.signOut({scope:'local'});return message(dlText('서버의 이메일 인증 설정을 확인해 주세요.','Email confirmation must be enabled on the server.'));}
   window.deltaSignupPolicy.showVerification(email);return;
  }
  await enter(r.data.session);
  if(approved){
   $('authPassword').value='';
   if(age!==''&&activeUser?.id===r.data.session?.user?.id){
    if(conflict||syncBusy||$('cloudStatus').dataset.sync==='failed'){
     window.toast?.(dlText('나이는 동기화 후 프로필 수정에서 다시 입력해 주세요.','Update age in Edit Profile after syncing.'));
    }else{
     const next={...profile,age:Number(age)};
     accountStore.setItem('trainingProfile',JSON.stringify(next));profile=next;window.deltaIdentity.refresh();
    }
   }
  }
 }catch(err){message('Login failed: '+(err?.message||String(err)));console.error('Authentication error',err);}
 finally{authBusy=false;button.disabled=false;$('authToggle').disabled=false;button.textContent=signup?'Create account':'Sign in';}
}
$('authForm').onsubmit=e=>{e.preventDefault();return submitAuthentication(e);};
$('authSubmit').onclick=submitAuthentication;
$('authForm').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();submitAuthentication(e);}});
$('forgotPassword').onclick=async()=>{const email=$('authEmail').value.trim();if(!email)return message('Enter your email first.');const r=await client.auth.resetPasswordForEmail(email,{redirectTo:window.deltaSignupPolicy.redirectURL});message(r.error?.message||'Check your email.');};
async function logout(){if(dirty&&!confirm('Unsynced changes remain on this device. Sign out?'))return;deltaProdLocal.removeItem('deltaOfflineUser');deltaProdSession.removeItem('deltaOfflineUser');lock();await client.auth.signOut({scope:'local'});window.deltaShowGuestHome340?.();message('Signed out.');}
$('gateLogout').onclick=$('accountLogout').onclick=logout;$('retryAuth').onclick=()=>enter().catch(err=>message('Login failed: '+err.message));$('syncNow').onclick=()=>sync();
// 동기화 충돌 처리 및 회원 관리
$('resolveConflict').onclick=async()=>{if(!conflict)return alert(dlText('동기화 충돌이 없어.','No sync conflict.'));const owner=activeUser?.id;if(!confirm(dlText('먼저 이 기기의 기록을 백업할까?','Export a backup of local changes first?')))return;exportData();if(!confirm(dlText('백업 파일을 확인했어? 계속하면 이 기기의 기록을 서버 기록으로 교체해.','Replace local data with the server version? Your exported backup can be restored manually.')))return;const r=await client.from('training_data').select('data,updated_at').eq('user_id',activeUser.id).maybeSingle();if(owner!==activeUser?.id||!approved)return;if(r.error||!r.data?.data||!Array.isArray(r.data.data.workouts))return alert(dlText('서버 기록을 확인할 수 없어. 기기 기록을 유지했어.','Server data unavailable. Local changes retained.'));applyRemote(r.data);conflict=false;deltaProdLocal.setItem(scoped('lastSync'),new Date().toISOString());status('Synced');};
$('refreshMembers').onclick=async()=>{
 const owner=activeUser?.id,sessionEpoch=epoch;
 if(deltaPreview||!client||!approved||!owner||$('adminPanel').hidden)return;
 const token=++memberRequest,box=$('memberList'),refresh=$('refreshMembers');
 const current=()=>token===memberRequest&&sessionEpoch===epoch&&activeUser?.id===owner&&approved&&!$('adminPanel').hidden;
 const notice=(ko,en)=>{box.textContent=dlText(ko,en);};
 if(!navigator.onLine){notice('인터넷에 연결한 뒤 다시 시도하세요.','Connect to the internet and try again.');return;}
 refresh.disabled=true;notice('회원 목록 불러오는 중…','Loading members…');
 try{
  const r=await client.from('members').select('user_id,name,team,email,status,created_at').order('created_at',{ascending:false});
  if(!current())return;
  if(r.error)throw r.error;
  if(!Array.isArray(r.data))throw Error('Invalid member list response');
  box.replaceChildren();
  if(!r.data.length){notice('회원 목록이 비어 있습니다.','No members found.');return;}
  for(const m of r.data){
   const div=document.createElement('div');div.textContent=[m.name,m.team,m.email,m.status].filter(Boolean).join(' · ');
   if(m.user_id!==owner)for(const st of ['approved','rejected','suspended']){
    const b=document.createElement('button');b.type='button';b.textContent=dlText({approved:'승인',rejected:'거절',suspended:'정지'}[st],{approved:'Approve',rejected:'Reject',suspended:'Suspend'}[st]);
    b.onclick=async()=>{
     if(!current()||!navigator.onLine)return;
     b.disabled=true;
     try{
      const x=await client.rpc('set_member_status',{target:m.user_id,new_status:st});
      if(!current())return;
      if(x.error)throw x.error;
      $('refreshMembers').click();
     }catch(err){if(current())alert(dlText('회원 상태 변경 실패: ','Member status update failed: ')+(err?.message||String(err)));}
     finally{if(current())b.disabled=false;}
    };div.append(b);
   }
   box.append(div);
  }
 }catch(err){if(current())notice('회원 목록 조회 실패: '+(err?.message||String(err)),'Could not load members: '+(err?.message||String(err)));}
 finally{if(token===memberRequest&&sessionEpoch===epoch)refresh.disabled=false;}
};
// 프로필 사진 처리
async function photo(v){
 const owner=activeUser?.id;if(!approved||!owner)return false;
 if(deltaPreview){const k=scoped('previewAvatar');try{if(v)deltaProdLocal.setItem(k,v);else deltaProdLocal.removeItem(k);}catch{return false;}}
 else{if(!client)return false;const r=await client.rpc('update_member_photo',{photo:v});if(r.error){alert(r.error.message);return false;}}
 if(activeUser?.id!==owner||!approved)return false;
 $('memberAvatar').hidden=!v;$('removePhoto').hidden=!v;
 if(v)$('memberAvatar').src=v;else $('memberAvatar').removeAttribute('src');return true;
}
async function cropProfilePhoto(f,onSelected){if(!f)return;
try{const im=await createImageBitmap(f);const d=document.createElement('dialog');d.style.cssText='width:min(92vw,400px);background:var(--card);color:var(--text);border:1px solid var(--border);border-radius:20px';d.innerHTML='<h2>'+dlText('사진 조정','Adjust Photo')+'</h2><canvas width="512" height="512" style="width:100%;border-radius:50%;touch-action:none"></canvas><label>'+dlText('확대','Zoom')+'<input type="range" min="1" max="4" step=".01" value="1"></label><button type="button" class="primary">'+dlText('적용','Apply')+'</button><button type="button" class="secondary-button">'+dlText('취소','Cancel')+'</button>';document.body.append(d);const c=d.querySelector('canvas'),z=d.querySelector('input'),ctx=c.getContext('2d');let x=0,y=0,last=null;function draw(){const k=512/Math.min(im.width,im.height)*Number(z.value),w=im.width*k,h=im.height*k;x=Math.max(-(w-512)/2,Math.min((w-512)/2,x));y=Math.max(-(h-512)/2,Math.min((h-512)/2,y));ctx.clearRect(0,0,512,512);ctx.drawImage(im,(512-w)/2+x,(512-h)/2+y,w,h);}z.oninput=draw;c.onpointerdown=e=>{last=[e.clientX,e.clientY];c.setPointerCapture(e.pointerId);};c.onpointermove=e=>{if(!last)return;const k=512/c.getBoundingClientRect().width;x+=(e.clientX-last[0])*k;y+=(e.clientY-last[1])*k;last=[e.clientX,e.clientY];draw();};c.onpointerup=c.onpointercancel=()=>last=null;d.querySelectorAll('button')[0].onclick=async()=>{if(await onSelected(c.toDataURL('image/jpeg',.75)))d.close();};d.querySelectorAll('button')[1].onclick=()=>d.close();d.onclose=()=>{im.close();d.remove();};draw();d.showModal();}catch{alert('Unable to read image.');}}
$('removePhoto').onclick=()=>photo(null);
$('photoInput').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)await cropProfilePhoto(f,photo);};
if(!deltaPreview)window.addEventListener('online',()=>{if(recovery)return;if(approved){refreshAdminAccess(true);sync();}else if(!authBusy&&!document.body.classList.contains('auth-checking'))enter().catch(()=>message('Connection failed. Please retry.'));});if(!deltaPreview)window.addEventListener('offline',()=>{status('Offline');if(approved){resetAdminAccess();setAdminAccess(false,'offline');}});setInterval(()=>{if(approved)sync();},15000);
if(client){
 client.auth.onAuthStateChange((event,session)=>{
  if(event==='PASSWORD_RECOVERY'&&session?.user?.id){
   recovery=true;document.body.classList.remove('authorized','restoring315','auth-checking');document.body.classList.add('delta-auth-view');
   // Auth 이벤트 콜백 안에서 SDK 비동기 호출을 수행하지 않는다.
   const openRecovery=()=>window.deltaPasswordChange?.showRecovery(session);
   if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',openRecovery,{once:true});else setTimeout(openRecovery,0);
  }
 });
 const start=()=>{if(!recovery&&!authBusy)enter().then(()=>{if(!approved)window.deltaSignupPolicy.showCallbackError();}).catch(err=>{message('Login failed. Check your connection and try again.');console.error(err);});};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
}else {
 document.body.classList.remove('restoring315');
 message(dlText('로그인 연결을 불러오지 못했어. 새로고침해 줘.','Unable to load sign-in. Reload to retry.'));
 $('approvalActions').hidden=false;$('gateLogout').hidden=true;$('retryAuth').onclick=()=>location.reload();
}
