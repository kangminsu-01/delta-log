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
function lock(){ $('authForm').hidden=false;$('authLinks').hidden=false;$('approvalActions').hidden=true;epoch++;document.body.classList.remove('authorized');approved=false;activeUser=null;resetAdminAccess();workouts=[];profile={};sleepRecords={};clearTimeout(timer);if(channel){client.removeChannel(channel);channel=null;}dirty=false;conflict=false;stamp=null;}
// 인증 성공 후 회원 확인이 끝날 때까지 입력창 유지
async function enter(sessionOverride){if(!client)return message('Connection library unavailable. Reopen online.');lock();document.body.classList.add('auth-checking');const e=epoch;const cachedId=(staySignedIn?deltaProdLocal:deltaProdSession).getItem('deltaOfflineUser');const result=(!navigator.onLine&&cachedId)?{data:{session:{user:{id:cachedId}}}}:sessionOverride?.user?{data:{session:sessionOverride}}:await client.auth.getSession();if(result.error)throw result.error;const session=result.data.session;if(e!==epoch||!session){document.body.classList.remove('auth-checking');return;}document.body.classList.remove('auth-checking');activeUser=session.user;$('authForm').hidden=true;$('authLinks').hidden=true;$('approvalActions').hidden=false;message('Checking membership…');let member;try{if(!navigator.onLine)throw Error('Offline');const r=await client.rpc('register_member');if(r.error)throw r.error;const q=await client.from('members').select('*').eq('user_id',activeUser.id).single();if(q.error)throw q.error;member=q.data;if(e!==epoch)return;if(member.status!=='approved'){deltaProdLocal.removeItem('deltaOfflineUser');deltaProdSession.removeItem('deltaOfflineUser');deltaProdLocal.removeItem(scoped('approved'));return message('Membership status: '+member.status);}deltaProdLocal.setItem(scoped('approved'),JSON.stringify(member));(staySignedIn?deltaProdLocal:deltaProdSession).setItem('deltaOfflineUser',activeUser.id);}catch(err){if(navigator.onLine)return message('Membership check failed: '+err.message);member=JSON.parse(deltaProdLocal.getItem(scoped('approved'))||'null');if(!member||member.status!=='approved')return message('Connect online to verify approval.');}if(e!==epoch)return;approved=true;dirty=deltaProdLocal.getItem(scoped('dirty'))==='1';stamp=JSON.parse(deltaProdLocal.getItem(scoped('stamp'))||'null');refreshData();$('accountName').textContent=member.name;$('avatarFallback').textContent=(member.name||'?').slice(0,1).toUpperCase();$('memberIdentity').textContent=member.team+' · '+member.email;$('removePhoto').hidden=!member.avatar;$('resolveConflict').hidden=!conflict;$('memberAvatar').hidden=!member.avatar;if(member.avatar)$('memberAvatar').src=member.avatar;document.body.classList.add('authorized');openPage('home');$('authForm').hidden=true;$('authLinks').hidden=true;await refreshAdminAccess(true);if(e!==epoch)return;if(navigator.onLine){channel=client.channel('training-'+activeUser.id).on('postgres_changes',{event:'*',schema:'public',table:'training_data',filter:'user_id=eq.'+activeUser.id},()=>scheduleSync()).subscribe();}await sync();}
$('authToggle').onclick=()=>{signup=!signup;$('signupFields').hidden=!signup;$('authSubmit').textContent=signup?'Create account':'Sign in';$('authToggle').textContent=signup?'Back to sign in':'Create account';$('authPassword').autocomplete=signup?'new-password':'current-password';message(signup?'Create your account.':'Please sign in to your account.');};
// 로그인 요청 중 중복 제출 방지 및 오류 안내
let authBusy=false;
$('authForm').noValidate=true;
// 로그인 버튼은 기본 폼 제출 없이 인증 함수만 실행한다.
async function submitAuthentication(e){
 e.preventDefault(); if(authBusy)return;
 const email=$('authEmail').value.trim(),password=$('authPassword').value;
 if(!email||!password)return message('Please check your email and password.');
 if(signup&&password.length<6)return message('Password must be at least 6 characters.');
 if(!client)return message('Connection library unavailable. Reopen online.');
 if(!navigator.onLine)return message('Check your internet connection.');
 const creating=signup, button=$('authSubmit');
 const name=$('memberName').value.trim(),team=$('memberTeam').value.trim();
 if(creating&&(!name||!team))return message('Name and team required.');
 authBusy=true;button.disabled=true;$('authToggle').disabled=true;
 button.textContent=creating?'Creating account…':'Signing in…';message(button.textContent);
 try{
  const r=creating?await client.auth.signUp({email,password,options:{data:{name,team},emailRedirectTo:location.origin+location.pathname}}):await client.auth.signInWithPassword({email,password});
  if(r.error){const invalid=!creating&&(r.error.code==='invalid_credentials'||/invalid login credentials|invalid email or password/i.test(r.error.message||''));return message(invalid?'Please check your email and password.':r.error.message);}
  if(creating&&!r.data.session)return message('Check your email, then sign in after confirming your email.');
  await enter(r.data.session);
  if(approved)$('authPassword').value='';
 }catch(err){message('Login failed: '+(err?.message||String(err)));console.error('Authentication error',err);}
 finally{authBusy=false;button.disabled=false;$('authToggle').disabled=false;button.textContent=signup?'Create account':'Sign in';}
}
$('authForm').onsubmit=e=>{e.preventDefault();return submitAuthentication(e);};
$('authSubmit').onclick=submitAuthentication;
$('authForm').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();submitAuthentication(e);}});
$('forgotPassword').onclick=async()=>{const email=$('authEmail').value.trim();if(!email)return message('Enter your email first.');const r=await client.auth.resetPasswordForEmail(email,{redirectTo:location.origin+location.pathname});message(r.error?.message||'Check your email.');};
async function logout(){if(dirty&&!confirm('Unsynced changes remain on this device. Sign out?'))return;deltaProdLocal.removeItem('deltaOfflineUser');deltaProdSession.removeItem('deltaOfflineUser');lock();await client.auth.signOut({scope:'local'});message('Signed out.');}
$('gateLogout').onclick=$('accountLogout').onclick=logout;$('retryAuth').onclick=()=>enter().catch(err=>message('Login failed: '+err.message));$('syncNow').onclick=sync;
// 동기화 충돌 처리 및 회원 관리
$('resolveConflict').onclick=async()=>{if(!conflict)return alert('No sync conflict.');if(!confirm('Export a backup of local changes first?'))return;exportData();if(!confirm('Replace local data with the server version? Your exported backup can be restored manually.'))return;const r=await client.from('training_data').select('data,updated_at').eq('user_id',activeUser.id).maybeSingle();if(r.error)return alert(r.error.message);applyRemote(r.data);conflict=false;status('Synced');};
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
if(!deltaPreview)window.addEventListener('online',()=>{if(approved){refreshAdminAccess(true);sync();}else enter();});if(!deltaPreview)window.addEventListener('offline',()=>{status('Offline');if(approved){resetAdminAccess();setAdminAccess(false,'offline');}});setInterval(()=>{if(approved)sync();},15000);
if(deltaPreview){
 // 가상 계정은 로컬 저장소만 사용하며 서버 인증을 호출하지 않는다.
 activeUser={id:'delta-preview-local',email:'preview@localhost'};approved=true;dirty=false;
 refreshData();const previewAvatar=deltaProdLocal.getItem(scoped('previewAvatar'));if(previewAvatar){$('memberAvatar').src=previewAvatar;$('memberAvatar').hidden=false;}$('accountName').textContent='Preview';$('avatarFallback').textContent='P';$('memberIdentity').textContent='LOCAL TEST DATA';
 document.body.classList.add('authorized');openPage('home');
 for(const id of ['adminPanel','accountLogout','syncNow','resolveConflict','photoInput','removePhoto']){const el=$(id);if(el){el.hidden=true;el.disabled=true;}}
 status('DEV MODE · Local only');
}else if(client){client.auth.onAuthStateChange((event)=>{if(event==='PASSWORD_RECOVERY'){recovery=true;setTimeout(async()=>{const p=prompt('New password (at least 6 characters)');if(p&&p.length>=6){const r=await client.auth.updateUser({password:p});message(r.error?.message||'Password updated.');}recovery=false;enter();},0);}});setTimeout(()=>{if(!recovery&&!authBusy)enter().catch(err=>{message('Login failed. Check your connection and try again.');console.error(err);});},300);}else message('Unable to load connection library.');

