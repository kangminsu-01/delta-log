// Reports contain only user-entered text and a fixed app/version/page identifier.
// Auth and row access are enforced by Supabase, not UI state.
(function(){
 'use strict';
 const VERSION=window.deltaLogVersion||'3.15.12';
 const local=(ko,en)=>document.documentElement.lang==='en'?en:ko;
 function node(tag,text,cls){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;}
 function button(text,fn){const b=node('button',text,'secondary-button');b.type='button';b.onclick=fn;return b;}
 function page(title){
  const main=document.querySelector('main');
  document.title=title+' · DELTA LOG';
  const heading=node('header'),back=button(local('뒤로','Back'),()=>{
   if(window.opener||window.name==='delta-inbox'){window.close();if(window.closed)return;}
   if(document.referrer&&new URL(document.referrer).origin===location.origin&&history.length>1)history.back();
   else location.replace(new URLSearchParams(location.search).get('app')==='HUB'?'/hub/':'/');
  });
  heading.append(back,node('h1',title));main.replaceChildren(heading);
  return main;
 }
 const msg=()=>local('제보함에 연결하지 못했어. 로그인 및 서버 설정을 확인해 줘.','Report service unavailable. Check sign-in and server setup.');
 async function report(opts,idea=false){
  const d=page(idea?local('기능 제안','Suggest a feature'):local('오류 제보','Report an issue'));
  const hint=node('p',idea?local('어떤 상황에서 어떤 기능이 필요했는지 알려줘. 개인정보는 빼줘.','Describe the situation and what would help. Omit personal information.'):local('발생한 오류와 재현 방법을 적어 줘. 비밀번호, 개인 기록, 인증 정보는 넣지 마.','Describe the issue and how to reproduce it. Do not include passwords, private records, or credentials.'));
  const label=node('label',idea?local('제안 내용','Suggestion'):local('재현 순서와 실제 증상','Steps and symptoms'));
  const where=node('input');where.maxLength=60;where.placeholder=local('예) 훈련 추가 → 스프린트','e.g. Add workout → Sprint');
  const screen=node('label',local('관련 화면','Screen'));screen.append(where);
  const expected=node('textarea');expected.rows=2;expected.maxLength=300;
  const wanted=node('label',idea?local('기대하는 효과','How this helps'):local('예상했던 결과','Expected result'));wanted.append(expected);
  const area=node('textarea');area.rows=5;area.maxLength=1150;area.placeholder=idea?local('어떤 기능을 추가하면 좋을까?','What would you add?'):local('어떤 버튼을 눌렀고 화면에 무엇이 나타났어?','What did you tap and what happened?');area.required=true;area.style.cssText='display:block;width:100%;box-sizing:border-box;margin:8px 0;';label.append(area);
  const status=node('p');status.setAttribute('role','status');
  const send=button(idea?local('제안 보내기','Send suggestion'):local('제보하기','Send report'),async()=>{
   const body=area.value.trim();if(body.length<5){status.textContent=local('5자 이상 입력해 줘.','Enter at least 5 characters.');return;}
   const message=[idea?'[기능 제안]':'[오류 제보]',where.value.trim()&&'화면 · '+where.value.trim(),body,expected.value.trim()&&(idea?'기대 효과 · ':'예상 결과 · ')+expected.value.trim()].filter(Boolean).join('\n');
   send.disabled=true;status.textContent=local('전송 중…','Sending…');
   try{
    const c=await opts.client();if(!c)throw Error('No session');
    const {data,error}=await c.rpc('delta_submit_error',{p_app:opts.app,p_page:opts.page(),p_version:VERSION,p_category:'manual',p_message:message});
    if(error||!data)throw Error('Report failed');
    status.textContent=idea?local('관리자에게 제안을 보냈어.','Suggestion sent.'):local('관리자에게 제보했어.','Report sent to the administrator.');screen.remove();label.remove();wanted.remove();hint.remove();send.remove();
   }catch{status.textContent=msg();send.disabled=false;}
  });
  send.classList.add('primary');d.append(hint,screen,label,wanted,status,send);
 }
 function groupReports(rows){
  const groups=new Map();
  for(const item of rows){
   const auto=item.category==='automated';
   const key=JSON.stringify([item.app,item.version,item.status,item.category,
    auto?'':item.page,auto?item.message.replace(/^QA (speed|sync|longtime|onboarding): /,'').replace(/\n검사 코드 · .*$/,''):item.message]);
   if(!groups.has(key))groups.set(key,{...item,items:[],occurrences:0});
   const group=groups.get(key);
   group.items.push(item);
   group.occurrences+=item.occurrences;
  }
  return [...groups.values()];
 }
 function severity(row){
  if(row.message.startsWith('[TEST]')||row.message.startsWith('[기능 제안]'))return null;
  if(/데이터 유실|기록이 사라|로그인 불가|저장 불가|data loss|cannot log in/i.test(row.message))return 2;
  return row.occurrences>1||/실패|failed|timeout|동기화|저장|오류/i.test(row.message)?1:0;
 }
 async function inbox(opts){
  const d=page(local('오류 제보함 · 기능 제안','Issues and suggestions'));
  const list=node('div'),status=node('p');status.setAttribute('role','status');
  const refresh=button(local('새로고침','Refresh'),load);
  async function load(){
   list.replaceChildren();refresh.disabled=true;status.textContent=local('불러오는 중…','Loading…');
   try{
    const c=await opts.client();if(!c)throw Error('No client');
    const admin=await c.rpc('is_admin');if(admin.error||admin.data!==true)throw Error('Not admin');
    const fields='id,app,page,version,category,message,actor,status,occurrences,last_seen_at';
    const query=cols=>c.from('delta_qa_reports').select(cols).order('last_seen_at',{ascending:false}).limit(100);
    let r=await query(fields+',resolution_history');
    const legacy=r.error?.code==='42703';
    if(legacy)r=await query(fields);
    if(r.error)throw r.error;if(!d.isConnected||!d.contains(list))return;
    status.textContent=r.data.length?'':local('등록된 제보가 없어.','No reports yet.');
    if(legacy)status.textContent=local('처리 내역 저장 기능을 준비 중이야. 지금은 조회만 가능해.','Read only until the history update is installed.');
    for(const row of groupReports(r.data)){
     const card=node('section',null,'card');card.style.cssText='margin:10px 0;padding:12px;border:1px solid var(--border,#777);border-radius:10px;overflow-wrap:anywhere';
     card.dataset.kind=row.category==='automated'?'auto':row.message.startsWith('[기능 제안]')?'idea':'issue';
     card.hidden=filter.value!=='all'&&card.dataset.kind!==filter.value;
     const auto=card.dataset.kind==='auto';
     const names={qa_speed:'여자 성인 · 스피드 훈련',qa_longtime:'남자 청소년 · 장기 기록',qa_sync:'남자 성인 · 동기화',qa_onboarding:'여자 청소년 · 첫 사용',qa_probe:'제보 수신 점검'};
     const app=row.app==='LOG'?'델타로그':row.app==='HUB'?'델타허브':row.app;
     const title=[...new Set(row.items.map(x=>auto&&Object.hasOwn(names,x.page)?names[x.page]:x.page))].join(' · ');
     const level=severity(row);
     if(level!==null){
      const badge=node('strong',local(['경미','주의','긴급'][level],['Low','Warning','Urgent'][level]));
      badge.style.cssText='display:inline-block;margin:0 8px 6px 0;padding:3px 8px;border-radius:8px;font-size:12px;background:'+['#8090aa33','#ffa60038','#f4433638'][level];
      badge.title=local('내용과 발생 횟수에 따른 자동 분류','Estimated from text and frequency');card.append(badge);
     }
     const kind=auto?'자동 점검':card.dataset.kind==='idea'?'기능 제안':'직접 제보';
     const old=auto && row.message.includes('daily simulation or sync failed (TimeoutError)');
     const explanation='훈련 입력 또는 동기화 중 대기 시간이 초과됐어. 이전 버전 제보에는 중단된 버튼이 기록되지 않았어.\n확인 방법 · 기존 기록이 로드된 뒤 수면 입력과 풀루트 선택을 진행해. 저장 후 다른 브라우저에서 같은 날짜의 기록을 확인해. 이미 있으면 다시 저장하지 마.';
     const body=node('p',local(old?explanation:row.message,row.message),'qa-body');
     body.style.whiteSpace='pre-line';
     card.append(node('strong',local(app+' · '+title,row.app+' · '+row.page)),
      node('p',local(kind+' · '+row.occurrences+'회',row.category+' · '+row.occurrences)+' · v'+row.version+' · '+new Date(row.last_seen_at).toLocaleString()),body);
     if(auto){
      const details=node('details');
      details.append(node('summary',local('기술 정보','Technical details')));
      for(const x of row.items)details.append(node('p',[x.app,x.page,x.actor,'×'+x.occurrences,x.message].join(' · ')));
      card.append(details);
     }
     const history=new Map();
     for(const x of row.items)for(const event of x.resolution_history||[])history.set(JSON.stringify(event),event);
     if(history.size){
      const log=node('details');log.append(node('summary',local('처리 내역','Review history')));
      for(const event of [...history.values()].sort((a,b)=>b.at.localeCompare(a.at))){
       const label=event.status==='resolved'?local('해결','Resolved'):local('재검토','Reopened');
       log.append(node('p',label+' · '+new Date(event.at).toLocaleString()),node('p',event.note));
      }
      card.append(log);
     }
     const reopen=row.status==='resolved';
     const note=node('textarea');note.maxLength=500;note.rows=3;note.style.width='100%';
     note.placeholder=reopen?local('다시 여는 이유','Reason for reopening'):local('수정한 내용과 확인 결과','What changed and how you verified it');
     note.setAttribute('aria-label',note.placeholder);
     const editor=node('div');editor.hidden=true;
     const mark=button(reopen?local('다시 열기','Reopen'):local('해결 처리','Resolve'),()=>{
      editor.hidden=!editor.hidden;if(!editor.hidden)note.focus();
     });
     if(legacy)mark.disabled=true;
     const feedback=node('p');feedback.setAttribute('role','status');
     const save=button(local('내역 저장','Save review'),async()=>{
      if(!note.value.trim()){feedback.textContent=note.placeholder;note.focus();return}
      save.disabled=mark.disabled=true;
      try{
       const v=await c.rpc('delta_review_reports',{p_ids:row.items.map(x=>x.id),p_seen:row.items.map(x=>x.last_seen_at),p_status:reopen?'open':'resolved',p_note:note.value.trim()});
       if(v.error||v.data!==true)throw Error('Failed');
       await load();
      }catch{feedback.textContent=local('저장 실패. 새 제보가 있는지 새로고침해 확인해 줘.','Save failed. Refresh to check for changes.');save.disabled=mark.disabled=false;}
     });
     editor.append(node('p',local('묶인 제보 '+row.items.length+'건에 함께 적용돼. 개인정보는 적지 마.','Applies to '+row.items.length+' reports. Avoid personal data.')),note,feedback,save);
     card.append(node('p',reopen?local('해결됨','Resolved'):local('미해결','Open')),mark,editor);list.append(card);
    }
   }catch{status.textContent=msg();list.replaceChildren();}finally{refresh.disabled=false;}
  }
  const filter=node('select');filter.setAttribute('aria-label',local('제보 종류','Report type'));
  for(const [val,ko,en] of [['all','전체','All'],['issue','오류 제보','Issues'],['idea','기능 제안','Suggestions'],['auto','자동 검사','Automated']]){const o=node('option',local(ko,en));o.value=val;filter.append(o);}
  filter.onchange=()=>{for(const row of list.children)row.hidden=filter.value!=='all'&&row.dataset.kind!==filter.value;};
  d.append(filter,refresh,status,list);await load();
 }
 function mount(opts){
  function navigate(type){
   const url=new URL('/feedback/',location.origin);
   url.searchParams.set('type',type);url.searchParams.set('app',opts.app);
   url.searchParams.set('page',opts.page());
   if(type==='inbox'&&window.open(url.href,'delta-inbox'))return;
   location.assign(url.href);
  }
  const make=(parent,ko,en,fn)=>{
   if(!parent)return;const b=button(local(ko,en),fn);b.setAttribute('aria-label',b.textContent);b.dataset.noPageSwipe='';parent.append(b);
   new MutationObserver(()=>{b.textContent=local(ko,en);b.setAttribute('aria-label',b.textContent);}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  };
  if(opts.app==='LOG'){
   const group=node('div',null,'settings-group-box315 feedback43');
   (document.getElementById('settingsCategoryList314')||opts.reportMount).append(group);
   make(group,'오류 제보','Report an issue',()=>navigate('issue'));
   make(group,'기능 제안','Suggest a feature',()=>navigate('idea'));
  }else make(opts.reportMount,'오류 제보','Report an issue',()=>navigate('issue'));
  make(opts.adminMount,'오류 제보함 · 기능 제안','Issues and suggestions',()=>navigate('inbox'));
 }
 function openPage(){
  const params=new URLSearchParams(location.search),type=params.get('type');
  const app=params.get('app')==='HUB'?'HUB':'LOG';
  const source=params.get('page')||'';
  let clientPromise;
  const opts={app,page:()=>/^[A-Za-z0-9_-]{1,48}$/.test(source)?source:'unknown',
   async client(){
    const c=await (clientPromise??=connect());
    if(!c)clientPromise=null;
    return c;
   }};
  async function connect(){
    if(!window.supabase||!navigator.onLine)return null;
    const storage=localStorage.getItem('deltaStaySignedIn')==='0'?sessionStorage:localStorage;
    const config=window.deltaSupabaseConfig;
    const c=window.supabase.createClient(config.url,config.publishableKey,
     {auth:{storage,autoRefreshToken:false,detectSessionInUrl:false,persistSession:true}});
    const {data,error}=await c.auth.getSession();
    if(error||!data.session)return null;
    c.auth.onAuthStateChange((event)=>{
     if(event==='SIGNED_OUT')document.querySelector('main').replaceChildren(node('p',msg()));
    });
    return c;
  }
  if(type==='inbox'){
   window.opener=null;
   window.addEventListener('pagehide',()=>document.querySelector('main').replaceChildren());
   window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
   inbox(opts);
  }else report(opts,type==='idea');
 }
 window.deltaQaReports={mount,openPage};
})();
