(function(root){
  'use strict';
  const youthGroups=new Set(['초등저','초등고','초등','중등','고등','중고등','학생','유소년','청소년','U15','U17','U19','U21']);
  const firstEight=[100,80,70,65,60,55,50,45];
  // The published competition definitions equate U19, U15 and U13 with
  // high school, middle school and elementary respectively. U17 mixes ages.
  function rankingDivision(division){
    return ({U19:'고등',U15:'중등',U13:'초등'})[division]||division;
  }
  function eligibleDivision(division){
    return division==='일반'||youthGroups.has(division);
  }
  function isNational(event){
    if(!event)return false;
    return event.scope ? event.scope==='national' : event.type==='전국대회';
  }
  function eventGrade(event,division){
    if(!isNational(event)||!eligibleDivision(division))return null;
    const title=String(event.title||'').replace(/\s+/g,'');
    if(division==='일반'){
      return /전국(?:스포츠클라이밍)?선수권대회|전국체육대회/.test(title)&&!/대표선발|선발전/.test(title)?'A':'B';
    }
    const youthChampionship=/코오롱(?:스포츠)?컵|고미영컵/.test(title)||(/회장배/.test(title)&&/전국/.test(title)&&/청소년/.test(title));
    return youthChampionship?'A':'B';
  }
  function pointsFor(rank,grade){
    if(!Number.isInteger(rank)||rank<1||rank>50||!['A','B'].includes(grade))return 0;
    const base=rank<=firstEight.length?firstEight[rank-1]:51-rank;
    return grade==='A'?base*10:base;
  }
  function calculate(events,results,{year,gender,division}){
    if(!eligibleDivision(division))return [];
    const eventMap=new Map(events.map(event=>[event.id,event]));
    const standings=new Map();
    const counted=new Set();
    for(const row of results){
      if(row.gender!==gender||rankingDivision(row.group)!==rankingDivision(division))continue;
      const event=eventMap.get(row.event);
      if(!event||!event.date.startsWith(String(year)))continue;
      const grade=eventGrade(event,row.group);
      const points=pointsFor(row.overallRank,grade);
      if(!points)continue;
      const key=JSON.stringify([row.athlete,row.event]);
      if(counted.has(key))continue;
      counted.add(key);
      if(!standings.has(row.athlete))standings.set(row.athlete,{id:row.athlete,name:row.name,aPoints:0,bPoints:0,points:0,events:[]});
      const athlete=standings.get(row.athlete);
      if(grade==='A')athlete.aPoints+=points;
      else athlete.bPoints+=points;
      athlete.points+=points;
      athlete.events.push({event:row.event,title:event.title,date:event.date,grade,rank:row.overallRank,points});
    }
    const rows=[...standings.values()].sort((a,b)=>b.points-a.points||a.name.localeCompare(b.name));
    let rank=0;
    return rows.map((row,index)=>{
      if(index===0||row.points!==rows[index-1].points)rank=index+1;
      return {...row,rank};
    });
  }
  const api={eligibleDivision,rankingDivision,isNational,eventGrade,pointsFor,calculate};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
  else root.deltaSeasonPoints=api;
})(typeof window!=='undefined'?window:globalThis);
