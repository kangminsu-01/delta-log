// 변경 및 이메일 인증 후 재설정은 동일한 입력 화면을 사용한다.
// 미리보기에서 실제 인증이나 비밀번호 변경을 요청하지 않는다.
(function(){
 const t=(ko,en)=>dlText(ko,en),mk=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
 const d=mk('dialog');d.id='deltaPasswordChange';d.className='account-dialog';document.body.append(d);
 const card=mk('div');card.className='card';
 const title=mk('h2'),open=mk('button');open.type='button';open.className='secondary-button';card.append(title,open);
 const panel=$('settingsPanelSecurity'),reset=$('settingsPassword314')?.closest('.card');
 if(panel){if(reset)panel.insertBefore(card,reset);else panel.append(card);}
 const localize=()=>{title.textContent=t('비밀번호 변경','Change password');open.textContent=t('비밀번호 변경','Change password');};
 new MutationObserver(localize).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});localize();
 let busy=false,mode='';
 function show(resetMode=false,verifiedSession=null){
  if(busy||d.open)return;
  if(!resetMode&&(!approved||!activeUser))return;
  if(resetMode&&!deltaPreview&&(!recovery||!verifiedSession?.user?.id))return;
  mode=resetMode?'reset':'change';const owner=resetMode?verifiedSession?.user?.id:activeUser.id;
  d.replaceChildren();const h=mk('h2',resetMode?t('비밀번호 재설정','Reset password'):t('비밀번호 변경','Change password'));h.id='passwordChangeTitle';d.setAttribute('aria-labelledby',h.id);
  const form=mk('form');form.className='account-delete-form';form.noValidate=true;
  const eyes=[];
  const field=(ko,en,autocomplete)=>{const label=mk('label',t(ko,en)),input=mk('input');input.type='password';input.required=true;input.autocomplete=autocomplete;label.append(input);form.append(label);eyes.push(window.deltaPasswordVisibility.mount(input));return input;};
  const current=resetMode?null:field('현재 비밀번호','Current password','current-password');
  const next=field('새 비밀번호','New password','new-password'),confirm=field('새 비밀번호 확인','Confirm new password','new-password');
  const rule=mk('p',t('8자 이상, 특수문자 1개 이상','At least 8 characters and one special character'));rule.className='account-muted';
   const status=mk('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const actions=mk('div');actions.className='account-actions';
  const cancel=mk('button',t('취소','Cancel'));cancel.type='button';cancel.className='secondary-button';
  const submit=mk('button',resetMode?t('재설정','Reset'):t('변경','Change'));submit.type='submit';submit.className='primary';
  const enable=()=>{submit.disabled=busy||(!resetMode&&!current.value)||!next.value||!confirm.value;};
  const clear=()=>{[current,next,confirm].filter(Boolean).forEach(x=>x.value='');eyes.forEach(x=>x?.hide());};
  async function cancelRecovery(){
   if(!resetMode||deltaPreview){d.close();return;}
   // 복구 토큰으로 일반 홈에 들어가지 못하도록 취소시 세션을 종료한다.
   busy=true;cancel.disabled=true;enable();
   try{const r=await client.auth.signOut({scope:'local'});if(r.error)throw r.error;recovery=false;d.close();lock();message(t('비밀번호 재설정을 취소했습니다.','Password reset cancelled.'));}
   catch{status.textContent=t('연결 상태를 확인하고 다시 취소하세요.','Check your connection and try cancelling again.');}
   finally{busy=false;cancel.disabled=false;enable();}
  }
  cancel.onclick=cancelRecovery;
  [current,next,confirm].filter(Boolean).forEach(x=>x.addEventListener('input',enable));
  actions.append(cancel,submit);form.append(rule,status,actions);d.append(h,form);enable();
  form.onsubmit=async e=>{
   e.preventDefault();if(busy)return;
   if(!resetMode&&!current.value){status.textContent=t('현재 비밀번호를 입력하세요.','Enter your current password.');return;}
   if(!window.deltaSignupPolicy.passwordValid(next.value)){status.textContent=t('새 비밀번호는 8자 이상이며 특수문자를 포함해야 합니다.','Use at least 8 characters including a special character.');return;}
   if(next.value!==confirm.value){status.textContent=t('새 비밀번호가 일치하지 않습니다.','New passwords do not match.');return;}
   if(current&&next.value===current.value){status.textContent=t('기존과 다른 비밀번호를 사용하세요.','Choose a different password.');return;}
   const old=current?.value,fresh=next.value;busy=true;cancel.disabled=true;enable();
   try{
     if(!client||!navigator.onLine)throw Error('unavailable');
     if(resetMode){
      const sess=await client.auth.getSession();
      if(!recovery||sess.error||sess.data?.session?.user?.id!==owner)throw Error('invalid recovery session');
     }else{
      if(!approved||activeUser?.id!==owner||!activeUser.email)throw Error('account changed');
      const r=await client.auth.signInWithPassword({email:activeUser.email,password:old});
      if(r.error||r.data?.user?.id!==owner){status.textContent=t('현재 비밀번호를 확인하세요.','Check your current password.');return;}
      if(activeUser?.id!==owner||!approved)throw Error('account changed');
     }
     const result=await client.auth.updateUser({password:fresh,...(!resetMode?{current_password:old}:{})});
     if(result.error||result.data?.user?.id!==owner)throw Error('change failed');
     status.textContent=resetMode?t('비밀번호가 재설정되었습니다.','Your password has been reset.'):t('비밀번호가 변경되었습니다.','Your password has been changed.');
     if(resetMode){
      // 비밀번호 재설정 완료 후 정상 로그인하도록 한다.
      const out=await client.auth.signOut({scope:'local'});if(out.error)throw out.error;
      recovery=false;clear();d.close();lock();message(t('비밀번호가 재설정되었습니다. 새 비밀번호로 로그인하세요.','Password reset. Sign in with your new password.'));return;
     }
    next.value='';confirm.value='';eyes.forEach(x=>x?.hide());
   }catch{status.textContent=t('완료하지 못했습니다. 연결 및 인증 설정을 확인하세요.','Could not complete the request. Check your connection and authentication settings.');}
   finally{if(current)current.value='';busy=false;cancel.disabled=false;enable();}
  };
  d.oncancel=e=>{if(busy||resetMode&&!deltaPreview){e.preventDefault();if(!busy)cancelRecovery();}};
  d.onclose=()=>{clear();mode='';};d.showModal();
 }
 open.onclick=()=>show();
 window.deltaPasswordChange={show:()=>show(),showRecovery:session=>show(true,session)};
})();
