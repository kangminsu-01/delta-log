(() => {
  function groupBy(rows,key) {
    const grouped=new Map();
    for(const row of rows){
      const id=key(row);
      if(!grouped.has(id))grouped.set(id,[]);
      grouped.get(id).push(row);
    }
    return grouped;
  }
  const rounds = { '32강': 'r32', '16강': 'r16', '8강': 'qf', '4강': 'sf', '준결승': 'sf', '3위결정': 'bronze', '3·4위전': 'bronze', '결승': 'final' };
  const normalized = name => String(name ?? '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
  const hasValue = value => value !== null && value !== undefined && value !== '';
  const validDate = date => /^\d{4}-\d{2}-\d{2}$/.test(date ?? '') &&
    !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0,10)===date;
  const lane = value => ({RED: 'A', BLUE: 'B', A: 'A', B: 'B', C: 'C', D: 'D'})[String(value||'').toUpperCase()] || '';
  const time = value => typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
  const status = value => ['F', 'FS', 'N'].includes(value) ? value : null;

  function entrants(dataset, athleteId) {
    return dataset.results.filter(row=>row.athlete===athleteId && row.status!=='DNS' &&
      !(Array.isArray(row.qualificationAttempts) ? row.qualificationAttempts : [row.q1,row.q2]).some(v=>v==='DNS' && !row.overallRank && time(row.time)===null));
  }

  function imports(dataset, athleteId, local = profile) {
    const meets = local.speedMeets || [];
    const imported = new Set(local.hubImportedEventIds || []);
    const eventRows = groupBy(entrants(dataset, athleteId),row=>row.event);
    return dataset.events.flatMap(event => {
      const rows = eventRows.get(event.id);
      const endDate = event.endDate || event.date;
      if (!rows?.length || imported.has(event.id) || !validDate(event.date) || !validDate(endDate) || endDate < event.date ||
          meets.some(meet=>meet.hubEventId===event.id)) return [];
      const candidates = meets.filter(meet=>!meet.hubEventId && normalized(meet.name)===normalized(event.title) &&
        meet.start===event.date && (meet.end||meet.start)===endDate);
      const existing = candidates.length===1 && candidates[0].participated!==false ? candidates[0] : null;
      return [{event:{...event,endDate},result:rows[0],existing,review:rows.length!==1 || (candidates.length>0 && !existing)}];
    });
  }

  function resultArchive(event, result, dataset) {
    const same = row=>row.event===event.id && row.gender===result.gender && row.group===result.group;
    const record = value=>time(value)!==null?String(value):typeof value==='string'&&['FS','F','N','DNS','DNF','IRM','DSQ','WILDCARD'].includes(value)?value:'';
    const translatedRounds = {r32:'Round of 32',r16:'Round of 16',qf:'Quarterfinal',sf:'Semifinal',bronze:'Small Final',final:'Final'};
    const rows = dataset.results.filter(same).map(row=>{
      const qualification = row.qualificationAttempts || [row.q1,row.q2];
      const attempts = Object.fromEntries(qualification.slice(0,4).map((reading,i)=>['ABCD'[i],record(reading)]));
      for(const [name,reading] of Object.entries(row.roundRecords||{})) if(rounds[name])attempts[rounds[name]]=record(reading);
      return {name:row.name,athleteId:row.athlete,country:row.country||'',bib:String(row.bib||''),team:row.team||'',rank:row.overallRank??null,
        qualificationRank:row.qualificationRank??null,attempts};
    });
    const byMatch = groupBy(dataset.matches.filter(row=>same(row)&&row.match&&rounds[row.round]),row=>row.round+'|'+row.match);
    const matches = [...byMatch].map(([id, athletes])=>({id,round:translatedRounds[rounds[athletes[0].round]],
      partial:athletes.length<2||athletes.some(row=>row.place==null),athletes:athletes.map(row=>({name:row.name,athleteId:row.athlete,bib:String(row.bib||''),country:row.country||'',team:row.team||'',lane:lane(row.lane),place:rank(row.place),time:record(row.time??row.status),advanced:row.advanced??null}))}));
    return {rows,matches};
  }

  // Keep the athlete's result separate from dated workouts. A multi-day meet
  // often has a complete result sheet but no published date for each round.
  const rank = n => Number.isInteger(Number(n)) && Number(n)>0 ? Number(n) : null;
  function summaryFor(row, matches) {
    const readings = {};
    const put = (stage, value) => {
      if (stage && (time(value) || ['F','FS','N','DNS','DNF','IRM','DSQ','WILDCARD'].includes(value))) readings[stage]=value;
    };
    window.deltaPublicResults.attempts(row).slice(0,4).forEach((v,i)=>put('q'+(i+1),v));
    for (const [name,v] of Object.entries(row.roundRecords||{})) put(rounds[name],v);
    const times = [window.deltaPublicResults.bestFor(row)];
    for (const match of matches) {
      if (match.athlete!==row.athlete || match.event!==row.event || match.gender!==row.gender || match.group!==row.group) continue;
      if (time(match.time)) times.push(match.time);
      put(rounds[match.round], match.time ?? match.status);
    }
    const best = values => {
      const valid = values.filter(time);
      return valid.length ? Math.min(...valid) : null;
    };
    return {rank:rank(row.overallRank), qualificationRank:rank(row.qualificationRank),
      best:best(times), qualificationBest:best([...window.deltaPublicResults.attempts(row),row.qualificationResult]),
      readings};
  }

  // Resolve v3.14.35 imports from the public results already fetched by Home.
  // Never match by profile name, which can be a nickname or shared by others.
  let source, eventResults, eventMatches;
  const summaries = new WeakMap();
  function resultFor(meet) {
    if (!meet.hubEventId || !meet.hubAthleteId) return null;
    if (meet.hubLocallyEdited) {
      const readings={...(meet.hubResult?.readings||{})};
      for(const w of workouts)if(w.meetId===meet.id&&w.round)readings[w.round]=w.attemptCode||w.time;
      const official=Object.entries(readings).filter(([k])=>/^(q[1-4]|r32|r16|qf|sf|bronze|final)$/.test(k));
      const minimum=entries=>{const times=entries.map(([,v])=>Number(v)).filter(v=>v>0);return times.length?Math.min(...times):null;};
      return {rank:rank(meet.rank),qualificationRank:rank(meet.qualificationRank),pairs:meet.hubResult?.pairs,readings,best:minimum(official),qualificationBest:minimum(official.filter(([k])=>/^q[1-4]$/.test(k)))};
    }
    const data = window.deltaHubResultsForLog?.();
    if (!data) return meet.hubResult || null;
    if (source!==data) {
      source=data;
      eventResults=groupBy(data.results,r=>r.event);
      eventMatches=groupBy(data.matches,r=>r.event);
    }
    const cached=summaries.get(meet);
    if (cached?.source===data) return cached.result;
    const id=data.athleteAliases?.[meet.hubAthleteId] || meet.hubAthleteId;
    const rows=(eventResults.get(meet.hubEventId)||[]).filter(r=>r.athlete===id);
    const result=rows.length===1 ? summaryFor(rows[0],eventMatches.get(meet.hubEventId)||[]) : meet.hubResult || null;
    if(result&&rows.length===1){
      const e=data.events.find(e=>e.id===meet.hubEventId);
      if(e){
       const event={...e,endDate:e.endDate||e.date};
       const own=knownAttempts(event,rows[0],eventMatches.get(e.id)||[]);
       result.roundDates=Object.fromEntries(own.map(a=>[a.round,a.date]));
       result.qualificationDate=knownDate(e.qualificationDate,event);
       result.finalsDate=own.filter(a=>!/^q[1-4]$/.test(a.round)).map(a=>a.date).sort().at(-1)||knownDate(e.finalsDate,event);
       result.pairs=pairedAttempts(rows[0],eventMatches.get(e.id)||[]);
      }
    }
    summaries.set(meet,{source:data,result});
    return result;
  }

  function knownDate(date, event) {
    return validDate(date) && date >= event.date && date <= event.endDate ? date : null;
  }

  // Only explicit same-heat opponents; a neighbouring rank or bib does not identify a pairing.
  function pairedAttempts(result,matches){
    const division=matches.filter(x=>x.event===result.event&&x.gender===result.gender&&x.group===result.group&&x.match);
    const pairs={};
    for(const a of division.filter(x=>x.athlete===result.athlete)){
      const key=rounds[a.round]||(/^q[1-4]$/i.test(a.round)?a.round.toLowerCase():/^예선 ?[1-4]$/.test(a.round)?'q'+a.round.slice(-1):null);
      if(!key)continue;
      if(key in pairs){pairs[key]=null;continue;}
      pairs[key]={lane:lane(a.lane),opponents:division.filter(x=>x.match===a.match&&x.round===a.round&&x.athlete!==a.athlete)
        .map(x=>({name:x.name,lane:lane(x.lane),time:x.time,attemptCode:x.status}))};
    }
    return pairs;
  }
  function knownAttempts(event, result, matches) {
    const qualDate = knownDate(event.qualificationDate || (event.date === event.endDate ? event.date : null), event);
    const finalsDate = knownDate(event.finalsDate || (event.date === event.endDate ? event.date : null), event);
    const qualification = result.qualificationAttempts || [result.q1, result.q2];
    const pairs=pairedAttempts(result,matches);
    const list = qualDate ? qualification.slice(0, 4).map((reading, index) => ({
      round: 'q' + (index + 1), date: qualDate, reading,...pairs['q'+(index+1)]
    })) : [];
    const related = matches.filter(match => match.event === event.id && match.gender === result.gender && match.group === result.group);
    const ownMatches = related.filter(match => match.athlete === result.athlete && rounds[match.round]);
    for (const match of ownMatches) {
      const date = knownDate(match.date, event) || finalsDate;
      if (!date) continue;
      const opponents = match.match ? related.filter(row => row.match === match.match &&
        row.round === match.round && row.athlete !== result.athlete).map(row => ({
        name: row.name, time: time(row.time), attemptCode: status(row.time) || status(row.status)
      })) : [];
      list.push({round: rounds[match.round], date, reading: time(match.time) ?? status(match.time) ?? status(match.status),
        lane: lane(match.lane), opponents, outcome:opponents.length===1&&match.place===1?'W':opponents.length===1&&match.place===2?'L':''});
    }
    if (finalsDate) {
      for (const [name, reading] of Object.entries(result.roundRecords || {})) {
        if (rounds[name] && !ownMatches.some(match => match.round === name)) list.push({round: rounds[name], date: finalsDate, reading});
      }
    }
    const order=['q1','q2','q3','q4','r32','r16','qf','sf','bronze','final'];return list.filter(row => time(row.reading) !== null || status(row.reading) !== null).sort((a,b)=>a.date.localeCompare(b.date)||order.indexOf(a.round)-order.indexOf(b.round));
  }

  function readRecords() {
    return {
      profile: JSON.parse(accountStore.getItem('trainingProfile') || '{}'),
      workouts: JSON.parse(accountStore.getItem('trainingWorkouts') || '[]')
    };
  }

  function commit(batch, athleteId, dataset, settings) {
    if (!approved || conflict || activeUser?.id !== settings.owner) return [];
    const previous = readRecords();
    const meets = [...(previous.profile.speedMeets || [])], nextWorkouts = [...previous.workouts];
    const available = imports(dataset, athleteId, previous.profile);
    const chosen = available.filter(item => batch.has(item.event.id) && !item.review);
    for (const item of chosen) {
      const {event, result, existing} = item;
      const id = existing?.id || 'hub-' + event.id;
      const attempts = knownAttempts(event, result, dataset.matches);
      const source = resultArchive(event,result,dataset);
      const meta = {hubResult: {...summaryFor(result,dataset.matches),pairs:pairedAttempts(result,dataset.matches)}, name: event.title, start: event.date, end: event.endDate, participated: true,
        type: event.type === '국제대회' ? 'International' : 'Domestic', country: event.country || '',
        region: event.region || '', venue: event.place || '', location: event.place || '',
        rank: result.overallRank, qualificationRank: result.qualificationRank, participants:source.rows.length||null,
        results: source.rows, matches: source.matches,
        qualificationDate: knownDate(event.qualificationDate||(event.date===event.endDate?event.date:null), event), finalsDate: knownDate(event.finalsDate||(event.date===event.endDate?event.date:null), event),
        laneCount: event.laneCount === 4 || attempts.some(row => ['q3','q4'].includes(row.round) || ['C','D'].includes(row.lane)) ? 4 : 2};
      const merged = {...existing, id, hubEventId: event.id, hubAthleteId: athleteId};
      for (const [key, value] of Object.entries(meta)) if ((!hasValue(merged[key]) || Array.isArray(merged[key]) && !merged[key].length) && hasValue(value)) merged[key] = value;
      meets.splice(existing ? meets.indexOf(existing) : meets.length, existing ? 1 : 0, merged);
      for (const attempt of attempts) {
        // A manually entered stage may have extra timing or notes; keep it intact.
        if (nextWorkouts.some(row => row.meetId === id && row.date === attempt.date && row.round === attempt.round)) continue;
        const code = status(attempt.reading);
        nextWorkouts.push({id: [id, attempt.date, attempt.round].join(':'), date: attempt.date,
          category: 'Speed', exercise: 'FULL ROUTE', speedType: 'full', speedSub: '', sessionNumber: '1',
          sessionPeriod: 'Morning', location: merged.venue, meetId: id, round: attempt.round, lane: attempt.lane || '',
          opponents: attempt.opponents || [], outcome:attempt.outcome||'', time: code === 'F' ? 0 : time(attempt.reading), attemptCode: code,
          failed: code === 'F', reaction: null, netTime: null, errors: [], errorStatus: 'unknown', memo: '',
          weight: 0, reps: 0, sets: 0, hubEventId: event.id});
      }
    }
    if (!chosen.length) return [];
    const nextProfile = {...previous.profile, speedMeets: meets, hubImportedEventIds: [...new Set([...(previous.profile.hubImportedEventIds || []), ...chosen.map(({event})=>event.id)])]};
    try {
      accountStore.setItem('trainingProfile', JSON.stringify(nextProfile));
      accountStore.setItem('trainingWorkouts', JSON.stringify(nextWorkouts));
    } catch (error) {
      accountStore.setItem('trainingProfile', JSON.stringify(previous.profile));
      accountStore.setItem('trainingWorkouts', JSON.stringify(previous.workouts));
      throw error;
    }
    profile = nextProfile;
    workouts = nextWorkouts;
    renderAll();
    return chosen;
  }

  function reviewFor(meet) {
    const dataset=window.deltaHubResultsForLog?.();
    if(!dataset||!meet?.hubEventId||!meet.hubAthleteId)return null;
    const athleteId=dataset.athleteAliases?.[meet.hubAthleteId]||meet.hubAthleteId;
    const event=dataset.events.find(e=>e.id===meet.hubEventId);
    const own=dataset.results.filter(r=>r.event===meet.hubEventId&&r.athlete===athleteId);
    if(!event||own.length!==1)return null;
    const archive=resultArchive(event,own[0],dataset);
    const self=archive.rows.find(r=>r.athleteId===athleteId);
    return self?{...archive,self}:null;
  }

  window.deltaAthleteLinkImport = {
    reviewFor,
    pending: imports, resultFor,
    baseline(dataset,athleteId) { return [...new Set(entrants(dataset,athleteId).map(row=>row.event))]; },
    async add(items, athleteId, dataset) {
      const owner = activeUser?.id;
      const batch = new Set(items.map(({event}) => event.id));
      const run = () => commit(batch, athleteId, dataset, {owner});
      return navigator.locks ? navigator.locks.request('delta-preview-hub-import:' + owner, run) : run();
    }
  };
})();
