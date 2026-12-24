(function(root){
  'use strict';
  const local='/data/official-world-ranking.json';
  const remote='https://raw.githubusercontent.com/kangminsu-01/delta-log/main/data/official-world-ranking.json';
  const key='deltaOfficialSpeedWorldRanking1';
  const source=gender=>'https://www.worldclimbing.com/rankings/world?category='+(gender==='여자'?'women':'men')+'&discipline=speed';
  function validSnapshot(data){
    if(data?.schema!==1||data.discipline!=='speed'||!Number.isFinite(Date.parse(data.checkedAt)))return false;
    const ids=new Set();
    for(const group of ['men','women']){
      const rows=data[group];if(!Array.isArray(rows)||rows.length<10||rows.length>10000||rows[0]?.rank!==1)return false;
      for(let i=0;i<rows.length;i++){
        const r=rows[i],prior=rows[i-1];
        if(!r||typeof r.id!=='string'||!/^\d+$/.test(r.id)||ids.has(r.id)||typeof r.name!=='string'||!r.name.trim()||!(/^[A-Z]{3}$/).test(r.country)||!Number.isInteger(r.rank)||r.rank<1||r.rank>i+1||typeof r.points!=='number'||!Number.isFinite(r.points)||r.points<=0||(prior&&(r.rank<prior.rank||r.points>prior.points)))return false;
        ids.add(r.id);
      }
    }
    return true;
  }
  const snapshotYear=data=>data?.checkedAt&&Number.isFinite(Date.parse(data.checkedAt))?String(new Date(data.checkedAt).getUTCFullYear()):null;
  function valid(data){
    if(!validSnapshot(data))return false;
    if(data.history===undefined)return true;
    if(!data.history||typeof data.history!=='object'||Array.isArray(data.history))return false;
    const current=snapshotYear(data);
    return Object.entries(data.history).every(([year,snapshot])=>/^\d{4}$/.test(year)&&year<current&&snapshotYear(snapshot)===year&&validSnapshot(snapshot)&&snapshot.history===undefined);
  }
  function forYear(data,year){
    if(!data)return null;
    return year==='current'||String(year)===snapshotYear(data)?data:data.history?.[year]||null;
  }
  function archiveYears(data){return [...new Set([snapshotYear(data),...Object.keys(data?.history||{})].filter(Boolean))].sort().reverse();}
  async function read(url){
    const c=new AbortController(),timer=setTimeout(()=>c.abort(),7000);
    try{const r=await fetch(url,{cache:'no-store',signal:c.signal});if(!r.ok)return null;const data=await r.json();return valid(data)?data:null;}
    catch{return null;}finally{clearTimeout(timer);}
  }
  function cached(){try{const data=JSON.parse(localStorage.getItem(key)||'null');return valid(data)?data:null;}catch{return null;}}
  async function load(){
    const candidates=[cached(),...await Promise.all([read(local),read(remote)])].filter(Boolean);
    const data=candidates.sort((a,b)=>Date.parse(b.checkedAt)-Date.parse(a.checkedAt))[0]||null;
    if(data)try{localStorage.setItem(key,JSON.stringify(data));}catch{}
    return data;
  }
  function canonical(id,aliases={}){
    const seen=new Set();while(aliases[id]&&!seen.has(id)){seen.add(id);id=aliases[id];}return id;
  }
  function rows(data,gender){return data?.[gender==='여자'?'women':'men']||[];}
  const officialId=r=>'wc-athlete-'+r.id;
  function profile(data,id,gender,aliases={}){
    const matches=rows(data,gender).filter(r=>canonical(officialId(r),aliases)===id);
    const linked=/^wc-athlete-\d+$/.test(id)||Object.keys(aliases).some(k=>/^wc-athlete-\d+$/.test(k)&&canonical(k,aliases)===id);
    return {row:matches.length===1?matches[0]:null,linked,ambiguous:matches.length>1};
  }
  const stale=data=>!!data&&Date.now()-Date.parse(data.checkedAt)>48*60*60*1000;
  const api={valid,load,rows,profile,officialId,source,stale,snapshotYear,forYear,archiveYears};
  if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.deltaOfficialRanking=api;
})(typeof window!=='undefined'?window:globalThis);
