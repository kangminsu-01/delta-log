// 회원가입 검증·인증 대기 화면. 미리보기에서는 서버와 통신하지 않는다.
(function(){
 const t=(ko,en)=>dlText(ko,en);
 const strings={
 confirmPassword:['비밀번호 확인','Confirm password'],passwordRule:['8자 이상 · 특수문자 1개 이상','At least 8 characters · 1 special character'],
 profileAge:['생년월일 (필수)','Date of birth (required)'],
 ageConfirm:['만 14세 이상입니다. (필수)','I am aged 14 or older. (Required)'],
 privacyConsent:['개인정보 수집·이용에 동의합니다. (필수)','I consent to the collection and use of my account information. (Required)'],
 consentDetails:['수집·이용 내용 보기','Collection and use details'],
 consentSummary:['회원 식별·인증·서비스 제공을 위해 이메일, 한글·영문 이름, 소속 및 동의 정보를 수집합니다. 생년월일은 연령 확인에 사용하며 선수 연동 시 만 나이와 출생연도만 공개합니다. 인증 비밀번호는 인증 시스템에서 처리합니다. 보유 기간은 계정 유지 기간을 기본으로 하며, 동의를 거부할 수 있으나 가입할 수 없습니다. 자세한 사항은 개인정보 처리방침을 확인하세요.','Email, Korean and English names, affiliation and consent details are collected to identify members, authenticate and provide services. Your date of birth verifies age. Only age and birth year are shared on a linked athlete profile. Passwords are handled by the authentication system. Account information is generally retained while the account exists. You may refuse consent, but cannot register. See the privacy policy.'],
 privacyTitle:['개인정보 처리방침','Privacy policy'],verifyTitle:['이메일 인증','Verify your email'],
 resend:['인증 메일 다시 보내기','Resend verification email'],verifyLogin:['인증 후 로그인','Sign in after verification'],mockVerify:['테스트 인증 완료','Simulate verification']
 };
 let email='',resendAt=0,busy=false,timerId=0;
 const translate=()=>document.querySelectorAll('[data-account-text]').forEach(el=>{const a=strings[el.dataset.accountText];if(a)el.textContent=t(...a);});
 // 가입과 변경 화면에서 동일한 조건을 사용한다.
 function passwordValid(password){return typeof password==="string"&&[...password].length>=8&&/[\p{P}\p{S}]/u.test(password);}
 window.deltaIdentity.bindBirth($('authAge'));
 function validate(addr,password){
  if(!$('authEmail').validity.valid||!addr)return t('이메일 주소를 확인하세요.','Enter a valid email.');
  if(!passwordValid(password))return t('비밀번호는 8자 이상이며 특수문자를 포함해야 합니다.','Use at least 8 characters including a special character.');
  if(password!==$('authPasswordConfirm').value)return t('비밀번호가 일치하지 않습니다.','Passwords do not match.');
  if(!$('authAgeConfirm').checked)return t('만 14세 이상만 가입할 수 있습니다.','You must be at least 14 to register.');
  if(!$('authPrivacyConsent').checked)return t('개인정보 수집·이용 동의가 필요합니다.','Consent to account data collection and use is required.');
  return '';
 }
 function setMode(mode){
  $('authAgeField').hidden=!mode;$('authAge').required=mode;
  $('signupPolicyFields').hidden=!mode;$('authPassword').minLength=mode?8:6;
  if(!mode){$('authAge').value='';$('authPasswordConfirm').value='';$('authAgeConfirm').checked=false;$('authPrivacyConsent').checked=false;}
 }
 const redirectURL='https://delta-log.org/';
 function countdown(){
  clearTimeout(timerId);const remain=Math.max(0,Math.ceil((resendAt-Date.now())/1000));
  $('authVerifyResend').disabled=busy||remain>0;
  $('authVerifyResend').textContent=t(...strings.resend)+(remain?' ('+remain+'s)':'');
  if(remain)timerId=setTimeout(countdown,1000);
 }
 function showVerification(addr){
  window.deltaPasswordVisibility?.hideAuth();
  email=addr;$('authPassword').value='';$('authPasswordConfirm').value='';
  $('authVerifyAddress').textContent=addr;
  $('authVerifyHint').textContent=deltaPreview?t('미리보기: 실제 메일을 보내지 않습니다. 테스트 인증 완료를 눌러 확인하세요.','Preview only: no email is sent. Simulate verification to continue.'):t('받은 편지함의 인증 링크를 클릭한 뒤 로그인하세요. 메일이 없으면 스팸함도 확인하세요.','Open the verification link in your inbox, then sign in. Check spam if needed.');
  $('authVerifyPanel').hidden=false;$('authForm').hidden=true;$('authLinks').hidden=true;$('authVerifyMock').hidden=true;
  $('approvalActions').hidden=true;$('authVerifyStatus').textContent='';message('');
  resendAt=Date.now()+(deltaPreview?0:60000);countdown();
 }
 function hideVerification(){
  clearTimeout(timerId);$('authVerifyPanel').hidden=true;$('authForm').hidden=false;$('authLinks').hidden=false;
  $('authVerifyStatus').textContent='';email='';resendAt=0;
 }
 $('authVerifyLogin').onclick=()=>{hideVerification();if(signup)$('authToggle').click();message(t('이메일 인증 후 로그인하세요.','Sign in after verifying your email.'));};

 $('authVerifyResend').onclick=async()=>{
  if(busy||Date.now()<resendAt||!email)return;
  busy=true;countdown();
  const msg=$('authVerifyStatus');
  try{
   if(deltaPreview)msg.textContent=t('테스트 재전송 완료 · 실제 발송 없음','Simulated resend · no actual email sent');
   else{const r=await client.auth.resend({type:'signup',email,options:{emailRedirectTo:redirectURL}});if(r.error)throw r.error;msg.textContent=t('메일이 발송 가능한 상태이면 다시 전송됩니다.','If eligible, another confirmation email will be sent.');}
  }catch{msg.textContent=t('메일 재전송 실패. 잠시 후 다시 시도하세요.','Could not resend. Try again later.');}
  finally{resendAt=Date.now()+(deltaPreview?3000:60000);busy=false;countdown();}
 };
 function showCallbackError(){
  const p=new URLSearchParams(location.hash.slice(1)),q=new URLSearchParams(location.search);
  if(p.has('error')||q.has('error'))message(t('인증 링크가 만료되었거나 유효하지 않습니다. 이메일을 다시 입력하고 인증 메일을 재전송하세요.','The verification link has expired or is invalid. Re-enter your email and request a new email.'));
 }
 new MutationObserver(()=>{translate();if(!$('authVerifyPanel').hidden)countdown();}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
 translate();setMode(false);
 window.deltaSignupPolicy={passwordValid,validate,setMode,showVerification,hideVerification,showCallbackError,redirectURL,version:'2026-12-21-v2-draft'};
})();
