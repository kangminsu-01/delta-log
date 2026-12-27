/* 회원 이름/소속 — 구 데이터 보존, 입력 검증, 공통 표시. 이름을 자동 분리하지 않는다. */
window.deltaIdentity=(()=>{
 const keys=['familyKo','givenKo','familyEn','givenEn'];
 const clean=v=>String(v??'').normalize('NFC').trim().replace(/\s+/g,' ');
 const title=v=>clean(v).replace(/\p{L}+/gu,w=>{if(w===w.toUpperCase())w=w.toLowerCase();return w.charAt(0).toUpperCase()+w.slice(1);});
 const get=(o,k)=>clean(o?.[k]);
 function normalize(raw){return Object.fromEntries([...keys,'team'].map(k=>[k,k.endsWith('En')?title(raw?.[k]):clean(raw?.[k])]));}
 function complete(raw){return keys.every(k=>{const v=get(raw,k);return v.length>0&&v.length<=80&&(k.endsWith('Ko')?/\p{Script=Hangul}/u:/\p{Script=Latin}/u).test(v)&&!(k.endsWith('Ko')?/\p{Script=Latin}/u:/\p{Script=Hangul}/u).test(v);});}
 function display(id,ko){return ko?[id.familyKo,id.givenKo].join(''):[id.familyEn,id.givenEn].join(' ');}
 let member={};
 function setMember(m){member=m||{};}
 function current(p=profile,user=activeUser){const saved=p?.identity;const initial=user?.user_metadata?.deltaIdentity;return normalize(saved&&typeof saved==='object'?saved:initial&&typeof initial==='object'?initial:{team:p?.team??member.team??''});}
 function birthDate(p=profile,user=activeUser){return p?.birthDate||user?.user_metadata?.deltaBirthDate||'';}
 function birthInfo(value,day=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date())){
  if(typeof value!=='string'||!/^\d{4}\.\d{2}\.\d{2}$/.test(value))return null;
  const [year,month,date]=value.split('.').map(Number);
  const check=new Date(Date.UTC(year,month-1,date));
  if(year<1000||check.getUTCFullYear()!==year||check.getUTCMonth()!==month-1||check.getUTCDate()!==date)return null;
  const age=Number(day.slice(0,4))-year-Number(day.slice(5)<value.slice(5).replace('.','-'));
  return age>=14?{birthYear:year,age}:null;
 }
 function bindBirth(input){
  Object.assign(input,{type:'text',inputMode:'numeric',placeholder:'YYYY.MM.DD',maxLength:10,autocomplete:'bday'});
  input.addEventListener('input',()=>{
   const digits=input.value.replace(/\D/g,'').slice(0,8);
   const formatted=[digits.slice(0,4),digits.slice(4,6),digits.slice(6)].filter(Boolean).join('.');
   if(input.value!==formatted)input.value=formatted;
  },true);
 }
 function age(p=profile,user=activeUser){return birthInfo(birthDate(p,user))?.age??'';}
 function legacy(p=profile){return clean(p?.name||member.name||'');}
 function text(ko,en){return document.documentElement.lang==='ko'?ko:en;}
 function signup(){return normalize(Object.fromEntries([...keys,'team'].map(k=>[k,$(k==='team'?'memberTeam':'signup-'+k)?.value])));}
 function validateSignup(){const id=signup();return complete(id)&&id.team.length>0&&id.team.length<=100?id:null;}
 function initSignup(){const host=$('signupFields'),old=$('memberName')?.closest('label');if(!host||!old)return;
   old.hidden=true;const block=document.createElement('div');block.className='identity-name-fields';block.translate=false;
   for(const [heading,pairs] of [['한글 이름 / Korean name',[['성','familyKo'],['이름','givenKo']]],['영문 이름 / English name',[['Family name','familyEn'],['Given name','givenEn']]]]){
    const h=document.createElement('div');h.className='identity-caption';h.textContent=heading;block.append(h);
    const row=document.createElement('div');row.className='profile-editor-pair';for(const [label,k] of pairs){const l=document.createElement('label'),i=document.createElement('input');l.textContent=label;i.type='text';i.id='signup-'+k;i.maxLength=80;i.autocomplete=k.startsWith('family')?'family-name':'given-name';if(k.endsWith('En')){i.autocapitalize='words';i.addEventListener('blur',()=>i.value=title(i.value));}l.append(i);row.append(l);}block.append(row);
   }host.insertBefore(block,old);$('memberTeam').maxLength=100;
 }
 function badge(parent,kind){if(!parent)return;let b=parent.querySelector('.identity-warning-dot');if(b)return b;b=document.createElement(kind==='photo'?'button':'span');if(kind==='photo'){b.type='button';b.onclick=()=>window.deltaOpenIdentityEdit?.();}else b.setAttribute('aria-hidden','true');b.className='identity-warning-dot identity-'+kind;b.textContent='!';b.hidden=true;parent.classList.add('identity-badge-host');parent.append(b);return b;}
 function refresh(){if(!approved)return;const id=current(),ok=complete(id),ko=document.documentElement.lang==='ko';const name=ok?display(id,ko):legacy()||$('accountName').textContent||'Member';
   $('accountName').textContent=name;$('avatarFallback').textContent=Array.from(name)[0]?.toUpperCase()||'?';
   const team=id.team||(!Object.prototype.hasOwnProperty.call(profile||{},'identity')?clean(member.team):'');
   $('memberIdentity').textContent=[team,age()?text('만 '+age()+'세','Age '+age()):'',activeUser?.email||member.email||''].filter(Boolean).join(' · ');
   for(const [parent,kind] of [[document.querySelector('#accountBox .profile-photo-control'),'photo'],[$('homeProfile'),'home'],[document.querySelector('#nav .nav-button[data-page="profile"]'),'nav']]){
    const b=badge(parent,kind);if(!b)continue;b.hidden=ok&&!!age();const label=text('프로필 등록 필요','Complete profile');b.title=label;if(kind==='photo')b.setAttribute('aria-label',label);else parent.setAttribute('aria-label',ok?text('프로필','Profile'):text('프로필 — 이름 등록 필요','Profile — name registration required'));
   }
   let alert=$('identityRegistrationNotice');if(!alert){alert=document.createElement('button');alert.type='button';alert.id='identityRegistrationNotice';alert.className='secondary-button identity-notice';alert.onclick=()=>window.deltaOpenIdentityEdit?.();$('profileMenu392')?.after(alert);}
   alert.textContent=ok?text('생년월일 등록하기','Register date of birth'):text('한글·영문 이름과 생년월일 등록하기','Complete your name and birth date');alert.hidden=ok&&!!age();
 }
 function init(){initSignup();new MutationObserver(()=>refresh()).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});}
 return {keys,normalize,complete,display,current,birthDate,birthInfo,bindBirth,age,legacy,title,setMember,validateSignup,refresh,init};
})();
