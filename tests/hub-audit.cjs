// Run with: node tests/hub-audit.cjs
// Read-only full-dataset/template checks and deterministic regression fixtures.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.join(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),json=p=>JSON.parse(read(p));
const files=Object.fromEntries(['hub-results','federation-results','manual-results','athlete-aliases','world-speed','world-speed-2020-2021'].map(n=>['/data/'+n+'.json',json('data/'+n+'.json')]));
function client(overrides={}){
 const W={},document={querySelector:()=>null,documentElement:{lang:'ko'}},storage={getItem:()=>null,setItem:()=>{}};
 new Function('window','location','localStorage','fetch','AbortController','setTimeout','clearTimeout',read('js/competition/public-results.js'))(W,{hostname:'fixture.local'},storage,async url=>{const data=url in overrides?overrides[url]:files[url];return {ok:!!data,json:async()=>data}},AbortController,setTimeout,clearTimeout);
 for(const file of ['official-rankings','season-points','route-labels'])new Function('window','document',read('js/competition/'+file+'.js'))(W,document);
 return {W,document,storage};
}
(async()=>{
 const {W,document,storage}=client(),data=await W.deltaPublicResults.load();
 assert(Object.values(data.loadHealth).every(x=>x==='ok'));
 const schools=data.results.filter(r=>r.schoolRegion);
 assert(schools.length>1000);
 assert(schools.every(r=>r.team.endsWith('('+r.schoolRegion+')')&&r.teamRaw));
 for(const team of ['백석고등학교(인천)','신정고등학교(서울)','신정고등학교(부산)','한광고등학교(서울)'])assert(schools.some(r=>r.team===team),team);
 assert(!schools.some(r=>r.team.startsWith('인천백석고')));
 const kang=data.results.filter(r=>r.athlete==='clivo-53-134');
 assert(kang.some(r=>r.team==='원광대 산악부')&&kang.some(r=>r.team==='전주바위오름')&&kang.some(r=>r.team.includes('패밀리')));
 assert(kang.filter(r=>r.teamRaw?.includes('원광대')).every(r=>r.team==='원광대 산악부'));
 const past=data.events.filter(e=>e.date<'2024'&&e.scope!=='international'),oldWorld=data.events.filter(e=>e.date<'2022'&&e.scope==='international');
 assert.equal(past.length,27);assert.equal(oldWorld.length,17);
 assert.equal(data.results.filter(r=>past.some(e=>e.id===r.event)).length,897);
 assert.equal(data.results.filter(r=>oldWorld.some(e=>e.id===r.event)).length,1174);
 for(const e of data.missingEvents)assert(!data.results.some(r=>r.event===e.id));
 const fixture={id:'sclty-123',title:'테스트 스피드 대회',date:'2099-03-15',endDate:'2099-03-16',place:'서울',scope:'regional',source:'https://blog.naver.com/sclty/123',status:'scheduled'};
 const feed=client({'/data/blog-notices.json':{notices:[fixture,{...fixture,source:'javascript:void(0)'}]}});
 const withFeed=await feed.W.deltaPublicResults.load();
 assert.equal(withFeed.notices.length,1);assert.equal(withFeed.results.length,data.results.length);
 // Base points are scaled before the best five are selected. Brackets vary by gender and division.
 {
  const api=W.deltaSeasonPoints,options={year:2026,gender:'남자',division:'일반',matches:data.matches};
  const table=api.calculate(data.events,data.results,options);
  const geum='clivo-100-speed',win=table.find(a=>a.name==='강민수'),second=table.find(a=>a.name==='최상원');
  assert.equal(win.allEvents.find(e=>e.event===geum).points,75);
  assert(!win.events.some(e=>e.event===geum));
  assert.equal(second.events.find(e=>e.event===geum).points,54.5);
  const e={id:'cup',title:'전국대회',scope:'national',date:'2026-04-01'};
  const r={event:'cup',gender:'여자',group:'중등',overallRank:2,roundRecords:{'4강':8.3}};
  const peers=[r,{...r,gender:'남자',roundRecords:{'16강':7.5}},{...r,group:'고등',roundRecords:{'8강':6.9}}];
  assert.equal(api.awardedPoints(r,e,peers),27.25);
  for(const year of [2020,2021,2022,2023,2024,2025,2026,2027])
    assert.equal(api.awardedPoints(r,{...e,date:year+'-04-01'},peers),27.25);
  const archiveTable=api.calculate(data.events,data.results,{...options,year:2025});
  const athlete=archiveTable.find(a=>a.id==='clivo-53-134');
  assert.equal(athlete.allEvents.find(e=>e.event==='jeju-kaf-2025-governor').points,37.5);
  assert.equal(athlete.allEvents.find(e=>e.event==='busan-kaf-2025-geumjeong').points,65);
  assert.equal(athlete.events.length,Math.min(5,athlete.allEvents.length));
  for(const title of ['전국체전','전국선수권','회장배','고미영컵','제17회 코오롱스포츠컵 전국 청소년 스포츠클라이밍대회'])
    assert.equal(api.awardedPoints(r,{...e,title},peers),title.startsWith('전국')?805:109);
  assert.equal(api.awardedPoints(r,{...e,scope:'regional'},peers),0);
  assert.equal(api.domesticRule(r,e,[]).reason,'pending');
  assert.equal(api.awardedPoints(r,e,[{...r,roundRecords:{'결승':8.4}}]),0);
 }
 const archive=files['/data/manual-results.json'];const added=archive.events.filter(e=>e.date.startsWith('2025'));assert.equal(added.length,10);const ids=new Set(added.map(e=>e.id));assert.equal(archive.results.filter(r=>ids.has(r.event)).length,344);
 for(const id of ['gg-kaf-2025-provincial','gb-kaf-2025-pohang-youth','gw-kaf-2025-governor']){assert(data.missingEvents.some(e=>e.id===id));assert(!data.results.some(r=>r.event===id));assert(!data.events.some(e=>e.id===id));}
 const jeju=data.results.find(r=>r.event==='jeju-kaf-2025-governor'&&r.athlete==='clivo-53-134');assert.equal(jeju.overallRank,1);assert.equal(jeju.roundRecords['결승'],5.82);assert.equal(data.events.find(e=>e.id===jeju.event).finalsDate,'2025-03-23');
 const busan=data.results.find(r=>r.event==='busan-kaf-2025-geumjeong'&&r.athlete==='clivo-53-134');assert.equal(busan.overallRank,4);assert.equal(busan.roundRecords['8강'],5.38);assert.equal(busan.roundRecords['3위결정'],'FS');
 const champ=data.results.find(r=>r.event==='central-2025-championship'&&r.athlete==='clivo-53-134');assert.equal(champ.overallRank,9);assert.equal(W.deltaPublicResults.bestFor(champ),null);

 const domestic24=data.events.filter(e=>e.date.startsWith('2024')&&!W.deltaSeasonPoints.isInternational(e));
 const ids24=new Set(domestic24.map(e=>e.id)),rows24=data.results.filter(r=>ids24.has(r.event));
 assert.equal(ids24.size,10);assert.equal(rows24.length,345);
 const missing24=data.missingEvents.filter(e=>e.date.startsWith('2024')&&!W.deltaSeasonPoints.isInternational(e));
 assert.equal(missing24.length,5);assert(missing24.every(e=>!ids24.has(e.id)&&!data.results.some(r=>r.event===e.id)));
 assert.equal(new Set(rows24.map(r=>r.event+'|'+r.athlete)).size,345);
 const hanok24=rows24.filter(r=>r.event==='jb-kaf-2024-hanok');
 for(const [gender,count] of [['남자',16],['여자',12]]){
  const division=hanok24.filter(r=>r.gender===gender).sort((a,b)=>a.overallRank-b.overallRank);
  assert.equal(division.length,count);
  assert.equal(division.filter(r=>'8강' in r.roundRecords).length,8);
  assert.equal(W.deltaSeasonPoints.domesticRule(division[0],domestic24.find(e=>e.id===division[0].event),division).factor,0.5);
 }
 assert.equal(hanok24.find(r=>r.bib==='185').roundRecords['8강'],'IRM');
 assert.equal(hanok24.find(r=>r.bib==='088').roundRecords['8강'],'DNS');
 assert.equal(hanok24.find(r=>r.bib==='099').roundRecords['3위결정'],11.99);
 assert.equal(hanok24.find(r=>r.bib==='180').time,null);
 const season24=W.deltaSeasonPoints.calculate(data.events,data.results,{year:2024,gender:'남자',division:'일반',matches:data.matches});
 const sample24=season24.find(a=>a.id==='clivo-53-134');
 assert.equal(sample24.events.find(e=>e.event==='gj-kaf-2024-kimhongbin').points,41.5);
 assert.equal(sample24.events.find(e=>e.event==='central-2024-festival').points,495);
 assert.equal(sample24.points,1231.5);
 for(const division of ['유스A','유스B','주니어'])for(const gender of ['남자','여자']){
  const youth=W.deltaSeasonPoints.calculate(data.events,data.results,{year:2024,gender,division,matches:data.matches});
  assert.equal(youth[0].points,150);
 }
 const future=client({'/data/world-speed.json':{...files['/data/world-speed.json'],events:[...files['/data/world-speed.json'].events,{id:'test-future-season',date:'2099-01-01',scope:'international'}]}});assert((await future.W.deltaPublicResults.load()).events.some(e=>e.id==='test-future-season'));
 const fail=client({'/data/world-speed.json':null});assert.equal((await fail.W.deltaPublicResults.load()).loadHealth.world,'failed');
 const blackout=client(Object.fromEntries(Object.keys(files).map(k=>[k,null])));assert(Object.values((await blackout.W.deltaPublicResults.load()).loadHealth).every(x=>x==='failed'));
 assert.equal(W.deltaPublicResults.directMatches('wc-athlete-13034','wc-athlete-14963',data.matches).find(m=>m.event==='world-1483'&&m.round==='결승').winner,'wc-athlete-13034');
 const official=json('data/official-world-ranking.json'),historical=json('data/historical-world-ranking.json');
 assert(W.deltaOfficialRanking.valid(official));assert(W.deltaOfficialRanking.referenceValid(historical));
 // Approved domestic identity groups. Keep unrelated namesakes separate.
 const reviewedGroups=[["권상혁", "clivo-49-189-209", ["kaf-athlete-c90d3591a2bb20f933"]],
  ["김동균", "clivo-53-122", ["kaf-athlete-54a6b95617a32ea07a"]],
  ["김동준", "clivo-53-131", ["kaf-athlete-6cfa07260b3a68f1b9", "kaf-athlete-7c2772d321ade385ea", "kaf-athlete-be7b3a50a04023f4f2"]],
  ["김상욱", "kaf-athlete-b92622fc0c93cde215", ["kaf-athlete-40a7062d39ba439888"]],
  ["김세현", "clivo-53-135", ["kaf-athlete-ecc797f4ec23bf3ac9"]],
  ["김수엽", "clivo-69-259-202", ["kaf-athlete-0725a868d6be989789"]],
  ["김애경", "kaf-athlete-f03c0d299891b5c1d7", ["kaf-athlete-d251158b7fccae2098"]],
  ["김지혜", "kaf-athlete-d634beaa97be509e3f", ["kaf-athlete-7ab8c2122477c4ffeb"]],
  ["김진아", "kaf-athlete-0fde3915faf35952ee", ["kaf-athlete-d1ebf2f282b6c6e8f8"]],
  ["김현빈", "kaf-athlete-d1218f45d8aed5ba21", ["kaf-athlete-90683dd2b1ab99f357"]],
  ["김현빈", "kaf-athlete-386d464a60cbc9395b", ["kaf-athlete-db94e9414e1c2330fa"]],
  ["노윤서", "clivo-47-174-608", ["kaf-athlete-ad6eece57a72b4f65f"]],
  ["노희주", "clivo-53-215", ["kaf-athlete-11bf52c57c89aa212e"]],
  ["류영기", "clivo-46-163-159", ["kaf-athlete-62bf8cc334811c938c", "kaf-athlete-af9d3467c9771c3c05", "kaf-athlete-f22f0c34b4e71ca0c5"]],
  ["문태웅", "clivo-53-101", ["kaf-athlete-ba1c52c14a5ac40049"]],
  ["박민지", "kaf-athlete-be7146911e46300d9e", ["kaf-athlete-4912ef9ca288beddbb"]],
  ["박성은", "kaf-athlete-46be2704929272f424", ["kaf-athlete-667f2ce14f5c9d5a5b"]],
  ["박은송", "clivo-47-174-601", ["kaf-athlete-89f3f92d689a4eaa66"]],
  ["박정제", "clivo-49-189-197", ["kaf-athlete-0d802fab1a041f3c60"]],
  ["박현채", "clivo-46-163-171", ["kaf-athlete-4bb841aea16d785b64"]],
  ["서현우", "clivo-49-189-172", ["kaf-athlete-29d60575407c0a73d2", "kaf-athlete-f26d455f5103a518cc"]],
  ["안준서", "kaf-athlete-86e1825090e160aaa8", ["kaf-athlete-2d7f1d16011603a7aa"]],
  ["이민준", "kaf-athlete-da47167fac7f551355", ["kaf-athlete-5da30b68860666eee7"]],
  ["이상진", "kaf-athlete-dcf0db27d90b468391", ["kaf-athlete-b789997b87d08b38c0"]],
  ["이연정", "clivo-49-190-364", ["kaf-athlete-a9d0169c13a74505c1"]],
  ["이효주", "kaf-athlete-13c88e7ba664ae0e66", ["kaf-athlete-93c45017ebe7db9eb6"]],
  ["임지연", "clivo-49-190-301", ["kaf-athlete-0f5513ea8ac322279d", "kaf-athlete-f586188314c41ae780"]],
  ["정채승", "clivo-47-173-529", ["kaf-athlete-9f6886c90444591cf4"]],
  ["정호영", "kaf-athlete-4a03242cc7c4c2eece", ["kaf-athlete-e297872dd76ce4b5d6"]],
  ["진민승", "clivo-47-175-714", ["kaf-athlete-c8bac17bc25f4838ee"]],
  ["채성준", "kaf-athlete-114987191018164aa4", ["kaf-athlete-657cc390b302fb6487"]],
  ["최수혁", "kaf-athlete-6ab2f3be56f0f5f5ef", ["kaf-athlete-2988337319b4977940"]],
  ["하승민", "clivo-49-189-189", ["kaf-athlete-334d12ce1aaebc41b8", "kaf-athlete-b15280d2afdcae1956"]],
  ["하은호", "clivo-53-128", ["kaf-athlete-2eb31760a9e73227e8"]],
  ["황동자", "kaf-athlete-7798b7aaf074e881a5", ["kaf-athlete-c3d81d2b61c67ef8c3"]]];
 const schoolTransfers=[["하은호", "clivo-53-128", ["kaf-athlete-be9247a9cb63914060"]],
  ["안상현", "clivo-53-129", ["kaf-athlete-d5e139d7eb4a4a5377", "kaf-athlete-7e3a47499e65a18183"]],
  ["서현우", "clivo-49-189-172", ["kaf-athlete-ee8ffe2e5e57f68b82"]],
  ["문태웅", "clivo-53-101", ["kaf-athlete-4bec07d1ded4158eb9"]],
  ["노희주", "clivo-53-215", ["kaf-athlete-d26b4bf5a05c588858"]],
  ["정의연", "clivo-53-212", ["kaf-athlete-50a8363f9eda683a89", "kaf-athlete-e97be0de6d49354cce"]],
  ["심규찬", "kaf-athlete-46c0f217ecee625e40", ["kaf-athlete-4f6c5fab02da2b8340"]],
  ["조상현", "kaf-athlete-a7583fa7ef8d1687a3", ["kaf-athlete-c96848455134d45689"]],
  ["이효주", "kaf-athlete-13c88e7ba664ae0e66", ["kaf-athlete-e2b645ceb8af92ea61"]]];
 schoolTransfers.push(["강성현", "clivo-47-175-704", ["kaf-athlete-deee6c4fc48222974b"]],
  ["박나은", "clivo-47-176-803", ["kaf-athlete-675fe1855f911b888d"]],
  ["박연우", "clivo-69-260-512", ["kaf-athlete-53b8d3920e1e54e22c"]],
  ["박지우", "clivo-69-260-501", ["kaf-athlete-38c7e8a88b60336352"]],
  ["손준혁", "clivo-46-163-176", ["kaf-athlete-1c794f613ee611ddc8"]],
  ["유인우", "clivo-69-259-218", ["kaf-athlete-6d3677fe606f3af357"]],
  ["유지한", "clivo-69-259-217", ["kaf-athlete-4b0f098b5fc544ec2b"]],
  ["최시온", "kaf-athlete-079c36e54ccccd3a78", ["kaf-athlete-8bc8230bc66fa8e4e8"]],
  ["허은우", "clivo-46-163-160", ["kaf-athlete-8aa5c8bb5a73498b9e"]],
  ["김동균", "clivo-53-122", ["kaf-athlete-f3228c578f691c9db0"]],
  ["박현채", "clivo-46-163-171", ["kaf-athlete-071b60ed9af8b3aa43"]],
  ["안준서", "kaf-athlete-86e1825090e160aaa8", ["kaf-athlete-76090e01522e232162"]],
  ["진민승", "clivo-47-175-714", ["kaf-athlete-a54707dc1df82615a8"]]);
 for(const [name] of schoolTransfers)assert.equal(new Set(data.results.filter(r=>r.name===name).map(r=>r.athlete)).size,1,name);
 reviewedGroups.push(...schoolTransfers,
  ["송현우", "kaf-athlete-ecaa7888743d05f5e6", ["wc-athlete-13560"]],
  ["조상현", "kaf-athlete-a7583fa7ef8d1687a3", ["wc-athlete-2079"]],
  ["박서연", "kaf-athlete-5b7bfd37ad1228ca8f", ["wc-athlete-2105", "kaf-athlete-d96cbba41ac0ea80d8", "kaf-athlete-069b46aa2b0b23f5d4"]],
  ["김혜빈", "kaf-athlete-a26fdeb0071bdf5c9d", ["wc-athlete-11819"]],
  ["정예진", "kaf-athlete-7516c74b7fad66d987", ["wc-athlete-11377"]],
  ["고홍구", "kaf-athlete-c51fe05301544d58dc", ["wc-athlete-14028"]],
  ["송윤찬", "kaf-athlete-872dc6d6b81081ef12", ["wc-athlete-14018"]],
  ["이효주", "kaf-athlete-13c88e7ba664ae0e66", ["wc-athlete-13160"]],
  ["박민지", "kaf-athlete-be7146911e46300d9e", ["wc-athlete-14025"]],
  ["오가영", "kaf-athlete-dec72f7f9ef2626d53", ["wc-athlete-13556"]],
  ["강도연", "kaf-athlete-e04b606d073328cab1", ["wc-athlete-15022"]],
  ["노현승", "kaf-athlete-9b22e4b8542f98b34e", ["wc-athlete-15031"]],
  ["원종은", "kaf-athlete-ad3d92c3f6837cee2c", ["wc-athlete-15024"]],
  ["이하율", "kaf-athlete-0a7263be7991090694", ["wc-athlete-16219"]],
  ["정호영", "kaf-athlete-4a03242cc7c4c2eece", ["wc-athlete-16496"]],
  ["류영기", "clivo-46-163-159", ["kaf-athlete-4a2464466108133553"]],
  ["조진용", "clivo-49-189-174", ["kaf-athlete-78b89017cd37c90065"]],
  ["김영현", "clivo-49-189-203", ["kaf-athlete-850280bf76c99980c3"]],
  ["박민수", "clivo-49-189-185", ["kaf-athlete-c5601f3c95f8b96aa4"]],
  ["이승찬", "clivo-49-189-132", ["kaf-athlete-96c145432ca00de8e7"]],
  ["황예준", "kaf-athlete-bb8db78fdc4c4bc178", ["kaf-athlete-29e161d52a25894424"]]);
 for(const [name,id,oldIds] of reviewedGroups){
  for(const old of oldIds){
   assert.equal(data.athleteAliases[old],id);
   assert(!data.results.some(r=>r.athlete===old));
   assert(!data.matches.some(m=>m.athlete===old));
  }
  const domesticRows=data.results.filter(r=>r.athlete===id&&!r.event.startsWith('world-'));
  assert(domesticRows.length>0&&domesticRows.every(r=>r.name===name));
  assert.equal(new Set(domesticRows.map(r=>r.event+'|'+r.group)).size,domesticRows.length);
 }
 for(const [name,count] of [['김현빈',4],['이민준',4],['서현우',1],['박서연',1],['이승찬',3],['박민수',3],['김동준',1],['임지연',1]]){
  assert.equal(new Set(data.results.filter(r=>r.name===name&&!r.event.startsWith('world-')).map(r=>r.athlete)).size,count);
 }
 const mergePairs=[['11366','13563'],['18439','16565'],['2217','14613'],['14470','11377'],['14121','10798']];
 for(const [alias,canonical] of mergePairs){
  const a='wc-athlete-'+alias,c='wc-athlete-'+canonical;
  const target=data.athleteAliases[c]||c;assert.equal(data.athleteAliases[a],target);assert(!data.results.some(r=>r.athlete===a));
  const sources=files['/data/world-speed.json'].results.filter(r=>[a,c].includes(r.athlete));
  assert(sources.some(r=>r.athlete===a)&&sources.some(r=>r.athlete===c));
  assert.equal(data.results.filter(r=>r.athlete===target&&sources.some(src=>src.event===r.event)).length,sources.length);
  for(const snapshot of [official,...Object.values(official.history||{}),...Object.values(historical.history||{})])
   for(const gender of ['남자','여자'])assert(!W.deltaOfficialRanking.profile(snapshot,target,gender,data.athleteAliases).ambiguous);
 }

 for(const link of json('data/historical-world-ranking-links.json').links)assert(historical.history[link.year][link.gender].some(r=>r.id===link.id&&r.name===link.name&&r.country===link.country));
 const body=read('hub/index.html').split('<script>').at(-1).split('</script>')[0];new Function(body);
 const definitions=body.slice(0,body.indexOf('function fitCompactTables'))+body.slice(body.indexOf('function dataHealthNotice'),body.indexOf('function render(scroll'))+body.slice(body.indexOf('function hubState'),body.indexOf('let hubReady=false'))+body.slice(body.lastIndexOf('const labels={'),body.indexOf('function translate('));
 // Exercise the same parsers used by the personal competition entry UI, not a parallel implementation.
 const log=read('js/competition/athletes.js');
 const parserSource=log.slice(log.indexOf('const t=dlText'),log.indexOf('// 한글 이름의 영문 표기'))+log.slice(log.indexOf('const stageOrder='),log.indexOf('function deriveRanks'))+log.slice(log.indexOf('function parseMatches('),log.indexOf('function resolveMatchAthlete'));
 const parser=new Function('window','dlText','esc',parserSource+';return {parse,parseMatches,roundCode,sameAthlete}')(W,(ko,en)=>ko,String);
 const teamCode=read('js/competition/teams.js');
 const suite=`
 dataset=input;officialRanking=official;historicalRanking=historical;officialRankingLoading=historicalRankingLoading=false;rebuild();
 {
  let teamAccess=false,teamEdit=true;
  ${teamCode.slice(teamCode.indexOf('function reviewKeys'),teamCode.indexOf('function filterReviews'))}
  assert.equal(reviewPanel(),'');
  teamAccess=true;teamEdit=false;assert.equal(reviewPanel(),'');
  teamEdit=true;
  const panel=reviewPanel();
  assert(panel.includes('선수 중복 검토')&&panel.includes('김혜성')&&!panel.includes('박서연 / 박서연'));
  const sample=[{id:'a',name:'정호영',gender:'남자'},{id:'b',name:'Hoyoung JUNG',gender:'남자'},{id:'c',name:'정호영',gender:'여자'}];
  const pair=reviewPairs(sample,()=>[]);
  assert.equal(pair.length,1);assert.equal(pair[0].type,'영문 대조');
  const shared=reviewPairs(sample,id=>[{athlete:id,event:events[0].id}]);
  assert.equal(shared[0].type,'동일 대회');assert.notEqual(shared[0].signature,pair[0].signature);
  assert.equal(personRows(canonicalAthleteId('wc-athlete-2105')).length,13);
  for(const name of ['Seoyeon PARK','박서연','Yejin Jung','정예진']){
   query=name;assert.equal(athletes.filter(athleteQuery).length,1,name);
  }
  query='';
 }
 const teamHistory=profileAffiliations(profileRows('clivo-53-212'));
 assert(teamHistory.every(p=>/^[0-9]{4}$/.test(p.start)&&/^[0-9]{4}$/.test(p.end)));
 assert.equal(teamHistory[0].team,'월출마당산악회');
 assert.equal(teamHistory[1].team,'조선대학교(광주)');
 assert.equal(teamHistory[2].team,'조선대학교 산악회');
 assert.equal(teamHistory[1].end,'2025');assert.equal(teamHistory[2].end,'2025');
 const summary={screens:0,profiles:0,csv:0,rankings:0};let exported;
 hubScope='국내';year='2025';scope='전체';eventDivisionFilter='전체';query='';const archiveList=eventItems();for(const name of ['경기도체육대회','포항 전국 청소년','강원특별자치도지사배'])assert(archiveList.includes(name));assert(archiveList.includes('결과 없음'));year='2024';
 const sbHistory=personRows('clivo-53-134'),sbChart=profileTrend(sbHistory);
 const sbYears=html=>Array.from(html.matchAll(/class="profile-sb-year">([0-9]{4})/g),m=>m[1]);
 const yearsFound=sbYears(sbChart);
 assert.equal(yearsFound.join(','),'2026,2025,2024,2023,2022,2021,2020');
 assert.equal(sbYears(sbChart.split('<details')[0]).length,3);
 assert(!profileTrend(sbHistory.filter(r=>ev(r.event).date>='2024')).includes('<details'));
 assert(!profileTrend(sbHistory.filter(r=>['2024','2026'].includes(ev(r.event).date.slice(0,4)))).includes('profile-sb-delta'));
 const savedNotices=dataset.notices;dataset.notices=[{id:'sclty-123',title:'테스트 스피드 대회',date:'2099-03-15',endDate:'2099-03-16',place:'서울',scope:'regional',type:'지역대회',source:'https://blog.naver.com/sclty/123',status:'scheduled'}];
 year='2099';assert(resultYears().includes(year));assert(eventItems().includes('개최 예정'));hubScope='국제';assert(!eventItems().includes('테스트 스피드 대회'));hubScope='국내';dataset.notices=savedNotices;year='2024';
 const events24=eventItems();for(const name of ['김홍빈컵','고미영컵','서울특별시장기','한옥마을배','포항 전국 청소년'])assert(events24.includes(name),name);
 assert(events24.includes('결과 없음'));year='전체';
 download=(name,rows)=>{exported=rows};
 for(const q of ['강민수','Minsu KANG','KANG MINSU','강 민수']){query=q;assert(athletes.filter(athleteQuery).some(a=>a.name==='강민수'));}
 assert(searchDomestic({rankingOnly:true,country:'KOR'}));assert(!searchDomestic({rankingOnly:true,country:'JPN'}));
 query="";const koreaCount=athletes.filter(searchDomestic).length;
 assert(koreaCount>0&&koreaCount<athletes.length);
 for(const type of ['국내 선수','국외 선수']){
  searchType=type;const html=searchMarkup();
  assert(html.includes(type+' ('+(type==='국내 선수'?koreaCount:athletes.length-koreaCount)+')'));
  assert(!html.includes(type==='국내 선수'?'국외 선수 (':'국내 선수 ('));assert(!html.includes('대회 ('));
 }
 searchType='전체';query='강민수';assert(searchMarkup().includes('국내 선수 ('));query='';
 query='European Games Krakow';assert(searchMarkup().includes('European Games Krakow'));query='';
 const gg=events.find(e=>e.id==='gg-kaf-2026-sports-council');assert(cardEvent(gg).includes(new Set(byEvent.get(gg.id).map(r=>r.athlete)).size+'명'));
 dataset.loadHealth={world:'failed'};assert(dataHealthNotice().includes('국제대회 성적'));dataset.loadHealth={};
 page='event';eventId=gg.id;gender='여자';group=groupsFor(byEvent.get(gg.id).filter(r=>r.gender===gender))[0];const shared=new URL(hubUrl(),location.href);assert.equal(shared.searchParams.get('gender'),'women');assert.equal(shared.searchParams.get('division'),group);const expected=group;gender='남자';group='일반';applySharedFilters(shared.searchParams);assert.equal(gender,'여자');assert.equal(group,expected);
 page='rankings';rankingMode='record';gender='여자';group='고등';const rankingLink=new URL(hubUrl(),location.href);assert.equal(rankingLink.searchParams.get('gender'),'women');assert.equal(rankingLink.searchParams.get('division'),'고등');
 for(const e of events){eventId=e.id;for(const div of new Set(byEvent.get(e.id).map(r=>r.gender+'|'+r.group))){[gender,group]=div.split('|');for(tab of ['overall','qualification','tournament','points']){eventDetail();summary.screens++;if(!isPartialDivision()||['overall','points'].includes(tab)){selectedCSV();assert(exported.every(r=>r.length===exported[0].length));summary.csv++;if(!isPartialDivision()&&exported.length>1){try{if(tab==='tournament'){const matches=parser.parseMatches(csvString(exported));for(const match of matches)assert(match.athletes.length>=1&&parser.roundCode(match.round));}else if(tab==='qualification'||tab==='overall'){const rows=parser.parse(csvString(exported));assert.equal(rows.length,exported.length-1);if(tab==='qualification')assert(rows.every(r=>r.rank===''));} }catch(e){throw Error(eventId+' / '+gender+' / '+group+' / '+tab+': '+e.message);}}}}}}
 for(const a of athletes){athleteId=a.id;athleteProfileYear='전체';athleteProfileScope='전체';athleteOpponent='';officialProfileYear='current';athleteDetail();summary.profiles++;}
 for(const mode of ['points','record','official'])for(const sc of ['국내','국제'])for(const g of ['남자','여자'])for(const y of [...years(),'current']){if(sc==='국내'&&mode==='official')continue;hubScope=sc;rankingMode=mode;gender=g;group='일반';season=y;worldRankingYear=y;rankingCountry='전체';rankingPage();summary.rankings++;}
 language='en';eventId=gg.id;gender='남자';group='일반';tab='overall';selectedCSV();assert.equal(exported[0][0],'Rank');assert(cardEvent(gg).includes('athletes'));
 return summary;
 `;
 const legacy=parser.parseMatches('라운드,경기 ID,선수,루트,승패 순위,기록\n16강,H1,Test Athlete,A,1,5.25\n16강,H1,Opponent,B,2,5.50\n8강,,Test Athlete,,,5.30');
 assert.equal(legacy[0].round,'Round of 16');assert.equal(legacy[0].athletes[1].time,'5.50');assert.equal(legacy[1].athletes.length,1);assert.equal(legacy[1].athletes[0].place,null);
 assert(parser.sameAthlete({name:'Test Athlete',bib:'12'},legacy[0].athletes[0]));assert(!parser.sameAthlete({name:'Test Athlete',athleteId:'a'},{name:'Test Athlete',athleteId:'b'}));
 const en=parser.parseMatches('Round,Match ID,Athlete,Route,Match position,Time,Bib,Athlete ID\n16강,H1,Test Athlete,A,1,5.25,12,a\n16강,H1,Opponent,B,2,5.50,13,b');assert.equal(en[0].athletes[0].athleteId,'a');
 const result=new Function('window','document','localStorage','location','input','official','historical','assert','parser',definitions+suite)(W,document,storage,{href:'https://fixture.local/hub/',protocol:'https:'},data,official,historical,assert,parser);
 console.log('DELTA HUB regression checks passed:',result);
})().catch(e=>{console.error(e);process.exitCode=1});
