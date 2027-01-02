// 개인정보 처리방침 및 회원탈퇴 UI. 실제 탈퇴는 인증된 서버 함수에서만 처리한다.
(function(){
 const t=(ko,en)=>dlText(ko,en);
 // 개인정보 안내는 별도 문서 모듈에서 관리한다.
 const d=document.createElement('dialog');d.id='deltaPrivacyPolicy';d.className='account-dialog privacy-document';
 const del=document.createElement('dialog');del.id='deltaAccountDelete';del.className='account-dialog';
 document.body.append(d,del);
 function privacy(){window.deltaPrivacyDocument.render(d);if(!d.open)d.showModal();}
 $('authPrivacyOpen').onclick=privacy;
 const card=document.createElement('div');card.className='policy-link';const open=document.createElement('button');open.type='button';open.className='secondary-button';open.onclick=privacy;card.append(open);
 $('settingsPanelAbout')?.append(card);
 const localize=()=>{open.textContent=t('개인정보 처리방침','Privacy policy');if(d.open)privacy();};
 new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});localize();
 let deleting=false;
 function showDelete(){
  if(!approved||!activeUser)return;
  del.replaceChildren();
  const h=document.createElement('h2');h.textContent=t('회원탈퇴','Delete account');
  const warning=document.createElement('p');warning.textContent=t('탈퇴하면 계정, 프로필, 훈련 및 수면 기록을 삭제합니다. 복구할 수 없으므로 먼저 데이터를 백업하세요.','Your account, profile, workouts and sleep records will be deleted. This cannot be undone. Export your records first.');
  const note=document.createElement('p');note.className='account-muted';note.textContent=deltaPreview?t('미리보기: 실제 계정 및 데이터는 삭제하지 않습니다. 테스트 비밀번호를 입력하세요.','Preview only: no real account or records are deleted. Enter a test password.'):t('백업 파일은 직접 보관해야 하며 다른 기기에 남은 로컬 복사본은 별도로 삭제해야 합니다.','Keep your exported file yourself. Local copies on other devices must be removed separately.');
  const backup=document.createElement('button');backup.type='button';backup.className='secondary-button';backup.textContent=t('데이터 백업','Export backup');backup.onclick=()=>exportData();
  const form=document.createElement('form');form.className='account-delete-form';
  const label=document.createElement('label');label.textContent=t('현재 비밀번호','Current password');
  const pw=document.createElement('input');pw.type='password';pw.autocomplete='current-password';pw.required=true;label.append(pw);window.deltaPasswordVisibility?.mount(pw);
  const ack=document.createElement('label');ack.className='account-check';const check=document.createElement('input');check.type='checkbox';check.required=true;const content=document.createElement('span');content.textContent=t('삭제 내용을 이해했고 복구할 수 없음을 확인합니다.','I understand that deletion is permanent.');ack.append(check,content);
  const status=document.createElement('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const buttons=document.createElement('div');buttons.className='account-actions';
  const cancel=document.createElement('button');cancel.type='button';cancel.className='secondary-button';cancel.textContent=t('취소','Cancel');cancel.onclick=()=>del.close();
  const remove=document.createElement('button');remove.type='submit';remove.className='account-danger';remove.textContent=t('회원탈퇴','Delete account');remove.disabled=true;
  const enabled=()=>{remove.disabled=deleting||!pw.value||!check.checked;};pw.addEventListener('input',enabled);check.addEventListener('change',enabled);
  buttons.append(cancel,remove);form.append(label,ack,status,buttons);del.append(h,warning,note,backup,form);
  form.onsubmit=async e=>{
   e.preventDefault();if(deleting||!pw.value||!check.checked)return;
   const password=pw.value;pw.value='';deleting=true;enabled();cancel.disabled=true;backup.disabled=true;
   let deletedConfirmed=false;
   try{
    if(!navigator.onLine||!client||!approved||!activeUser)throw Error('offline');
    // 데이터베이스 삭제가 확인되기 전에는 원본 및 로컬 저장소를 건드리지 않는다.
    const owner=activeUser.id;
    const r=await client.functions.invoke('delete-own-account',{body:{password,confirm:true}});
    if(r.error||r.data?.deleted!==true||r.data?.userId!==owner)throw Error('delete failed');
    deletedConfirmed=true;
    if(activeUser?.id===owner){
     // 승인된 삭제 후에만 현재 계정의 로컬 사본을 정리한다.
     const prefix='kangplayer:v19:'+owner+':';
     let localOk=true;
     for(const store of [deltaProdLocal,deltaProdSession]){
      try{
       for(let i=store.length-1;i>=0;i--){const k=store.key(i);if(k?.startsWith(prefix))store.removeItem(k);}
       if(store.getItem('deltaOfflineUser')===owner)store.removeItem('deltaOfflineUser');
      }catch{localOk=false;}
     }
     del.close();lock();
     if(!await syncBases.remove(owner))localOk=false;
     try{const out=await client.auth.signOut({scope:'local'});if(out.error)localOk=false;}catch{localOk=false;}
     message(localOk?t('회원탈퇴가 완료되었습니다.','Your account has been deleted.'):t('서버 계정 삭제 완료. 이 기기의 로그인 정보는 별도로 정리해 주세요.','Account deleted on server. Clear remaining sign-in data on this device.'));

    }
   }catch{status.textContent=deletedConfirmed?t('서버 계정 삭제는 완료되었습니다. 기기 저장소를 확인하세요.','Server deletion succeeded. Check local storage.'):t('탈퇴 완료 여부를 확인하지 못했습니다. 다시 시도하기 전 계정 상태를 확인하세요.','Could not confirm deletion. Verify account status before retrying.');}
   finally{deleting=false;cancel.disabled=false;backup.disabled=false;enabled();}
  };
  del.oncancel=e=>{if(deleting)e.preventDefault();};
  del.onclose=()=>{pw.value='';};
  del.showModal();
 }
 $('settingsDeleteButton317').onclick=showDelete;
 window.deltaAccountPrivacy={showDelete,privacy};
})();
