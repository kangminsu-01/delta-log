const regions='서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주 미확인'.split(' ');
let teamKind='all',teamRegion='',teamSearch='',teamEdit=false,teamAccess=false,teamMap=new Map(),teamHistory=[],teamSelected=new Set(),teamRows=[];
const teamRegionOf=r=>regions.includes(r.region)?r.region:
 r.region==='충주'?'충북':
 '김해 창원 진주 거제 통영 사천'.split(' ').includes(r.region)?'경남':
 '경산 경주 구미 상주 김천 안동 포항 문경 영천'.split(' ').includes(r.region)?'경북':
 '원주 평창 강릉 영월 화천'.split(' ').includes(r.region)?'강원':'미확인';
// Directory labels only. Retain the source key for administrator edits and exports.
const directoryLabels=new Map([
 ['부산|부산빌라알파인','부산빌라알파인클럽'],
 ['충북|충주시 스포츠클럽','충주시스포츠클럽'],
 ['충북|타기클라이밍','타기클라이밍센터'],
 ['충북|타기클라이밍 센터','타기클라이밍센터'],
 ['충북|청주타기클라이밍센터','타기클라이밍센터'],
 ['경기|MOVE ON클라이밍','MOVE ON 클라이밍'],
 ['경기|MOVE ON 클라이밍팀','MOVE ON 클라이밍'],
 ['경기|더 클라임','더클라임']
]);
function setupTeams(){
 teamRows=[];
 for(const r of results){
  if(international(ev(r.event)))continue;
  const raw=(r.team||'').trim();
  if(!raw||raw===r.region||regions.includes(raw)||/^(개인|무소속|미상|학교밖청소년|없음|—|-|미등록)$/.test(raw))continue;
  const region=r.schoolRegion||teamRegionOf(r);
  teamRows.push({r,region,raw,originalRegion:r.region,key:JSON.stringify([region,raw])});
 }
 // Infer only from the same athlete and team, never from the competition venue.
 const keyFor=x=>JSON.stringify([x.r.athlete,x.raw.replace(/\s/g,'').toLowerCase().replace(/^moveon클라이밍팀$/,'moveon클라이밍')]);
 const known=new Map();
 for(const x of teamRows){
  if(x.region==='미확인')continue;
  const key=keyFor(x);
  if(!known.has(key))known.set(key,new Set());
  known.get(key).add(x.region);
 }
 for(const x of teamRows){
  let region=x.region;
  if(region==='미확인'){
   const candidates=known.get(keyFor(x));
   if(candidates?.size===1)region=[...candidates][0];
   // KAF 37th national championships, men's lead results. Team region only.
   else if(x.raw==='손상원클라이밍짐'&&x.r.event==='gg-kaf-2022-president-trials')region='경기';
  }
  x.directory={region,display:directoryLabels.get(region+'|'+x.raw)||x.raw};
 }
}
function teamValue(key,map=teamMap){
 const [region,display]=JSON.parse(key);
 return map.get(key)||{region,display};
}
// Preserve source labels for competition records while resolving the directory entry for profiles.
const affiliationDirectory=new WeakMap();
function directoryTeamFor(row){return affiliationDirectory.get(row)}
function syncTeams(){
 for(const x of teamRows){
  const v=teamValue(x.key);
  affiliationDirectory.set(x.r,teamMap.get(x.key)||x.directory);
  x.r.team=v.display;
  x.r.region=v.region===x.region?x.originalRegion:v.region;
 }
}
function teamChanges(keys,name,target){
 const next=new Map(teamMap);
 for(const k of keys){
  const prior=teamMap.get(k)||teamRows.find(x=>x.key===k)?.directory||teamValue(k),[region,original]=JSON.parse(k);
  const v={region:target||prior.region,display:name.trim()||prior.display};
  if(!regions.includes(v.region)||v.display.length>70)throw Error();
  if(region===v.region&&original===v.display)next.delete(k);else next.set(k,v);
 }
 return next;
}
function exportTeams(){
 return {version:2,aliases:[...teamMap].map(([k,v])=>{const [region,original]=JSON.parse(k);return {region,original,display:v.display,targetRegion:v.region}})};
}
function parseTeams(data){
 if(![1,2].includes(data.version)||!Array.isArray(data.aliases))throw Error();
 const next=new Map();
 for(const x of data.aliases){
  const key=JSON.stringify([x.region,x.original]),region=data.version===1?x.region:x.targetRegion;
  if(!regions.includes(region)||next.has(key)||!teamRows.some(v=>v.key===key)||typeof x.display!=='string'||!x.display.trim()||x.display.length>70)throw Error();
  next.set(key,{region,display:x.display.trim()});
 }
 return next;
}
function teamGroups(){
 const groups=new Map();
 for(const x of teamRows){
  const {display:name,region}=teamMap.get(x.key)||x.directory,key=JSON.stringify([region,name]);
  if(!groups.has(key))groups.set(key,{region,name,ids:new Set(),keys:new Set()});
  const a=groups.get(key);a.ids.add(x.r.athlete);a.keys.add(x.key);
 }
 return [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'ko'));
}
function applyTeams(next,save=true){
 if(!teamAccess||teamSaving)return;
 if(save)teamHistory.push(teamMap);
 teamMap=next;teamSelected.clear();rememberTeamDraft();
 syncTeams();
 rebuild();render(false)
}
function schoolTeam(name){
 const base=name.replace(/\s/g,'').replace(/\([^()]*\)$/,'');
 return /(?:학교|대학|대학교사범대|대(?:학교|학)?산악(?:부|회)|HighSchool)$/i.test(base)
  ||['서울항공비지니스','겨자씨크리스챤스쿨','홈스쿨','홈스쿨링'].includes(base);
}
function teamList(list,editing){
 return '<div class="card team-list">'+list.map(a=>'<details><summary><span>'+esc(a.region)+'</span><strong>'+esc(a.name)+'</strong><span>'+a.ids.size+'명</span></summary><div class="team-tools">'+[...a.ids].map(id=>btn('athlete',esc(ath(id)?.name||id),'row-button',id)).join('')+'</div></details>'+(editing?'<div class="team-tools">'+[...a.keys].map(k=>'<label><input type="checkbox" data-team-key="'+esc(k)+'" '+(teamSelected.has(k)?'checked':'')+'> '+esc(JSON.parse(k)[1])+'</label>').join('')+'</div>':'')).join('')+(list.length?'':empty('표시할 팀이 없어.'))+'</div>';
}
function filterTeamKind(list){
 return teamKind==='all'?list:list.filter(team=>schoolTeam(team.name)===(teamKind==='school'));
}
function teamKindButtons(){
 const t=profileText;
 const options=[['all',t('전체','All')],['regular',t('실업팀·일반팀','Pro & clubs')],['school',t('학교팀','Schools')]];
 return '<div class="team-kinds" role="group" aria-label="'+t('소속팀 분류','Team type')+'">'+options.map(([key,label])=>
  '<button type="button" data-team="kind" data-team-category="'+key+'" aria-pressed="'+(key===teamKind)+'">'+label+'</button>'
 ).join('')+'</div>';
}
// Compare directory entries, never athlete identities. Keep school levels and branches distinct.
function teamSignature(team){
 const clean=team.name.normalize('NFKC').toLowerCase().replace(/\s+/g,'')
  .replace(/\((서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)\)$/,'')
  .replace(/[.·,()_-]/g,'');
 const school=schoolTeam(team.name)||/(?:초등|중|고등)학교$/.test(clean);
 if(school)return {clean,key:clean,school};
 const local=clean.startsWith(team.region)&&clean.length>=team.region.length+3?clean.slice(team.region.length):clean;
 const key=local.replace(/^(up|9)(?=클라이밍)/,x=>x==='up'?'업':'구')
  .replace(/센타$/,'센터').replace(/(클라이밍)(센터|짐|클럽|팀)$/,'$1');
 return {clean,key,school};
}
function teamOneTypo(a,b){
 if(Math.min(a.length,b.length)<4||Math.abs(a.length-b.length)>1||a[0]!==b[0]||/\d/.test(a+b))return false;
 if(a.length>b.length)return teamOneTypo(b,a);
 let i=0;while(i<a.length&&a[i]===b[i])i++;
 return i<a.length&&a.slice(i+(a.length===b.length?1:0))===b.slice(i+1);
}
function similarTeamGroups(teams){
 const buckets=new Map(),groups=[],near=[];
 for(const t of teams){
  const s=teamSignature(t);
  if(!s.key)continue;
  const k=JSON.stringify([t.region,s.school,s.key]);
  if(!buckets.has(k))buckets.set(k,{...s,region:t.region,items:[]});
  buckets.get(k).items.push(t);
 }
 const rows=[...buckets.values()];
 for(const [i,g] of rows.entries()){
  if(g.items.length>1){
   const exact=g.items.every(t=>teamSignature(t).clean===g.clean);
   groups.push({items:g.items,reason:exact?'띄어쓰기·기호·대소문자 차이':'지역명·영문·시설명 표기 차이'});
  }
  if(g.school)continue;
  for(let j=0;j<i;j++){
   const h=rows[j];
   if(h.school||h.region!==g.region)continue;
   const stem=k=>k.replace(/(클라이밍|산악회|산악연맹|스포츠클럽|체육회|시청)$/,'');
   const a=stem(g.key),b=stem(h.key);
   if(g.key.slice(a.length)===h.key.slice(b.length)&&teamOneTypo(a,b))
    near.push({items:g.items.concat(h.items),reason:'이름 한 글자 차이 · 확인 필요'});
  }
 }
 return groups.sort((a,b)=>b.items.length-a.items.length).concat(near);
}
let similarOpen=false;
function commonTeamAthletes(items){
 const seen=new Set(),shared=new Set();
 for(const t of items)for(const id of t.ids){
  if(!id)continue;
  if(seen.has(id))shared.add(id);
  seen.add(id);
 }
 return shared.size;
}
function similarTeamPanel(all){
 if(!teamAccess||!teamEdit)return '';
 const groups=teamCandidates(all);
 return '<details class="card similar-teams" '+(similarOpen?'open':'')+'><summary>유사 소속팀 찾기 <b>'+groups.length+'개 묶음</b></summary>'+
 '<p>선택한 지역과 분류에서 찾아. 같은 팀인 항목만 체크하고 대표명을 골라 줘. 선수 수는 표기별로 중복될 수 있어.</p>'+
 (groups.length?groups.map(({items,reason},i)=>
 '<fieldset><legend>'+esc(items[0].region)+' · '+items.length+'개 표기</legend><small>'+reason+' · 공통 선수 '+commonTeamAthletes(items)+'명</small>'+
 items.map((t,j)=>'<label><input type="checkbox" value="'+j+'"><span>'+esc(t.name)+'</span><small>'+t.ids.size+'명</small></label>').join('')+
 '<div><select aria-label="대표 소속명"><option value="">대표 소속명 선택</option>'+items.map((t,j)=>'<option disabled value="'+j+'">'+esc(t.name)+'</option>').join('')+'</select>'+
 '<button type="button" data-similar-apply="'+i+'" disabled>선택 항목 합치기</button></div></fieldset>'
 ).join(''):'<p>현재 조건에서 유사한 소속팀을 찾지 못했어.</p>')+
 '<small>합친 뒤 실행 취소할 수 있어. 상단 변경하기를 눌러야 서버에 저장돼.</small></details>';
}
// Name keys are suggestions for admin review only. Never apply them as aliases.
function reviewKeys(a){
 const clean=s=>String(s||'').normalize('NFC').toLowerCase().replace(/[^a-z가-힣]/g,'');
 const keys=new Set();
 const add=s=>{
  const k=clean(s);
  if(!k)return;
  keys.add(k);
  if(/^[a-z]+$/.test(k))keys.add(k.replace(/hyun/g,'hyeon').replace(/young/g,'yeong').replace(/yool/g,'yul'));
 };
 for(const s of [a.name,a.englishName]){
  if(!s)continue;
  add(s);
  const parts=s.trim().split(/[\s,]+/);
  if(parts.length>1){add(parts.at(-1)+parts.slice(0,-1).join(''));add(parts.slice(1).join('')+parts[0])}
 }
 if(/^[가-힣]{2,}$/.test(a.name)){
  const surnames={강:'Kang',김:'Kim',이:'Lee',박:'Park',최:'Choi',정:'Jung',조:'Cho',윤:'Yoon',장:'Jang',임:'Lim',한:'Han',오:'Oh',서:'Seo',신:'Shin',권:'Kwon',황:'Hwang',안:'Ahn',송:'Song',류:'Ryu',유:'Yoo',홍:'Hong'};
function roman(s){const l=['g','kk','n','d','tt','r','m','b','pp','s','ss','','j','jj','ch','k','t','p','h'],v=['a','ae','ya','yae','eo','e','yeo','ye','o','wa','wae','oe','yo','u','wo','we','wi','yu','eu','ui','i'],f=['','k','k','k','n','n','n','t','l','k','m','l','l','l','p','l','m','p','p','t','t','ng','t','t','k','t','p','t'];return [...s].map(c=>{const n=c.charCodeAt(0)-44032;return n<0||n>=11172?c:l[Math.floor(n/588)]+v[Math.floor(n%588/28)]+f[n%28];}).join('');}
  const given=roman(a.name.slice(1)),last=a.name[0];
  for(const family of [roman(last),surnames[last],{고:'Ko',정:'Jeong',노:'Noh',유:'Yu',이:'Yi',조:'Jo',임:'Im'}[last]]){
   if(family){add(given+family);add(family+given)}
  }
 }
 return keys;
}
function reviewPairs(people,rowsFor,distinct=dataset.distinctAthletePairs||[]){
 // Exclude only confirmed ID pairs, including after new appearances under the same ID.
 const excluded=new Set(distinct.filter(p=>Array.isArray(p)&&p.length===2).map(p=>JSON.stringify(p.map(canonicalAthleteId).sort())));
 const byName=new Map(),pairs=new Map(),histories=new Map();
 function history(id){
  if(!histories.has(id))histories.set(id,[...rowsFor(id)].sort((a,b)=>ev(b.event).date.localeCompare(ev(a.event).date)));
  return histories.get(id)
 }
 for(const a of people){
  for(const key of reviewKeys(a)){
   const k=a.gender+'|'+key;
   if(!byName.has(k))byName.set(k,[]);
   const group=byName.get(k);
   for(const b of group){
    const id=JSON.stringify([a.id,b.id].sort());
    if(excluded.has(id)||pairs.has(id))continue;
    const left=history(a.id),right=history(b.id);
    const common=new Set(left.filter(x=>right.some(y=>x.event===y.event)).map(x=>x.event));
    const latest=[left[0],right[0]].filter(Boolean).map(x=>ev(x.event).date).sort().at(-1)||'';
    const type=common.size?'동일 대회':/[a-z]/i.test(key)?'영문 대조':'한글 동명';
    const signature=JSON.stringify([...left,...right].map(x=>[x.athlete,x.event,x.group,x.team]).sort());
    pairs.set(id,{id,a,b,left,right,latest,type,common,signature});
   }
   group.push(a);
  }
 }
 return [...pairs.values()].sort((a,b)=>b.latest.localeCompare(a.latest)||a.a.name.localeCompare(b.a.name));
}
const reviewStorage='delta.hub.reviewedPairs.v1';
function reviewedPairs(){
 try{return new Map(JSON.parse(localStorage.getItem(reviewStorage)||'[]'))}catch{return new Map()}
}
function reviewPanel(){
 if(!teamAccess||!teamEdit)return '';
 const pairs=reviewPairs(athletes.filter(searchDomestic),id=>personRows(id).filter(r=>r.athlete===id));
 const saved=reviewedPairs();
 const profile=(a,rows,common)=>`<article><b>${btn('athlete',esc(a.name),'link-button',a.id)}</b>
  <small>${esc(a.id)} · ${rows.length}건</small>
  ${rows.map(r=>`<p>${common.has(r.event)?'<strong>동일 대회 · </strong>':''}${esc(ev(r.event).date)} · ${esc(r.team||r.country||'소속 미기재')}<br>${btn('event',esc(ev(r.event).title),'link-button',r.event)} · ${esc(r.group)} · ${r.bib?'#'+esc(r.bib)+' · ':''}${r.overallRank?esc(r.overallRank)+'위':'순위 미상'} · ${timeText(recordBest(r))}</p>`).join('')||'랭킹에만 등록'}</article>`;
 const cards=pairs.map(p=>{
  const done=saved.get(p.id)===p.signature;
  const teams=rows=>[...new Set(rows.map(r=>r.team||r.country).filter(Boolean))].join(' · ')||'소속 미기재';
  return `<details data-kind="${p.type}" data-done="${done}" ${done?'hidden':''}>
   <summary>${esc(p.a.name)} / ${esc(p.b.name)} · ${esc(p.a.gender)} · ${p.type} · ${p.latest||'랭킹'}<small>${esc(teams(p.left))} / ${esc(teams(p.right))}</small></summary>
   ${p.common.size?'<p><strong>같은 대회 출전 기록이 있어. 배번과 순위를 먼저 확인해 줘.</strong></p>':''}
   <div class="review-columns">${profile(p.a,p.left,p.common)}${profile(p.b,p.right,p.common)}</div>
   <div class="team-tools"><button type="button" data-review-id="${esc(p.id)}" data-signature="${esc(p.signature)}">${done?'다시 검토':'검토 완료'}</button></div></details>`
 }).join('');
 return `<details class="card identity-review"><summary>선수 중복 검토 · <span data-pending>${pairs.filter(p=>saved.get(p.id)!==p.signature).length}</span>쌍 미검토</summary>
 <p>확정된 동명이인 조합은 제외돼. 최신 대회순 · 이름과 성별이 일치하거나 영문 표기가 비슷한 국내 선수야. 검토 표시는 이 기기에만 저장돼. 새 기록이 들어오면 다시 표시되고, 선수는 자동으로 합쳐지지 않아.</p>
 <div class="team-tools"><input type="search" aria-label="후보 검색" placeholder="선수, 소속, 대회 검색"><select aria-label="후보 유형"><option value="">전체 유형</option><option>한글 동명</option><option>영문 대조</option><option>동일 대회</option></select><label><input type="checkbox"> 검토 완료 포함</label><output aria-live="polite"></output></div>
 ${cards}<p data-no-match ${pairs.some(p=>saved.get(p.id)!==p.signature)?'hidden':''}>표시할 후보가 없어.</p></details>`;
}
function filterReviews(panel){
 const normalize=s=>s.toLowerCase().replace(/\s/g,'');
 const query=normalize(panel.querySelector('input[type=search]').value),kind=panel.querySelector('select').value,all=panel.querySelector('input[type=checkbox]').checked;
 let shown=0,pending=0;
 for(const card of panel.querySelectorAll('[data-kind]')){
  const done=card.dataset.done==='true';
  if(!done)pending++;
  card.hidden=(!all&&done)||(kind&&kind!==card.dataset.kind)||!normalize(card.textContent).includes(query);
  if(!card.hidden)shown++;
 }
 panel.querySelector('[data-pending]').textContent=pending;
 panel.querySelector('output').textContent=shown+'쌍';
 panel.querySelector('[data-no-match]').hidden=shown>0;
}
document.addEventListener('input',e=>{
 const panel=e.target.closest?.('.identity-review:not([data-split-panel])');
 if(panel&&teamAccess&&teamEdit)filterReviews(panel)
});
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-review-id]');
 if(!button||!teamAccess||!teamEdit||page!=='teams')return;
 const card=button.closest('[data-kind]'),done=card.dataset.done!=='true',saved=reviewedPairs();
 if(done)saved.set(button.dataset.reviewId,button.dataset.signature);else saved.delete(button.dataset.reviewId);
 try{localStorage.setItem(reviewStorage,JSON.stringify([...saved]))}catch{alert('기기에 검토 상태를 저장할 수 없어.');return}
 card.dataset.done=String(done);button.textContent=done?'다시 검토':'검토 완료';
 filterReviews(button.closest('.identity-review'))
});
// Local administrator draft. No change to the live dataset or rankings.
let splitDraft=null;
const splitSelection=new Set();
function splitPanel(){
 if(!teamAccess||!teamEdit)return '';
 return `<details class="card identity-review" data-split-panel><summary>통합 기록 분리 · 초안</summary>
 <p>원본 ID 단위로 분리해. 포함된 대회와 본선 기록을 확인하고 분리안을 저장해 줘. 운영 기록은 변경되지 않고 새로고침하면 초안이 초기화돼.</p>
 <div class="team-tools"><input type="search" aria-label="통합 선수 검색" placeholder="선수명 또는 원본 ID"><button type="button" data-split="find">조회</button>
 <button type="button" data-split="export" ${splitSelection.size?'':'disabled'}>분리안 저장 (${splitSelection.size})</button></div>
 <div data-split-results aria-live="polite"></div></details>`;
}
function showSplitOptions(panel){
 const query=panel.querySelector('input').value.trim().toLowerCase();
 const box=panel.querySelector('[data-split-results]');
 const save=panel.querySelector('[data-split=export]');
 save.disabled=!splitSelection.size;
 save.textContent='분리안 저장 ('+splitSelection.size+')';
 const cards=[];
 for(const {id,target,rows,group,finals} of splitDraft.options.values()){
  const person=ath(target);
  const chosen=splitSelection.has(id);
  if(!chosen&&(!query||![id,target,person?.name,person?.englishName,...rows.map(r=>r.name)].some(s=>s?.toLowerCase().includes(query))))continue;
  const left=group.filter(r=>r.athlete!==id&&!splitSelection.has(r.athlete));
  const history=list=>list.slice().sort((a,b)=>ev(b.event).date.localeCompare(ev(a.event).date)).map(r=>
   '<p>'+esc(ev(r.event).date)+' · '+esc(ev(r.event).title)+'<br>'+esc(r.name)+' · '+esc(r.team||r.region||'미기재')+' · '+esc(r.group)+' · '+esc(r.overallRank||'—')+'위</p>').join('');
  cards.push(`<details ${chosen?'open':''}><summary>${esc(person?.name||target)} · ${esc(rows[0].name)} · ${rows.length}건 ${chosen?'· 분리 예정':''}
  <small>${esc(id)} · ${esc([...new Set(rows.map(r=>r.team||r.region))].join(' · '))}</small></summary>
  <div class="review-columns"><article><strong>분리할 기록 ${rows.length}건 · 본선 ${finals}건</strong>${history(rows)}</article>
  <article><strong>남을 기록 ${left.length}건</strong><small>${esc(target)}</small>${history(left)}</article></div>
  <div class="team-tools"><button type="button" data-split="toggle" data-id="${esc(id)}">${chosen?'분리 취소':'분리안에 추가'}</button></div></details>`);
 }
 box.innerHTML=cards.join('')||empty(query?'분리할 수 있는 연결이 없어.':'선수명이나 원본 ID를 입력해 줘.');
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-split]');
 if(!b||!teamAccess||!teamEdit||page!=='teams')return;
 const panel=b.closest('[data-split-panel]'),box=panel.querySelector('[data-split-results]');
 try{
  if(!splitDraft){
   b.disabled=true;box.textContent='원본 기록 확인 중…';
   const fresh=await window.deltaPublicResults.load({strict:true,splitReview:true});
   if(!teamAccess||!teamEdit||page!=='teams'||!panel.isConnected)return;
   if(JSON.stringify(fresh.athleteAliases)!==JSON.stringify(dataset.athleteAliases)||fresh.results.some(r=>!ev(r.event)))throw Error();
   splitDraft=fresh.splitDraft;
  }
  if(b.dataset.split==='export'){
   if(!splitSelection.size)return;
   const doc=splitDraft.exportDraft(splitSelection);
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));
   a.download='DELTA_HUB_SPLIT_DRAFT.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);return;
  }
  if(b.dataset.split==='toggle'){
   const id=b.dataset.id;
   if(splitSelection.has(id))splitSelection.delete(id);
   else{
    splitDraft.exportDraft(new Set([...splitSelection,id]));
    splitSelection.add(id);
   }
  }
  showSplitOptions(panel);
 }catch{box.textContent='원본 연결과 남을 기록을 확인할 수 없어. 새로고침 후 다시 시도해 줘.'}
 finally{if(b.dataset.split==='find')b.disabled=false}
});
let teamRevision=null,publishedTeams=new Map(),teamNotice='',teamSaving=false,teamDraftRevision=null;
function teamDraftKey(){return 'deltaHubTeamDraft2:'+window.teamAdminId}
function differentTeams(){
 return teamMap.size!==publishedTeams.size||[...teamMap].some(([k,v])=>{
  const prior=publishedTeams.get(k);
  return !prior||prior.display!==v.display||prior.region!==v.region;
 });
}
function rememberTeamDraft(){
 if(!window.teamAdminId)return;
 try{
  if(!differentTeams()){
   localStorage.removeItem(teamDraftKey());teamDraftRevision=teamRevision;teamNotice='';return;
  }
  localStorage.setItem(teamDraftKey(),JSON.stringify({...exportTeams(),revision:teamDraftRevision}));
  teamNotice=teamRevision===null?'이 기기에 임시 저장됨 · 서버 연결을 확인한 뒤 변경하기를 눌러 줘.':'이 기기에 임시 저장됨 · 변경하기를 누르면 모두에게 공개돼.';
 }catch{teamNotice='기기에 저장하지 못했어. 수정 파일을 저장해 줘.'}
}
function restoreTeamDraft(){
 if(!window.teamAdminId)return;
 try{
  const raw=localStorage.getItem(teamDraftKey());if(!raw)return;
  const saved=JSON.parse(raw),map=parseTeams(saved);
  teamMap=map;teamDraftRevision=saved.revision;
  if(!differentTeams()){rememberTeamDraft();return}
  teamEdit=true;teamHistory=[new Map(publishedTeams)];
  teamNotice='이 기기의 미저장 변경을 복구했어. 확인 후 변경하기를 눌러 줘.';
  syncTeams();rebuild();invalidateHubPreviews();
 }catch{teamNotice='임시 저장한 수정안을 읽지 못했어.'}
}
async function readPublishedTeams(){
 const {url,publishableKey}=window.deltaSupabaseConfig;
 const r=await fetch(url+'/rest/v1/rpc/read_hub_teams',{method:'POST',headers:{apikey:publishableKey,'Content-Type':'application/json'},body:'{}',cache:'no-store',signal:AbortSignal.timeout(4500)});
 if(!r.ok)throw Error('READ_FAILED');
 const doc=await r.json();
 if(!Number.isSafeInteger(doc.revision)||doc.revision<0)throw Error('INVALID_REVISION');
 return {map:parseTeams(doc),revision:doc.revision};
}
async function publishTeams(){
 if(!teamAccess||!teamEdit||teamSaving)return;
 if(!differentTeams()){teamEdit=false;teamSelected.clear();teamNotice='';render(false);return}
 const owner=window.teamAdminId;
 teamSaving=true;teamNotice='서버에 저장 중…';render(false);
 try{
  if(!owner||!window.writeTeamDirectory||!navigator.onLine)throw Error('OFFLINE');
  if(teamRevision===null||teamDraftRevision===null){
   const fresh=await readPublishedTeams();
   if(!teamAccess||window.teamAdminId!==owner)return;
   if(fresh.revision!==0||teamDraftRevision>0)throw Error('DIRECTORY_CONFLICT');
   teamDraftRevision=teamRevision=0;
  }
  if(teamRevision!==teamDraftRevision)throw Error('DIRECTORY_CONFLICT');
  const revision=await window.writeTeamDirectory(teamRevision,exportTeams().aliases);
  if(!teamAccess||window.teamAdminId!==owner)return;
  if(revision!==teamRevision+1)throw Error('INVALID_REVISION');
  publishedTeams=new Map(teamMap);teamRevision=teamDraftRevision=revision;
  teamEdit=false;teamHistory=[];teamSelected.clear();rememberTeamDraft();
  teamNotice='서버 저장 완료 · 다른 사용자도 새로 열면 변경된 소속팀이 보여.';
 }catch(err){
  if(teamAccess&&window.teamAdminId===owner){
   teamNotice=String(err?.message).includes('DIRECTORY_CONFLICT')?
    '서버에 다른 변경이 있어 덮어쓰지 않았어. 수정 파일을 저장하고 최신 목록을 불러와 줘.':
    '서버에 저장하지 못했어. 수정 내용은 남아 있어. 연결과 권한을 확인하고 다시 시도해 줘.';
  }
 }finally{teamSaving=false;invalidateHubPreviews();if(page==='teams')render(false)}
}
document.addEventListener('toggle',e=>{
 if(e.target.matches?.('.similar-teams')&&e.target.isConnected)similarOpen=e.target.open;
},true);
document.addEventListener('change',e=>{
 const box=e.target.closest('.similar-teams fieldset');
 if(!box||!teamEdit||!teamAccess||teamSaving||page!=='teams')return;
 const selected=new Set([...box.querySelectorAll('input:checked')].map(x=>x.value));
 const select=box.querySelector('select');
 for(const opt of select.options)opt.disabled=opt.value!==''&&!selected.has(opt.value);
 if(!selected.has(select.value))select.value='';
 box.querySelector('button').disabled=selected.size<2||!selected.has(select.value);
});
document.addEventListener('click',e=>{
 const button=e.target.closest('[data-similar-apply]');
 if(!button||button.disabled||!teamAccess||!teamEdit||teamSaving||page!=='teams'||!main.contains(button))return;
 const box=button.closest('fieldset'),selected=[...box.querySelectorAll('input:checked')].map(x=>x.value);
 const choice=box.querySelector('select').value;
 if(selected.length<2||!selected.includes(choice))return;
 const items=teamCandidates(filterTeamKind(teamGroups()))[Number(button.dataset.similarApply)]?.items;
 if(!items||items.length!==box.querySelectorAll('input').length||items.some((t,i)=>t.name!==box.querySelectorAll('label span')[i].textContent))return;
 const form=main.querySelector('#team-rename');
 if(teamSelected.size||form?.elements.namedItem('name').value.trim()||form?.elements.namedItem('targetRegion').value)
  return alert('먼저 아래에서 선택한 소속팀 변경을 마치거나 선택을 해제해 줘.');
 const target=items[choice],keys=new Set(selected.flatMap(i=>[...items[i].keys]));
 if(target.name.length>70)return alert('대표 소속명은 70자 이내로 선택해 줘.');
 const next=teamChanges(keys,target.name,target.region);
 similarOpen=true;applyTeams(next);
 const panel=main.querySelector('.similar-teams');
 if(panel){
  const status=document.createElement('p');status.setAttribute('role','status');
  status.textContent='대표명 ‘'+target.name+'’에 '+selected.length+'개 표기를 합쳤어. 상단 변경하기를 눌러 저장해 줘.';
  panel.querySelector('summary').after(status);panel.scrollIntoView({block:'start'});
 }
});
function teamCandidates(all){
 const groups=similarTeamGroups(all.filter(t=>!teamRegion||teamRegion===t.region));
 const keyword=teamSearch.toLowerCase().replace(/\s/g,'');
 return keyword?groups.filter(g=>g.items.some(t=>t.name.toLowerCase().replace(/\s/g,'').includes(keyword))):groups;
}
function teamPage(){
 const all=filterTeamKind(teamGroups()),list=all.filter(a=>(!teamRegion||a.region===teamRegion)&&[a.name,...a.keys].some(v=>v.toLowerCase().includes(teamSearch.toLowerCase())));
 const editing=teamEdit&&teamAccess;
 return header(editing?'설정 · 소속팀 관리':'소속팀','국내 대회 출전 이력 기준 · '+all.length+'팀')+
 '<div class="team-pane">'+(teamAccess&&teamNotice?'<p class="card" role="status">'+esc(teamNotice)+'</p>':'')+'<div class="team-controls" '+(teamSaving?'inert aria-busy="true"':'')+'>'+teamKindButtons()+(teamAccess?'<div class="team-tools"><button data-team="edit">'+(editing?profileText('변경하기','Apply and finish'):'설정 · 소속팀 관리')+'</button>'+(editing?'<button data-team="undo" '+(teamHistory.length?'':'disabled')+'>실행 취소</button><button data-team="save">수정 파일 저장</button><label>불러오기<input type="file" accept=".json" id="team-file" hidden></label>':'')+'</div>':'')+
 (teamAccess&&editing&&differentTeams()?'<div class="team-tools"><small>미저장 변경이 있어.</small><button data-team="resetDraft">최신 목록 불러오기</button></div>':'')+
 (editing?similarTeamPanel(all)+reviewPanel()+splitPanel():'')+
 '<div class="region-grid">'+['',...regions].map(v=>'<button data-team="region" data-region="'+v+'" aria-pressed="'+(v===teamRegion)+'">'+(v||'전체')+' <b>'+(v?all.filter(a=>a.region===v).length:all.length)+'</b></button>').join('')+'</div>'+
 '<form id="team-find" class="team-tools"><input name="q" aria-label="소속팀 검색" placeholder="팀 이름 검색" value="'+esc(teamSearch)+'"><button>검색</button><button type="button" data-team="clear">초기화</button></form>'+
 (editing?'<form id="team-rename" class="team-tools card"><b>'+teamSelected.size+'개 표기 선택</b><select aria-label="소속 지역" name="targetRegion"><option value="">지역 유지</option>'+regions.map(v=>'<option>'+v+'</option>').join('')+'</select><input name="name" maxlength="70" placeholder="이름 유지 또는 새 팀명" aria-label="대표 소속팀 이름"><button '+(teamSelected.size?'':'disabled')+'>'+profileText('변경','Apply')+'</button><small>지역과 표시명이 같으면 한 팀으로 합쳐져. 변경은 이 기기에 임시 저장돼. 위의 변경하기를 누르면 모두에게 적용돼.</small></form>':'')+
 (editing&&teamMap.size?'<details class="card changes"><summary>변경 내역 '+teamMap.size+'건</summary>'+[...teamMap].map(([key,n])=>'<p>'+esc(JSON.parse(key).join(' · '))+' → '+esc(n.region+' · '+n.display)+'</p>').join('')+'</details>':'')+
 teamList(list,editing)+'</div></div>'
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-team]');if(!b||page!=='teams')return;
 if(teamSaving)return;
 const op=b.dataset.team;
 if(op==='kind'){teamKind=b.dataset.teamCategory;teamSelected.clear()}
 else if(op==='region'){teamRegion=b.dataset.region;teamSelected.clear()}
 else if(op==='clear'){teamKind='all';teamSearch='';teamRegion='';teamSelected.clear()}
 else if(!teamAccess)return;
 else if(op==='edit'){
  if(teamEdit){
   const form=main.querySelector('#team-rename');
   if(form&&(form.elements.namedItem('name').value.trim()||form.elements.namedItem('targetRegion').value)){
    if(!teamSelected.size)return alert('변경할 팀을 선택해 줘.');
    return changeSelectedTeams(form,true);
   }
   return publishTeams();
  }
  teamEdit=true;teamSelected.clear();teamNotice=''
 }
 else if(op==='resetDraft'){
  if(!confirm('이 기기의 미저장 변경을 버리고 최신 목록을 불러올까?'))return;
  teamSaving=true;
  const owner=window.teamAdminId;
  readPublishedTeams().then(({map,revision})=>{
   if(!teamAccess||owner!==window.teamAdminId)return;
   publishedTeams=map;teamRevision=teamDraftRevision=revision;teamMap=new Map(map);teamHistory=[];teamSelected.clear();
   rememberTeamDraft();syncTeams();rebuild();invalidateHubPreviews();
  }).catch(()=>{teamNotice='최신 목록을 불러오지 못했어. 수정 내용은 유지했어.'})
   .finally(()=>{teamSaving=false;if(page==='teams')render(false)});
  render(false);return;
 }
 else if(op==='undo'&&teamHistory.length){teamKind='all';teamRegion='';teamSearch='';return applyTeams(teamHistory.pop(),false)}
 else if(op==='save'){
 const doc=exportTeams();
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));a.download='DELTA_HUB_TEAM_ALIASES.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);return}
 render(false)
});
document.addEventListener('submit',e=>{
 if(page!=='teams')return;
 if(e.target.id==='team-find'){e.preventDefault();teamSearch=e.target.elements.q.value.trim();render(false)}
 if(e.target.id==='team-rename'){
  e.preventDefault();changeSelectedTeams(e.target,false);
 }
});
function changeSelectedTeams(form,finish){
 if(!teamAccess||teamSaving||!teamEdit||!teamSelected.size||page!=='teams')return;
 const name=form.elements.namedItem('name').value.trim(),target=form.elements.namedItem('targetRegion').value;
 if(!name&&!target)return alert('지역이나 새 팀명을 지정해 줘.');
 const next=teamChanges(teamSelected,name,target);
 if(target)teamRegion=target;
 if(name)teamKind='all';
 teamSearch='';
 applyTeams(next);
 if(finish)return publishTeams();
}
document.addEventListener('change',async e=>{
 if(!teamAccess||teamSaving||page!=='teams')return;
 const k=e.target.dataset.teamKey;
 if(k){if(e.target.checked&&teamSelected.size&&teamValue([...teamSelected][0]).region!==teamValue(k).region){e.target.checked=false;alert('같은 지역 안에서 선택해 줘.');return}
 if(e.target.checked)teamSelected.add(k);else teamSelected.delete(k);
 const form=document.querySelector('#team-rename');form.querySelector('b').textContent=teamSelected.size+'개 표기 선택';form.querySelector('button').disabled=!teamSelected.size}
 if(e.target.id==='team-file'&&e.target.files[0])try{
 const next=parseTeams(JSON.parse(await e.target.files[0].text()));
 if(!teamAccess||teamSaving||!teamEdit)return;
 if(!teamMap.size||confirm('현재 수정안을 불러온 파일로 바꿀까?'))applyTeams(next)
 }catch{alert('수정 파일 형식이나 원본 팀 이름을 확인해 줘.')}
});

async function checkTeamAccess(){
 teamAccess=await window.verifyTeamAdmin?.()===true;
 if(teamAccess){if(teamRevision===null)teamNotice='서버 목록을 확인하지 못했어. 수정한 내용은 이 기기에 임시 저장돼.';restoreTeamDraft();if(page==='teams')render(false)}
}

async function loadTeamAliases(){
 if(location.protocol==='file:')return;
 try{
  const {map,revision}=await readPublishedTeams();
  teamMap=map;teamRevision=teamDraftRevision=revision;
 }catch{
  try{
   const res=await fetch('/data/team-aliases.json',{cache:'no-store'});
   if(res.ok)teamMap=parseTeams(await res.json());
  }catch{}
 }
 publishedTeams=new Map(teamMap);syncTeams();rebuild();
}
