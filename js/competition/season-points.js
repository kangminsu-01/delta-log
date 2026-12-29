(function(root){
  'use strict';
  const youthGroups=new Set(['초등저','초등고','초등','중등','고등','중고등','학생','유소년','청소년','U13','U15','U17','U19','U21']);
  // World Ranking regulation, Table 1; 2026 Asia Speed strength = 1.5 (men and women).
  const world=[1000,805,690,610,545,495,455,415,380,350,325,300,280,260,240,220,205,185,170,155,145,130,120,105,95,84,73,63,56,48,42,37,33,30,27,24,21,19,17,15,14,13,12,11,11,10,9,9,8,8,7,7,7,6,6,6,5,5,5,4,4,4,4,3,3,3,3,3,2,2,2,2,2,2,1,1,1,1,1,1];
  const asia=[150,109,83,65,50,38,28,19,12,6];
  const championship=[300,230,187,156,131,112,96,81,69,58,49,41,34,28,22,17,13,9,6,3];
  const challenger=[150,115,94,78,66,56,48,41,35,29,25,21,17,14,11,9,7,5,3,2];
  // DELTA HUB compares calendar seasons using the same 2026 speed factors.
  const scale={A:world,B:asia,world,asia,championship,challenger,
    europe:[138,100,76,59,45,35,26,18,11,5],
    americas:[125,91,69,54,41,31,23,16,10,5],
    oceania:[113,82,63,49,37,28,21,15,9,4],
    euroChamp:[275,211,171,143,120,103,88,75,63,53,45,38,31,26,20,16,12,8,5,3],
    americaChamp:[250,192,156,130,109,93,80,68,57,49,41,34,28,23,18,14,11,7,5,2],
    oceanChamp:[225,173,140,117,99,84,72,61,52,44,37,31,26,21,17,13,10,7,4,2]};
  const cups=['asia','europe','americas','oceania'];
  const continentals=[...cups,'championship','euroChamp','americaChamp','oceanChamp'];
  const rankingDivision=d=>({U19:'고등',U15:'중등',U13:'초등'})[d]||d;
  const eligibleDivision=d=>d==='일반'||youthGroups.has(d);
  const isInternational=e=>!!e&&(e.scope==='international'||e.type==='국제대회');
  const isNational=e=>!!e&&!isInternational(e)&&(e.scope?e.scope==='national':e.type==='전국대회');
  function eventGrade(event,division){
    if(!isNational(event)||!eligibleDivision(division))return null;
    const title=String(event.title||'').replace(/\s+/g,'');
    return /전국(?:스포츠클라이밍)?선수권(?:대회)?|전국체육대회|전국체전/.test(title)&&!/대표선발|선발전/.test(title)?'A':'B';
  }
  function internationalGrade(event,division){
    if(!isInternational(event)||division!=='일반')return null;
    if(['world','asia','championship','challenger'].includes(event.rankingType))return event.rankingType;
    const title=event.title||'';
    if(/Youth|University|Juniors/i.test(title))return null;
    if(/World Cup|World Championships?\b/i.test(title))return 'world';
    const region=/Europe/i.test(title)?'europe':/America/i.test(title)?'americas':/Oceania/i.test(title)?'oceania':/Asia/i.test(title)?'asia':null;
    if(!region)return null;
    if(/Championship/i.test(title))return {asia:'championship',europe:'euroChamp',americas:'americaChamp',oceania:'oceanChamp'}[region];
    return /Cup|Series/i.test(title)?region:null;
  }
  function pointsFor(rank,grade){
    if(!Number.isInteger(rank)||rank<1)return 0;
    return scale[grade]?.[rank-1]||0;
  }
  // A bracket belongs to a single published division. Never infer it from entry count.
  function domesticRule(row,event,rows,matches=[]){
    const grade=eventGrade(event,row.group);
    if(!grade)return {factor:0,reason:'excluded'};
    if(Number(event.date?.slice(0,4))<2026)return {factor:1,reason:'legacy'};
    const title=String(event.title||'').replace(/\s+/g,'');
    if(grade==='A'||/고미영컵|코오롱(?:스포츠)?컵|(?:^|제?\d+회|대한산악연맹)회장배(?:전국)?(?:청소년|스포츠클라이밍|$)/.test(title))
      return {factor:1,reason:'protected'};
    const same=x=>x.event===row.event&&x.gender===row.gender&&x.group===row.group;
    const stages=new Set();
    for(const m of matches)if(same(m))stages.add(m.round);
    for(const r of rows)if(same(r))for(const [round,value] of Object.entries(r.roundRecords||{})){
      if(value!=null&&!['','-','—'].includes(String(value).trim()))stages.add(round);
    }
    for(const [round,factor] of [['64강',1],['32강',1],['16강',1],['8강',0.5],['4강',0.25],['결승',0]])
      if(stages.has(round))return {factor,reason:'bracket',round};
    return {factor:0,reason:'pending'};
  }
  function awardedPoints(row,event,rows,matches=[],rule){
    const grade=isInternational(event)?internationalGrade(event,row.group):eventGrade(event,row.group);
    if(!grade||row.rankDisputed||!Number.isInteger(row.overallRank))return 0;
    if(isInternational(event)){
      const peers=rows.filter(r=>r.event===row.event&&r.group===row.group&&r.gender===row.gender);
      if(continentals.includes(grade)&&(peers.filter(r=>r.overallRank!=null).length<10||new Set(peers.filter(r=>r.overallRank!=null).map(r=>r.country||r.region)).size<2))return 0;
      const ties=peers.filter(r=>r.overallRank===row.overallRank).length||1;
      return Math.floor(Array.from({length:ties},(_,i)=>pointsFor(row.overallRank+i,grade)).reduce((a,b)=>a+b,0)*100/ties)/100;
    }
    return pointsFor(row.overallRank,grade)*(rule||domesticRule(row,event,rows,matches)).factor;
  }
  function calculate(events,results,{year,gender,division,scope='domestic',matches=[]}){
    if(!eligibleDivision(division))return [];
    const international=scope==='international',eventMap=new Map(events.map(e=>[e.id,e])),standings=new Map(),rules=new Map();
    for(const row of results){
      if(row.gender!==gender||(international?row.group!==division:rankingDivision(row.group)!==rankingDivision(division)))continue;
      const event=eventMap.get(row.event);
      if(!event||!event.date.startsWith(String(year))||isInternational(event)!==international)continue;
      const grade=international?internationalGrade(event,row.group):eventGrade(event,row.group);
      if(!grade)continue;
      const key=JSON.stringify([row.event,row.group]);
      if(!international&&!rules.has(key))rules.set(key,domesticRule(row,event,results,matches));
      const points=awardedPoints(row,event,results,matches,rules.get(key));
      if(!points)continue;
      if(!standings.has(row.athlete))standings.set(row.athlete,{id:row.athlete,name:row.name,aPoints:0,bPoints:0,points:0,events:[]});
      const athlete=standings.get(row.athlete),prior=athlete.events.find(e=>e.event===row.event);
      const entry={event:row.event,title:event.title,date:event.date,grade,rank:row.overallRank,points};
      if(!prior)athlete.events.push(entry);
      else if(prior.points<points)athlete.events[athlete.events.indexOf(prior)]=entry;
    }
    const rows=[...standings.values()].map(a=>{
      a.events.sort((x,y)=>y.points-x.points||y.date.localeCompare(x.date)||x.event.localeCompare(y.event));
      let lower=0;
      const selected=a.events.filter(e=>!international||!(cups.includes(e.grade)||e.grade==='challenger')||++lower<=3).slice(0,international?6:5);
      return {...a,allEvents:a.events,events:selected,aPoints:selected.filter(e=>e.grade==='A').reduce((n,e)=>n+e.points,0),bPoints:selected.filter(e=>e.grade==='B').reduce((n,e)=>n+e.points,0),points:Math.round(selected.reduce((n,e)=>n+e.points,0)*100)/100};
    }).sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));
    let rank=0;return rows.map((r,i)=>{if(i===0||r.points!==rows[i-1].points)rank=i+1;return {...r,rank}});
  }
  const api={domesticRule,eligibleDivision,rankingDivision,isNational,isInternational,eventGrade,internationalGrade,pointsFor,awardedPoints,calculate};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.deltaSeasonPoints=api;
})(typeof window!=='undefined'?window:globalThis);
