(function(){
  'use strict';
  const filename='/data/federation-results.json';
  const raw='https://raw.githubusercontent.com/kangminsu-01/delta-log/main/data/federation-results.json';
  const cacheKey='deltaFederationPublicResults1';
  const empty={events:[],results:[],matches:[],schedule:[]};
  const safe=data=>data&&['events','results','matches'].every(k=>Array.isArray(data[k]));
  const domestic=e=>e.type!=='국제대회'&&(e.scope?['regional','national'].includes(e.scope):['지역대회','전국대회'].includes(e.type));
  function domesticResults(data){
    const events=data.events.filter(domestic),ids=new Set(events.map(e=>e.id));
    return {...data,events,results:data.results.filter(r=>ids.has(r.event)),matches:data.matches.filter(r=>ids.has(r.event)),schedule:(data.schedule||[]).filter(domestic)};
  }
  async function get(url,validate=safe){
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),12000);
    try{
      const response=await fetch(url,{signal:controller.signal,cache:'no-store'});
      if(!response.ok)throw Error('Results unavailable');
      const data=await response.json();if(!validate(data))throw Error('Invalid results');
      return data;
    }finally{clearTimeout(timer);}
  }
  function cached(){
    try{const data=JSON.parse(localStorage.getItem(cacheKey)||'null');return safe(data)?data:null;}catch{return null;}
  }
  function save(data){try{localStorage.setItem(cacheKey,JSON.stringify(data));}catch{}}
  async function loadFederation(strict=false){
    const localPromise=strict?get(filename):get(filename).catch(()=>null);
    const remotePromise=location.hostname==='delta-log.org'?get(raw).catch(()=>null):Promise.resolve(null);
    const [local,remote]=await Promise.all([localPromise,remotePromise]);
    const candidates=[{data:remote,status:'ok'},{data:local,status:'ok'},{data:cached(),status:'cached'}].filter(x=>x.data);
    const selected=candidates.sort((a,b)=>String(b.data.updatedAt||'').localeCompare(String(a.data.updatedAt||'')))[0];
    const filtered=domesticResults(selected?.data||empty);
    if(selected)save(filtered);
    return {data:filtered,status:selected?.status||'failed'};
  }
  // Use the school region for grouping without changing a competitor's registered province.
  const areas='서울 부산 대구 인천 광주 대전 울산 세종 경기 강원 충북 충남 전북 전남 경북 경남 제주'.split(' ');
  const provinces=new Map();
  for(const [area,cities] of Object.entries({경남:'창원 김해 사천 통영 진주 거제',경북:'영천 경주 문경 김천 구미 안동 경산 포항 상주',강원:'화천 강릉 영월 평창 원주',충북:'충주'})){
    for(const city of cities.split(' '))provinces.set(city,area);
  }
  const schoolRegion={풍암고:'광주',한국체육대학교:'서울',순천공업고등학교:'전남',임자중학교:'전남',영남공업고등학교:'대구',창원남고등학교:'경남',비슬고등학교:'대구',광양골약중학교:'전남',상현고등학교:'경기',평동중학교:'광주',산들중학교:'경기',별내고등학교:'경기',동남보건대학교:'경기',을지대학교:'경기'};
  const schoolAliases={김해생명과학고등핟교:'김해생명과학고등학교',광주전남대사범부설고등학교:'전남대학교사범대학부설고등학교',겨자씨크리스찬스쿨:'겨자씨크리스챤스쿨',한국체대:'한국체육대학교',전남과학대학:'전남과학대학교',제주제주관광대:'제주관광대학교',제주관광대:'제주관광대학교',전북원광대학교:'원광대학교',김해건설공고:'김해건설공업고등학교',태백기계공고:'태백기계공업고등학교',서울신정등학교:'신정고등학교',서울항공비지니스학교:'서울항공비지니스고등학교',경기용인중학교:'용인중학교',경기용인상현중학교:'상현중학교','여선중학교(황평주등반교실)':'여선중학교'};
  const prefixes={
    서울:'잠실중 강빛중 서운중 한광고 신정고 진관중 염창중 방화중 신도중 수락중 영파중 진관고 동산고',
    인천:'백석고 이음고 초은중 당하중 문학정보고 마전고 구산중 단봉중 계수중 원당중 안남중 영종중',
    부산:'모전중 대천리중 부흥중 정관중 장전중 신정고',광주:'살레시오고 평동중 숭의중 풍암고',
    경기:'이현중 일산중',전남:'화순고',제주:'한림공업고 한림고 표선고'
  };
  const cityVariants={김해:'구산중 임호고 서중',나주:'매성중',청주:'흥덕고',용인:'상현중 상현고 성서중',의정부:'송현고',포항:'세화고 장기중',남원:'한빛중',여수:'여선중',구미:'인덕중',당진:'신평고',원주:'대성고 상지여자고 진광고 미래고'};
  const shortNames=new Map();
  for(const [prefix,names] of Object.entries({...prefixes,...cityVariants})){
    for(const name of names.split(' '))shortNames.set(prefix+name,name);
  }
  function affiliation(r,athlete){
    const raw=r.team||'',compact=raw.replace(/\s+/g,'');
    if(/^원광대(학교)?산악부$/.test(compact))return {team:'원광대 산악부'};
    if(athlete==='clivo-53-134'&&/^(전북)?원광대(학교)?(산악부)?$/.test(compact))return {team:'원광대 산악부'};
    let name=schoolAliases[compact]||compact;
    if(/^(광주)?전(남)?대(학교)?사(범대(학)?)?(대)?(부설|부)고(등학교)?$/.test(name))name='전남대학교사범대학부설고등학교';
    if(/^(대구가톨릭.*부속)?무학고(등학교)?$/.test(name)&&r.region==='경북')name='대구가톨릭대학교사범대학부속무학고등학교';
    if(!/(학교|대학|겨자씨크리스챤스쿨|중|고|초)$/.test(name))return {};
    const region=schoolRegion[name]||provinces.get(r.region)||(areas.includes(r.region)?r.region:'미확인');
    if(!name.endsWith('대학교')&&!name.endsWith('대학')){
      const short=name.replace(/([고초])등학교$/,'$1').replace(/중학교$/,'중');
      const base=shortNames.get(short)||short;
      if(/[초고중]$/.test(base))name=base+(base.endsWith('중')?'학교':'등학교');
    }
    return {team:name+'('+region+')',schoolRegion:region};
  }
