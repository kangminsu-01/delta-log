const regions='서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주 미확인'.split(' ');
let teamRegion='',teamSearch='',teamEdit=false,teamAccess=false,teamMap=new Map(),teamHistory=[],teamSelected=new Set(),teamRows=[];
const teamRegionOf=r=>regions.includes(r.region)?r.region:
 '김해 창원 진주 거제 통영 사천'.split(' ').includes(r.region)?'경남':
 '경산 경주 구미 상주 김천 안동 포항 문경 영천'.split(' ').includes(r.region)?'경북':
 '원주 평창 강릉 영월 화천'.split(' ').includes(r.region)?'강원':'미확인';
function setupTeams(){
 teamRows=[];
 for(const r of results){
  if(international(ev(r.event)))continue;
  const raw=(r.team||'').trim();
  if(!raw||raw===r.region||regions.includes(raw)||/^(개인|무소속|미상|학교밖청소년|없음|—|-|미등록)$/.test(raw))continue;
  const region=r.schoolRegion||teamRegionOf(r);
  teamRows.push({r,region,raw,originalRegion:r.region,key:JSON.stringify([region,raw])});
 }
}
function teamValue(key,map=teamMap){
 const [region,display]=JSON.parse(key);
 return map.get(key)||{region,display};
}
function syncTeams(){
 for(const x of teamRows){
  const v=teamValue(x.key);
  x.r.team=v.display;
  x.r.region=v.region===x.region?x.originalRegion:v.region;
 }
}
function teamChanges(keys,name,target){
 const next=new Map(teamMap);
 for(const k of keys){
  const prior=teamValue(k),[region,original]=JSON.parse(k);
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
  const {display:name,region}=teamValue(x.key),key=JSON.stringify([region,name]);
  if(!groups.has(key))groups.set(key,{region,name,ids:new Set(),keys:new Set()});
  const a=groups.get(key);a.ids.add(x.r.athlete);a.keys.add(x.key);
 }
 return [...groups.values()].sort((a,b)=>a.name.localeCompare(b.name,'ko'));
}
function applyTeams(next,save=true){
 if(!teamAccess)return;
 if(save)teamHistory.push(teamMap);
 teamMap=next;teamSelected.clear();
 syncTeams();
 rebuild();render(false)
}
function teamPage(){
 const all=teamGroups(),list=all.filter(a=>(!teamRegion||a.region===teamRegion)&&[a.name,...a.keys].some(v=>v.toLowerCase().includes(teamSearch.toLowerCase())));
 const editing=teamEdit&&teamAccess;
 return header(editing?'설정 · 소속팀 관리':'소속팀','국내 대회 출전 이력 기준 · '+all.length+'팀')+
 '<div class="team-pane">'+(teamAccess?'<div class="team-tools"><button data-team="edit">'+(editing?'미리보기':'설정 · 소속팀 관리')+'</button>'+(editing?'<button data-team="undo" '+(teamHistory.length?'':'disabled')+'>실행 취소</button><button data-team="save">수정 파일 저장</button><label>불러오기<input type="file" accept=".json" id="team-file" hidden></label>':'')+'</div>':'')+
 '<div class="region-grid">'+['',...regions].map(v=>'<button data-team="region" data-region="'+v+'" aria-pressed="'+(v===teamRegion)+'">'+(v||'전체')+' <b>'+(v?all.filter(a=>a.region===v).length:all.length)+'</b></button>').join('')+'</div>'+
 '<form id="team-find" class="team-tools"><input name="q" aria-label="소속팀 검색" placeholder="팀 이름 검색" value="'+esc(teamSearch)+'"><button>검색</button><button type="button" data-team="clear">초기화</button></form>'+
 (editing?'<form id="team-rename" class="team-tools card"><b>'+teamSelected.size+'개 표기 선택</b><select aria-label="소속 지역" name="targetRegion"><option value="">지역 유지</option>'+regions.map(v=>'<option>'+v+'</option>').join('')+'</select><input name="name" maxlength="70" placeholder="이름 유지 또는 새 팀명" aria-label="대표 소속팀 이름"><button '+(teamSelected.size?'':'disabled')+'>미리 적용</button><small>지역만 지정하려면 팀명은 비워 둬. 지역과 표시명이 같으면 한 팀으로 합쳐져. 변경 후 수정 파일을 저장해 줘.</small></form>':'')+
 (editing&&teamMap.size?'<details class="card changes"><summary>변경 내역 '+teamMap.size+'건</summary>'+[...teamMap].map(([key,n])=>'<p>'+esc(JSON.parse(key).join(' · '))+' → '+esc(n.region+' · '+n.display)+'</p>').join('')+'</details>':'')+
 '<div class="card team-list">'+list.map(a=>'<details><summary><span>'+esc(a.region)+'</span><strong>'+esc(a.name)+'</strong><span>'+a.ids.size+'명</span></summary><div class="team-tools">'+[...a.ids].map(id=>btn('athlete',esc(ath(id)?.name||id),'row-button',id)).join('')+'</div></details>'+(editing?'<div class="team-tools">'+[...a.keys].map(k=>'<label><input type="checkbox" data-team-key="'+esc(k)+'" '+(teamSelected.has(k)?'checked':'')+'> '+esc(JSON.parse(k)[1])+'</label>').join('')+'</div>':'')).join('')+(list.length?'':empty('표시할 팀이 없어.'))+'</div></div>'
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-team]');if(!b||page!=='teams')return;
 const op=b.dataset.team;
 if(op==='region'){teamRegion=b.dataset.region;teamSelected.clear()}
 else if(op==='clear'){teamSearch='';teamRegion='';teamSelected.clear()}
 else if(!teamAccess)return;
 else if(op==='edit'){teamEdit=!teamEdit;teamSelected.clear()}
 else if(op==='undo'&&teamHistory.length){teamRegion='';teamSearch='';return applyTeams(teamHistory.pop(),false)}
 else if(op==='save'){
 const doc=exportTeams();
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(doc,null,2)],{type:'application/json'}));a.download='DELTA_HUB_TEAM_ALIASES.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);return}
 render(false)
});
document.addEventListener('submit',e=>{
 if(page!=='teams')return;
 if(e.target.id==='team-find'){e.preventDefault();teamSearch=e.target.elements.q.value.trim();render(false)}
 if(e.target.id==='team-rename'){
 e.preventDefault();if(!teamAccess||!teamSelected.size)return;
 const name=e.target.elements.namedItem('name').value.trim(),target=e.target.elements.namedItem('targetRegion').value;
 if(!name&&!target)return alert('지역이나 새 팀명을 지정해 줘.');
 const next=teamChanges(teamSelected,name,target);
 if(target){teamRegion=target;teamSearch=''}
 applyTeams(next)}
});
document.addEventListener('change',async e=>{
 if(!teamAccess||page!=='teams')return;
 const k=e.target.dataset.teamKey;
 if(k){if(e.target.checked&&teamSelected.size&&teamValue([...teamSelected][0]).region!==teamValue(k).region){e.target.checked=false;alert('같은 지역 안에서 선택해 줘.');return}
 if(e.target.checked)teamSelected.add(k);else teamSelected.delete(k);
 const form=document.querySelector('#team-rename');form.querySelector('b').textContent=teamSelected.size+'개 표기 선택';form.querySelector('button').disabled=!teamSelected.size}
 if(e.target.id==='team-file'&&e.target.files[0])try{
 const next=parseTeams(JSON.parse(await e.target.files[0].text()));
 if(!teamMap.size||confirm('현재 수정안을 불러온 파일로 바꿀까?'))applyTeams(next)
 }catch{alert('수정 파일 형식이나 원본 팀 이름을 확인해 줘.')}
});

async function checkTeamAccess(){
 teamAccess=await window.verifyTeamAdmin?.()===true;
 if(teamAccess&&page==='teams')render(false)
}

async function loadTeamAliases(){
 if(location.protocol==='file:')return;
 try{
  const res=await fetch('/data/team-aliases.json',{cache:'no-store'});
  if(!res.ok)return;
  const doc=await res.json();
  teamMap=parseTeams(doc);syncTeams();
  rebuild()
 }catch{}
}
