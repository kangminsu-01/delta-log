// 개인정보 처리방침: 운영 배포 전 확인이 필요한 사실은 검토용으로 명시한다.
(function(){
 const t=(ko,en)=>dlText(ko,en);
 const sections=[
 {title:['개인정보 처리 목적','Purposes of processing'],p:[
 ['DELTA LOG는 회원 확인, 이메일 인증 및 보안 유지, 운동일지의 저장·조회·통계·기기 간 동기화, 문의 및 오류 대응을 위해 개인정보를 처리합니다.','DELTA LOG processes personal information for account identification, email verification, security, workout storage, viewing, statistics and device sync, and support and troubleshooting.']]},
 {title:['처리하는 개인정보 항목 및 수집 방법','Information collected and collection methods'],p:[
 ['가입 및 프로필 입력, 운동 기록 작성, 서비스 이용 과정에서 아래 정보를 처리합니다. 선택 입력은 필수 가입 조건이 아닙니다.','The information below is collected during registration, profile editing, workout logging and use of the service. Optional entries are not required to register.']],table:{
 headers:[['구분','Category'],['처리 항목','Information'],['이용 목적','Purpose']],
 rows:[
 [['회원가입 (필수)','Registration (required)'],['이메일, 한글·영문 성·이름, 소속, 만 14세 이상 확인, 동의 정보, 인증 비밀번호','Email, Korean/English family and given names, affiliation, age declaration, consent and authentication password'],['회원 식별·인증','Identification and authentication']],
 [['프로필 (선택)','Profile (optional)'],['사진, 성별, 신장, 체중','Photo, gender, height, weight'],['프로필 및 기록 관리','Profile and records']],
 [['훈련 기록 (선택)','Training (optional)'],['운동·대회 기록, 장소, 시도 및 메모, 수면 시간·점수, 신체 기록','Workout and competition records, venue, attempts and notes, sleep duration/score, physical records'],['기록·통계·동기화','Logging, statistics and sync']],
 [['현재 위치 날씨 (선택)','Local weather (optional)'],['기기 위치 권한으로 조회한 현재 좌표','Current coordinates obtained through device location permission'],['날씨와 지역명 조회','Weather and locality lookup']],
 [['이용 과정','Service use'],['인증 세션 및 서비스 접속 로그 등','Authentication session and service access logs'],['보안·장애 대응','Security and troubleshooting']]
 ]},after:[
 ['비밀번호는 인증 시스템에서 처리합니다. 건강 관련 정보가 법령상 민감정보에 해당하는 경우에는 별도 동의 등 적법한 처리 근거가 필요하며, 운영 전 수집 흐름을 확인합니다.','Passwords are handled by the authentication system. Where health-related information qualifies as sensitive information, a valid basis such as separate consent is needed. The collection flow will be reviewed before publication.']]},
 {title:['개인정보 처리 및 보유 기간','Retention periods'],p:[
 ['회원 정보 및 일반 훈련 기록은 계정 유지 기간 동안 보유하는 것을 기본으로 합니다. 탈퇴 또는 처리 목적 달성 시 필요한 정보는 파기합니다. 법령상 보존 의무가 있는 정보는 해당 근거와 기간에 따라 분리 보관할 수 있습니다.','Member information and ordinary workout records are generally retained while the account exists. Information is deleted once its purpose is fulfilled or the account is closed. Records required by law may be retained separately under the applicable basis and period.'],
 ['검토 사항: 운영 서버의 백업, 로그 및 인증 서비스 보존 기간과 법정 보존 대상은 실제 설정을 확인한 뒤 명시합니다.','Pending review: actual backup, log and authentication retention periods and any required statutory retention will be specified after checking production settings.']]},
 {title:['개인정보의 제3자 제공','Disclosure to third parties'],p:[
 ['서비스 제공업체의 위탁 처리와 제3자 제공을 구분합니다. 법령에 근거하거나 필요한 동의를 받은 경우 외에는 임의로 개인정보를 제3자에게 제공하지 않는 것을 운영 원칙으로 합니다. 실제 제공 여부와 대상은 운영 전 확인합니다.','Processing by service providers is distinguished from disclosure to third parties. Personal information is not intended to be disclosed without a legal basis or necessary consent. Actual disclosures and recipients must be verified before publication.']]},
 {title:['개인정보 처리 위탁 및 국외 이전','Service providers and international transfers'],p:[
 ['현재 사용 중인 서비스는 다음과 같습니다. 각 업체의 위탁 범위와 실제 처리 위치는 계약 및 프로젝트 설정을 기준으로 확인합니다.','The following services are currently used. Processing scope and actual locations must be confirmed from contracts and project settings.']],table:{
 headers:[['서비스','Provider'],['처리 업무','Processing function']],
 rows:[
 [['Supabase','Supabase'],['회원 인증, 데이터베이스·동기화','Authentication, database and synchronization']],
 [['Resend','Resend'],['회원 인증 및 계정 관련 메일 발송','Verification and account email delivery']],
 [['GitHub Pages','GitHub Pages'],['웹 앱 호스팅','Web app hosting']],
 [['Open-Meteo','Open-Meteo'],['현재 위치 날씨 조회','Current weather lookup']],
 [['BigDataCloud','BigDataCloud'],['현재 좌표의 지역명 조회','Locality lookup for current coordinates']]
 ]},after:[
 ['국외 이전이 있는 경우 이전 국가, 업체 및 연락처, 이전 항목·시기·방법, 목적 및 보유 기간, 이전 근거와 거부 방법 및 효과를 운영 전 확인하여 공개합니다. 현재는 세부 항목이 확정되지 않은 검토 초안입니다.','If international transfers occur, countries, recipients and contact details, items, timing/method, purpose and retention, legal basis and refusal procedures/effects will be verified and disclosed before publication. Those details remain pending in this draft.']]},
 {title:['개인정보의 파기 절차 및 방법','Deletion procedures and methods'],p:[
 ['회원탈퇴 또는 삭제 요청을 접수하면 본인을 확인하고 삭제 대상 정보를 처리합니다. 운영 서버의 계정 및 연결 기록 삭제가 완료되었는지 확인합니다. 전자 기록은 복구할 수 없도록 삭제하는 것을 원칙으로 하며, 법령상 보관할 정보와 서버 백업은 실제 보존 정책에 따릅니다.','After an account closure or deletion request, identity is verified and eligible records are processed. Deletion of the account and associated records is confirmed on the production service. Electronic records are intended to be deleted irreversibly, subject to legal retention and server backup policies.'],
 ['내보낸 백업 파일 및 다른 기기에 남은 사본은 사용자가 관리합니다. 미리보기에서는 실제 삭제가 일어나지 않습니다.','Users manage exported backups and copies on other devices. No real deletion takes place in the preview.']]},
 {title:['이용자 권리와 행사 방법','User rights and how to exercise them'],p:[
 ['사용자는 개인정보 열람, 정정, 삭제, 처리정지 및 동의 철회를 요청할 수 있습니다. 앱의 프로필 수정, 데이터 내보내기 및 계정 관리 기능 또는 아래 문의 이메일을 이용하세요. 본인 확인이 필요한 경우 필요한 범위에서 확인합니다.','Users may request access, correction, deletion, restriction and withdrawal of consent. Use profile editing, data export and account settings, or the contact email below. Identity may be verified where needed.']]},
 {title:['아동의 개인정보 보호','Children’s privacy'],p:[
 ['법정대리인 동의 절차를 운영하기 전까지 만 14세 미만의 회원가입은 지원하지 않습니다. 해당 아동의 개인정보가 확인되면 문의를 통해 필요한 조치를 취합니다.','Registration is not supported for children under 14 until a guardian-consent process is available. If such a child’s information is identified, contact us for appropriate action.']]},
 {title:['자동 저장 정보 및 기기 내 저장소','Automatic information and device storage'],p:[
 ['로그인 유지 설정과 오프라인 기능을 위해 인증 세션, 설정 및 기록 사본을 브라우저 저장소에 저장할 수 있습니다. 설정에서 로그인 유지 여부를 변경할 수 있으며, 브라우저 저장소 삭제 시 동기화되지 않은 기록과 로그인 세션이 사라질 수 있습니다.','Authentication sessions, settings and record copies may be stored in browser storage for persistent login and offline access. You can change the sign-in setting. Clearing browser storage may remove unsynced records and the session.']]},
 {title:['개인정보 안전성 확보 조치','Safeguards'],p:[
 ['계정별 접근 제어, 인증 서비스 및 HTTPS를 사용합니다. 운영 시에는 필요한 권한만 부여하고 보안 설정을 점검합니다. 사용자는 비밀번호, 인증 메일 및 내보낸 백업 파일을 안전하게 관리해야 합니다.','Account-based access control, authentication services and HTTPS are used. Operational access should be limited and security settings reviewed. Users should protect passwords, verification emails and exported backups.']]},
 {title:['개인정보 문의 및 권리 구제','Privacy contact and remedies'],p:[
 ['개인정보와 관련한 문의 또는 권리 행사 요청은 DELTA LOG 운영자에게 접수할 수 있습니다.','Contact the DELTA LOG operator for privacy inquiries or rights requests.']],contact:true},
 {title:['개인정보 처리방침 변경','Changes to this policy'],p:[
 ['내용이 바뀌면 앱 내에서 변경 내용과 적용일을 안내합니다. 본 문서는 미리보기용이며 운영 적용일, 운영자 정보 및 보존·위탁·국외 이전 세부사항을 확정한 뒤 게시합니다.','Changes and their effective date will be announced in the app. This document is a preview draft. The effective date, operator details, retention, processor arrangements and international transfer details must be finalized before publication.']]}
 ];
 function element(tag,txt,cls){const e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e;}
 function render(dialog){
  dialog.replaceChildren();
  dialog.setAttribute('aria-labelledby','privacyDocumentTitle');
  const head=element('header',null,'privacy-document-head'),h=element('h2',t('개인정보 처리방침','Privacy Policy'));h.id='privacyDocumentTitle';
  const close=element('button','×','privacy-document-close');close.type='button';close.setAttribute('aria-label',t('닫기','Close'));close.onclick=()=>dialog.close();head.append(h,close);
  const article=element('article',null,'privacy-document-body');
  article.append(element('p',t('DELTA LOG · 개정 초안 2026.12.21 (시행일 미정)','DELTA LOG · Draft revision 2026.12.21 (effective date pending)'),'account-muted'));
  article.append(element('p',t('DELTA LOG는 이용자의 개인정보가 처리되는 방식과 개인정보에 관한 권리를 안내하기 위해 다음의 처리방침을 마련합니다.','This policy explains how DELTA LOG processes your personal information and how you can exercise your privacy rights.')));
  sections.forEach((s,i)=>{
   const sec=element('section',null,'privacy-clause');sec.append(element('h3',t('제'+(i+1)+'조. '+s.title[0],(i+1)+'. '+s.title[1])));
   for(const p of s.p??[])sec.append(element('p',t(...p)));
   if(s.table){
    const wrap=element('div',null,'privacy-table-wrap'),table=element('table',null,'privacy-table'),thead=element('thead'),tr=element('tr'),tbody=element('tbody');
    s.table.headers.forEach(x=>{const th=element('th',t(...x));th.setAttribute('scope','col');tr.append(th);});thead.append(tr);
    for(const r of s.table.rows){const row=element('tr');r.forEach((x,j)=>{const cell=element(j===0?'th':'td',t(...x));if(j===0)cell.setAttribute('scope','row');row.append(cell);});tbody.append(row);}
    table.append(thead,tbody);wrap.append(table);sec.append(wrap);
   }
   for(const p of s.after??[])sec.append(element('p',t(...p)));
   if(s.contact){const p=element('p',t('문의 이메일: ','Contact email: ')),mail=element('a','kangplayer2@naver.com');mail.href='mailto:kangplayer2@naver.com';p.append(mail);sec.append(p);}
   article.append(sec);
  });
  const end=element('button',t('닫기','Close'),'primary');end.type='button';end.onclick=()=>dialog.close();article.append(end);
  dialog.append(head,article);
 }
 window.deltaPrivacyDocument={render,sections};
})();