// Split only a reviewed link. All underlying source results remain immutable.
function makeSplitDraft(reviewed,aliases,rawRows,rawMatches,internationalIds){
 const options=new Map();
 const sources=new Map();
 for(const row of rawRows){
  const root=aliases[row.athlete]||row.athlete;
  if(!sources.has(root))sources.set(root,[]);
  sources.get(root).push(row);
 }
 for(const [id,target] of Object.entries(reviewed.athleteAliases)){
  if(aliases[id]!==target)continue;
  const group=sources.get(target)||[];
  const moved=new Set([id]);
  for(const [key,parent] of Object.entries(reviewed.athleteAliases)){
   if(parent===id)moved.add(key);
  }
  const rows=group.filter(r=>moved.has(r.athlete));
  if(!rows.length||rows.length===group.length)continue;
  options.set(id,{id,target,rows,group,finals:rawMatches.filter(r=>moved.has(r.athlete)).length});
 }
 function exportDraft(selection){
  const doc=JSON.parse(JSON.stringify(reviewed));
  for(const id of selection){
   if(!options.has(id))throw Error('Unknown split source');
   const {target,group}=options.get(id);
   delete doc.athleteAliases[id];
   const remaining=group.filter(r=>!selection.has(r.athlete));
   if(!remaining.length)throw Error('Empty profile');
   if(!remaining.some(r=>internationalIds.has(r.event))&&group.some(r=>internationalIds.has(r.event)))delete doc.athleteDisplayNames[target];
  }
  return doc;
 }
 return {options,exportDraft};
}
  async function load({strict=false,splitReview=false}={}){
    const source=async(request,value)=>{try{return {data:await request,status:'ok'}}catch(error){if(strict)throw error;return {data:value,status:'failed'}}};
    const reviewedPromise=source(get('/data/athlete-aliases.json',data=>data&&typeof data.athleteAliases==='object'&&data.athleteAliases!==null&&typeof data.athleteDisplayNames==='object'&&data.athleteDisplayNames!==null),{});
    const [baseLoad,fedLoad,manualLoad,worldLoad,reviewedLoad,archiveLoad,noticeLoad]=await Promise.all([source(get('/data/hub-results.json'),empty),loadFederation(strict),source(get('/data/manual-results.json'),empty),source(get('/data/world-speed.json'),empty),reviewedPromise,
      source(get('/data/world-speed-2020-2021.json'),empty),
      get('/data/blog-notices.json',d=>Array.isArray(d?.notices)).catch(()=>({notices:[]}))]);
    const {data:base}=baseLoad,{data:fed}=fedLoad,{data:manual}=manualLoad,{data:current}=worldLoad,{data:reviewed}=reviewedLoad;
    const notices=noticeLoad.notices.filter(e=>e&&domestic(e)&&typeof e.title==='string'&&typeof e.place==='string'&&/^sclty-\d+$/.test(e.id)&&/^https:\/\/blog\.naver\.com\/sclty\/\d+$/.test(e.source)&&[e.date,e.endDate].every(x=>/^\d{4}-\d{2}-\d{2}$/.test(x))&&e.date<=e.endDate&&['scheduled','cancelled','postponed'].includes(e.status)).map(e=>({...e,type:e.scope==='regional'?'지역대회':'전국대회'}));
    const archive=archiveLoad.data,existingWorldIds=new Set(current.events.map(e=>e.id));
    const world={...current};
    for(const field of ['events','results','matches','missingEvents']){
      world[field]=[...(current[field]||[]),...(archive[field]||[]).filter(r=>!existingWorldIds.has(r.event||r.id))];
    }
    const loadHealth={clivo:baseLoad.status,federation:fedLoad.status,manual:manualLoad.status,world:worldLoad.status==='ok'?archiveLoad.status:worldLoad.status,identities:reviewedLoad.status};
    const fedIds=new Set(fed.events.map(e=>e.id));
    const federation={...fed,events:[...fed.events,...manual.events.filter(e=>!fedIds.has(e.id))],results:[...fed.results,...manual.results.filter(r=>!fedIds.has(r.event))],matches:[...fed.matches,...manual.matches.filter(r=>!fedIds.has(r.event))],schedule:[...(fed.schedule||[]),...(manual.schedule||[])]};
    const domesticBase=domesticResults(base),known=new Set(domesticBase.events.map(e=>e.id));
    // Federation and CLIVO source IDs remain stable; a repeated import replaces its own source event.
    const internationalEvents=world.events.filter(e=>e.scope==='international'&&/^\d{4}-\d{2}-\d{2}$/.test(e.date)&&Number(e.date.slice(0,4))>=2020);
    const internationalIds=new Set(internationalEvents.map(e=>e.id));
    const internationalResults=world.results.filter(r=>internationalIds.has(r.event));
    const aliases={...(world.athleteAliases||{}),...(federation.athleteAliases||{}),...(domesticBase.athleteAliases||{}),...(reviewed.athleteAliases||{})};
    function canonical(id){
      const seen=new Set();
      while(aliases[id]&&!seen.has(id)){seen.add(id);id=aliases[id];}
      return id;
    }
    for(const id of Object.keys(aliases))aliases[id]=canonical(id);
    const sourceResults=[...domesticBase.results,...federation.results.filter(r=>!known.has(r.event)),...internationalResults];
    const resultKey=r=>JSON.stringify([r.event,r.gender,r.group,canonical(r.athlete)]);
    const counts=new Map();
    for(const r of sourceResults){const key=resultKey(r);counts.set(key,(counts.get(key)||0)+1);}
    // Older cached federation results can retain an alias ID. Preserve any source
    // event with separate entries even if an obsolete alias would collide.
    const blocked=new Set(sourceResults.filter(r=>counts.get(resultKey(r))>1&&canonical(r.athlete)!==r.athlete).map(r=>r.athlete));
    for(const id of blocked)delete aliases[id];
    const displayNames={...(world.athleteDisplayNames||{}),...(federation.athleteDisplayNames||{}),...(domesticBase.athleteDisplayNames||{}),...(reviewed.athleteDisplayNames||{})};
    // Apply reviewed affiliation corrections to a single athlete/event while preserving source labels.
    const affiliationOverrides=Array.isArray(reviewed.athleteAffiliationOverrides)?reviewed.athleteAffiliationOverrides:[];
    const remap=r=>{
      const athlete=canonical(r.athlete),label=displayNames[athlete];
      const correction=affiliationOverrides.find(x=>x.athlete===athlete&&x.event===r.event&&x.from===r.team&&typeof x.team==='string');
      const mapped=internationalIds.has(r.event)||!r.team?{}:affiliation(r,athlete);
      return {...r,...(mapped.team?{...mapped,teamRaw:r.teamRaw||r.team}:{}),athlete,...(label?.ko?{name:label.ko,englishName:r.englishName||label.en}: {}),...(correction?{team:correction.team,teamRaw:r.teamRaw??r.team}:{})};
    };
    // A reviewed official ID no longer needs an identity-review warning after linking.
    const identityReview=[...(federation.identityReview||[]),...(world.identityReview||[])].filter(r=>!r.officialId||canonical('wc-athlete-'+r.officialId)==='wc-athlete-'+r.officialId);
    const sourceMatches=[...domesticBase.matches,...federation.matches.filter(r=>!known.has(r.event)),...world.matches.filter(r=>internationalIds.has(r.event))];
    return {loadHealth,notices,missingEvents:[...(world.missingEvents||[]),...(manual.missingEvents||[]).filter(domestic)],events:[...domesticBase.events,...federation.events.filter(e=>!known.has(e.id)),...internationalEvents],
      results:sourceResults.map(remap),
      matches:sourceMatches.map(remap),
      ...(splitReview?{splitDraft:makeSplitDraft(reviewed,aliases,sourceResults,sourceMatches,internationalIds)}:{}),
      distinctAthletePairs:Array.isArray(reviewed.distinctAthletePairs)?reviewed.distinctAthletePairs:[],
      athleteAliases:aliases,athleteDisplayNames:displayNames,identityReview,schedule:federation.schedule||[]};
  }
  const order=['예선 대결','32강','16강','8강','4강','2,3위전','3위결정','결승'];
  const en={'32강':'Round of 32','16강':'Round of 16','8강':'Quarterfinal','4강':'Semifinal','2,3위전':'2nd vs 3rd','3위결정':'Bronze match','결승':'Final'};
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
  const best=values=>{const times=values.filter(valid);return times.length?Math.min(...times):null};
  const attempts=r=>Array.isArray(r.qualificationAttempts)?r.qualificationAttempts:[r.q1,r.q2];
  const bestFor=r=>best([...attempts(r),r.time,r.qualificationResult,r.publishedBest,...Object.values(r.roundRecords||{})]);
  function qualificationSummary(rows){
    const count=Math.max(2,...rows.map(r=>attempts(r).length));
    return {count,individual:rows.some(r=>Array.isArray(r.qualificationAttempts)),result:rows.some(r=>r.qualificationResult!==undefined)};
  }
  function columns(rows){return order.filter(r=>rows.some(x=>Object.prototype.hasOwnProperty.call(x.roundRecords||{},r)));}
  function roundRows(rows){
    const cols=columns(rows);
    return {cols,rows:rows.map(r=>[r.overallRank,r.name,...cols.map(c=>r.roundRecords?.[c]),r.publishedBest??bestFor(r)])};
  }
  function roundTable(rows,lang,tableClass='rank-table',wrapClass='table-scroll'){
    const {cols}=roundRows(rows),t=(ko,english)=>lang==='en'?english:ko;
    if(!cols.length)return '<p class="notice">'+t('공개 성적표에 경기별 대진·라운드 기록이 없습니다. 종합성적에서 확인하세요.','The published results do not include individual matches or round times. See overall results.')+'</p>';
    const time=v=>valid(v)?v.toFixed(3)+' s':esc(v??'—');
    const sorted=[...rows].sort((a,b)=>(a.overallRank??Infinity)-(b.overallRank??Infinity));
    return '<p class="notice">'+t('원본 성적표는 라운드별 개별 기록을 제공합니다. 상대 선수와 레인은 공개되지 않았습니다.','Individual round results are available. Opponents and lanes were not published.')+'</p><div class="'+wrapClass+'"><table class="'+tableClass+'"><thead><tr><th>'+t('순위','Rank')+'</th><th>'+t('선수','Athlete')+'</th>'+cols.map(c=>'<th>'+esc(lang==='en'?en[c]||c:c)+'</th>').join('')+'<th>'+t('최고 기록','Best time')+'</th></tr></thead><tbody>'+sorted.map(r=>'<tr><td>'+esc(r.overallRank??'—')+'</td><td>'+esc(r.name)+'</td>'+cols.map(c=>'<td>'+time(r.roundRecords?.[c])+'</td>').join('')+'<td>'+time(r.publishedBest??bestFor(r))+'</td></tr>').join('')+'</tbody></table></div>';
  }
  // Count the published individual attempts, not the aggregate best/average fields.
  // A tournament with actual pairings uses its match times; a round-only PDF uses its round records.
  function attemptStats(rows,matches){
    const timed=[];let failed=0,falseStarts=0;
    for(const row of rows){
      const paired=matches.filter(m=>m.event===row.event&&m.athlete===row.athlete&&m.gender===row.gender&&m.group===row.group);
      const pairedRounds=new Set(paired.map(m=>m.round));
      const finals=[...paired.map(m=>m.time),...Object.entries(row.roundRecords||{}).filter(([round])=>!pairedRounds.has(round)).map(([,value])=>value)];
      for(const value of [...attempts(row),...finals]){
        if(valid(value)){timed.push(value);continue;}
        const code=String(value??'').trim().toUpperCase();
        if(code==='FS'||code==='FALSE START')falseStarts++;
        else if(['F','FALL','DNF'].includes(code))failed++;
      }
    }
    const total=timed.length+failed+falseStarts;
    const rate=count=>total?100*count/total:null;
    return {total,timed:timed.length,failed,falseStarts,average:timed.length?timed.reduce((sum,time)=>sum+time,0)/timed.length:null,
      successRate:rate(timed.length),failureRate:rate(failed),fsRate:rate(falseStarts)};
  }
  function directMatches(first,second,scopeMatches){
    const key=m=>JSON.stringify([m.event,m.gender,m.group,m.round,m.match]);
    const opponents=new Map(scopeMatches.filter(m=>m.athlete===second).map(m=>[key(m),m]));
    return scopeMatches.filter(m=>m.athlete===first&&opponents.has(key(m))).map(a=>{
      const b=opponents.get(key(a));
      const ranked=m=>Number.isInteger(m.place)&&m.place>0;
      const winner=ranked(a)&&ranked(b)&&a.place!==b.place?(a.place<b.place?first:second):null;
      return {event:a.event,round:a.round,match:a.match,first:a,second:b,winner};
    });
  }
  window.deltaPublicResults={load,attempts,qualificationSummary,roundRows,roundTable,bestFor,attemptStats,directMatches};
})();
