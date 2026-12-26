// Reports contain only user-entered text and a fixed app/version/page identifier.
// Auth and row access are enforced by Supabase, not UI state.
(function(){
 'use strict';
 const VERSION=window.deltaLogVersion||'3.14.43';
 const local=(ko,en)=>document.documentElement.lang==='en'?en:ko;
 function node(tag,text,cls){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;}
 function button(text,fn){const b=node('button',text,'secondary-button');b.type='button';b.onclick=fn;return b;}
 function dialog(title){
  const d=node('dialog');d.className='delta-qa-dialog';d.style.cssText='box-sizing:border-box;width:min(94vw,540px);max-height:85dvh;overflow:auto;padding:20px;color:var(--text,#eee);background:var(--card,var(--bg,#202124));border:1px solid var(--border,#777);border-radius:16px';
  const h=node('h2',title);d.append(h);d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);return d;
 }
 const msg=()=>local('제보함에 연결하지 못했어. 로그인 및 서버 설정을 확인해 줘.','Report service unavailable. Check sign-in and server setup.');
 async function report(opts,idea=false){
  const d=dialog(idea?local('기능 제안','Suggest a feature'):local('오류 제보','Report an issue'));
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
  d.append(hint,screen,label,wanted,status,send,button(local('닫기','Close'),()=>d.close()));d.showModal();
 }
 async function inbox(opts){
  const d=dialog(local('오류 제보함 · 기능 제안','Issues and suggestions'));
  const list=node('div'),status=node('p');status.setAttribute('role','status');
  const refresh=button(local('새로고침','Refresh'),load);
  async function load(){
   list.replaceChildren();refresh.disabled=true;status.textContent=local('불러오는 중…','Loading…');
   try{
    const c=await opts.client();if(!c)throw Error('No client');
    const admin=await c.rpc('is_admin');if(admin.error||admin.data!==true)throw Error('Not admin');
    const r=await c.from('delta_qa_reports').select('id,app,page,version,category,message,actor,status,occurrences,last_seen_at').order('last_seen_at',{ascending:false}).limit(100);
    if(r.error)throw r.error;if(!d.open)return;
    status.textContent=r.data.length?'':local('등록된 제보가 없어.','No reports yet.');
    for(const row of r.data){
     const card=node('section',null,'card');card.style.cssText='margin:10px 0;padding:12px;border:1px solid var(--border,#777);border-radius:10px;overflow-wrap:anywhere';
     card.dataset.kind=row.category==='automated'?'auto':row.message.startsWith('[기능 제안]')?'idea':'issue';
     card.hidden=filter.value!=='all'&&card.dataset.kind!==filter.value;
     card.append(node('strong',row.app+' · '+row.page+' · '+row.version),
      node('p',row.actor+' · '+row.category+' · '+row.occurrences+'회 · '+new Date(row.last_seen_at).toLocaleString()),
      node('p',row.message,'qa-body'));
     const mark=button(row.status==='resolved'?local('다시 열기','Reopen'):local('해결 처리','Resolve'),async()=>{
      mark.disabled=true;try{const v=await c.rpc('delta_set_report_status',{p_id:row.id,p_status:row.status==='resolved'?'open':'resolved'});if(v.error||v.data!==true)throw Error('Failed');await load();}catch{status.textContent=msg();mark.disabled=false;}
     });card.append(node('p',row.status==='resolved'?local('해결됨','Resolved'):local('미해결','Open')),mark);list.append(card);
    }
   }catch{status.textContent=msg();list.replaceChildren();}finally{refresh.disabled=false;}
  }
  const filter=node('select');filter.setAttribute('aria-label',local('제보 종류','Report type'));
  for(const [val,ko,en] of [['all','전체','All'],['issue','오류 제보','Issues'],['idea','기능 제안','Suggestions'],['auto','자동 검사','Automated']]){const o=node('option',local(ko,en));o.value=val;filter.append(o);}
  filter.onchange=()=>{for(const row of list.children)row.hidden=filter.value!=='all'&&row.dataset.kind!==filter.value;};
  d.append(filter,refresh,status,list,button(local('닫기','Close'),()=>d.close()));d.showModal();await load();
 }
 function mount(opts){
  const make=(parent,ko,en,fn)=>{
   if(!parent)return;const b=button(local(ko,en),fn);b.setAttribute('aria-label',b.textContent);b.dataset.noPageSwipe='';parent.append(b);
   new MutationObserver(()=>{b.textContent=local(ko,en);b.setAttribute('aria-label',b.textContent);}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  };
  if(opts.app==='LOG'){
   const group=node('div',null,'settings-group-box315 feedback43');
   (document.getElementById('settingsCategoryList314')||opts.reportMount).append(group);
   make(group,'오류 제보','Report an issue',()=>report(opts));
   make(group,'기능 제안','Suggest a feature',()=>report(opts,true));
  }else make(opts.reportMount,'오류 제보','Report an issue',()=>report(opts));
  make(opts.adminMount,'오류 제보함 · 기능 제안','Issues and suggestions',()=>inbox(opts));
  // Destroy any visible report content as soon as the LOG account loses authorization.
  if(opts.adminMount)new MutationObserver(()=>{if(opts.adminMount.hidden)document.querySelectorAll('.delta-qa-dialog[open]').forEach(d=>d.close());}).observe(opts.adminMount,{attributes:true,attributeFilter:['hidden']});
 }
 window.deltaQaReports={mount};
})();
