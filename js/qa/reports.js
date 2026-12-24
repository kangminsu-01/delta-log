// Reports contain only user-entered text and a fixed app/version/page identifier.
// Auth and row access are enforced by Supabase, not UI state.
(function(){
 'use strict';
 const VERSION='3.14.42';
 const local=(ko,en)=>document.documentElement.lang==='en'?en:ko;
 function node(tag,text,cls){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;}
 function button(text,fn){const b=node('button',text,'secondary-button');b.type='button';b.onclick=fn;return b;}
 function dialog(title){
  const d=node('dialog');d.className='delta-qa-dialog';d.style.cssText='box-sizing:border-box;width:min(94vw,540px);max-height:85dvh;overflow:auto;padding:20px;color:var(--text,#eee);background:var(--card,var(--bg,#202124));border:1px solid var(--border,#777);border-radius:16px';
  const h=node('h2',title);d.append(h);d.addEventListener('close',()=>d.remove(),{once:true});document.body.append(d);return d;
 }
 const msg=()=>local('제보함에 연결하지 못했어. 로그인 및 서버 설정을 확인해 줘.','Report service unavailable. Check sign-in and server setup.');
 async function report(opts){
  const d=dialog(local('오류 제보','Report an issue'));
  const hint=node('p',local('발생한 오류와 재현 방법을 적어 줘. 비밀번호, 개인 기록, 인증 정보는 넣지 마.','Describe the issue and how to reproduce it. Do not include passwords, private records, or credentials.'));
  const label=node('label',local('오류 내용','Issue details'));
  const area=node('textarea');area.rows=5;area.maxLength=1600;area.required=true;area.style.cssText='display:block;width:100%;box-sizing:border-box;margin:8px 0;';label.append(area);
  const status=node('p');status.setAttribute('role','status');
  const send=button(local('제보하기','Send report'),async()=>{
   const message=area.value.trim();if(message.length<5){status.textContent=local('5자 이상 입력해 줘.','Enter at least 5 characters.');return;}
   send.disabled=true;status.textContent=local('전송 중…','Sending…');
   try{
    const c=await opts.client();if(!c)throw Error('No session');
    const {data,error}=await c.rpc('delta_submit_error',{p_app:opts.app,p_page:opts.page(),p_version:VERSION,p_category:'manual',p_message:message});
    if(error||!data)throw Error('Report failed');
    status.textContent=local('관리자에게 제보했어.','Report sent to the administrator.');area.value='';send.remove();
   }catch{status.textContent=msg();send.disabled=false;}
  });
  d.append(hint,label,status,send,button(local('닫기','Close'),()=>d.close()));d.showModal();
 }
 async function inbox(opts){
  const d=dialog(local('오류 제보함','Issue reports'));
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
     card.append(node('strong',row.app+' · '+row.page+' · '+row.version),
      node('p',row.actor+' · '+row.category+' · '+row.occurrences+'회 · '+new Date(row.last_seen_at).toLocaleString()),
      node('p',row.message));
     const mark=button(row.status==='resolved'?local('다시 열기','Reopen'):local('해결 처리','Resolve'),async()=>{
      mark.disabled=true;try{const v=await c.rpc('delta_set_report_status',{p_id:row.id,p_status:row.status==='resolved'?'open':'resolved'});if(v.error||v.data!==true)throw Error('Failed');await load();}catch{status.textContent=msg();mark.disabled=false;}
     });card.append(node('p',row.status==='resolved'?local('해결됨','Resolved'):local('미해결','Open')),mark);list.append(card);
    }
   }catch{status.textContent=msg();list.replaceChildren();}finally{refresh.disabled=false;}
  }
  d.append(refresh,status,list,button(local('닫기','Close'),()=>d.close()));d.showModal();await load();
 }
 function mount(opts){
  const make=(parent,ko,en,fn)=>{
   if(!parent)return;const b=button(local(ko,en),fn);b.dataset.noPageSwipe='';parent.append(b);
   new MutationObserver(()=>{b.textContent=local(ko,en);}).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  };
  make(opts.reportMount,'오류 제보','Report an issue',()=>report(opts));
  make(opts.adminMount,'오류 제보함','Issue reports',()=>inbox(opts));
  // Destroy any visible report content as soon as the LOG account loses authorization.
  if(opts.adminMount)new MutationObserver(()=>{if(opts.adminMount.hidden)document.querySelectorAll('.delta-qa-dialog[open]').forEach(d=>d.close());}).observe(opts.adminMount,{attributes:true,attributeFilter:['hidden']});
 }
 window.deltaQaReports={mount};
})();
