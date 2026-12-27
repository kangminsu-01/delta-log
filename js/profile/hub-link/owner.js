(() => {
  const api = window.deltaAthleteLink;
  const view = window.deltaAthleteLinkView;
  const importer = window.deltaAthleteLinkImport;
  const {node} = view;
  const t = (ko, en) => document.documentElement.lang === 'ko' ? ko : en;
  const button = (text, cls = '', id) => {
    const element = node('button', 'athlete-link-button ' + cls, text);
    if (id) element.id = id;
    element.type = 'button';
    return element;
  };

  let link = null, dataset = null, refreshing = null, latest = null, owner = null, initialized = false, lastLookup = 0, checking = false;
  let activeRequest = false;
  const hero = view.accountHero($('accountBox'), t);
  const connected = () => link?.state === 'approved';
  const athleteId = () => connected() && dataset ? api.canonical(dataset,link.athleteId) : null;
  const members = () => dataset?.results || [];
  const athlete = id => members().findLast(row => row.athlete === id) || {};
  const tile = node('section', 'card athlete-link-card');
  tile.id = 'athleteLinkCard';
  tile.translate = false;
  tile.hidden = true;
  $('accountBox').after(tile);
  const dialog = node('dialog', 'athlete-link-dialog');
  dialog.id = 'athleteLinkDialog';
  dialog.translate = false;
  document.body.append(dialog);

  function publicLink(id) {
    const element = node('a', 'athlete-link-button', t('공개 프로필 보기', 'View public profile'));
    element.href = api.profileUrl(id);
    element.target = '_blank';
    element.rel = 'noopener';
    return element;
  }
  function renderTile() {
    tile.hidden = !approved;
    if (!approved) return;
    hero.update(connected() ? link : null);
    const heading = node('div', 'athlete-link-card-head');
    heading.append(node('h2', '', 'DELTA HUB'));
    const description = node('p', '', connected()
      ? link.auto ? t('새 대회 자동 추가 켜짐', 'Auto-add on') : t('공개 프로필 연동됨', 'Public profile connected')
      : link?.state==='pending' ? t('선수 본인 확인 대기 중', 'Athlete verification pending')
      : t('내 선수 프로필을 연결하고 대회 기록을 가져오세요.', 'Connect your athlete profile and import competition results.'));
    const actions = node('div', 'athlete-link-actions');
    const manage = button(link?.state==='pending' ? t('연동 신청 확인', 'Check request') :
      t('내 선수 프로필 연결', 'Connect my athlete profile'), 'athlete-link-primary', 'hub-link-manage');
    manage.onclick = async () => {
      const current = activeUser?.id;
      manage.disabled = true;
      try {
        const [settings, source] = await Promise.all([api.owner(), dataset ? Promise.resolve(dataset) : loadResults()]);
        if (!approved || activeUser?.id !== current) return;
        link = settings; dataset = source;
        if(connected()){renderTile();window.deltaOpenIdentityEdit();return;}
        renderDialog();
        if (!dialog.open) dialog.showModal();
        void refreshResults();
      } catch {
        if (activeUser?.id === current) alert(t('연동 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.', 'Could not load connection settings. Try again shortly.'));
      } finally { manage.disabled = false; }
    };
    if(!connected())actions.append(manage);
    if (connected()) actions.append(publicLink(athleteId() || link.athleteId));
    tile.replaceChildren(heading, description, actions);
  }

  function pending() {
    if (!connected() || !dataset) return [];
    const current = JSON.parse(accountStore.getItem('trainingProfile') || '{}');
    return importer.pending(dataset, athleteId(), current);
  }

  function loadResults() { return window.deltaPublicResults.load({strict:true}); }

  function showDate(date) {
    if(dialog.open)dialog.close();
    openPage('home');
    selectDate(date);
  }

  function drawImportList() {
    const list = $('preview-import-list');
    if (!list || !connected()) return;
    const items = pending(), ready = items.filter(item => !item.review);
    const add = $('preview-import-all');
    add.disabled = activeRequest || !ready.length;
    add.textContent = ready.length ? t(`${ready.length}개 대회 한 번에 가져오기`, `Import all ${ready.length} competitions`) : t('가져올 대회 없음', 'No competitions to import');
    list.replaceChildren();
    for (const item of items) {
      const row = node('li');
      row.append(node('strong', '', item.event.title), node('small', '', item.event.date +
        (item.existing ? t(' · 기존 대회에 연결', ' · Link existing competition') : item.review ? t(' · 기존 대회 확인 필요', ' · Review existing competition') : '')));
      list.append(row);
    }
    list.hidden = items.length === 0;
    const calendar = $('preview-import-calendar');
    calendar.hidden = !latest;
    calendar.onclick = () => latest && showDate(latest);
  }

  async function applyItems(items, automatic = false) {
    const current = activeUser?.id;
    const added = await importer.add(items, athleteId(), dataset);
    if (activeUser?.id !== current) return;
    if (added.length) {
      latest = added.map(({event}) => event.endDate).sort().at(-1);
      const note = `${added.length}${t(automatic ? '개 대회가 자동 추가됐어요.' : '개 대회를 가져왔어요.',
        automatic ? ' competition results added automatically.' : ' competition results imported.')}`;
      if ($('preview-link-status')) $('preview-link-status').textContent = note;
      if (automatic) window.toast?.(note);
    }
    drawImportList();
  }

  async function refreshResults() {
    if (!approved || !activeUser || !navigator.onLine || !connected()) return;
    if (refreshing) return refreshing;
    const account = activeUser.id;
    refreshing = (async () => {
      if (!dataset || Date.now()-lastLookup>240000) {
        const next = await loadResults();
        if (!approved || activeUser?.id !== account) return;
        dataset = next; lastLookup = Date.now();
      }
      if (activeRequest || !connected() || !link.auto || conflict || syncBusy ||
          document.querySelector('#entryPage.active,#independentCompetition.active') || editingId) {
        drawImportList();
        return;
      }
      const baseline = new Set(link.baseline || []);
      const items=pending().filter(item => !baseline.has(item.event.id) && !item.review);
      if(items.length){
        await sync();
        if(approved&&activeUser?.id===account&&connected()&&link.auto&&!conflict&&!document.querySelector('#entryPage.active,#independentCompetition.active')){
          await applyItems(items,true);
        }
      }
    })().catch(() => {
      if ($('preview-link-status')) $('preview-link-status').textContent =
        t('대회 결과를 확인하지 못했어요. 잠시 후 다시 확인해요.', 'Could not check results. The app will retry.');
    }).finally(() => { refreshing = null; });
    return refreshing;
  }

  async function run(action) {
    if (activeRequest) return;
    activeRequest = true;
    try {
      await action();
    } catch {
      const message = t('변경을 저장하지 못했어요. 다시 한 번 시도해 주세요.', 'This change could not be saved. Try again.');
      const target = $('preview-link-status');
      if (target) target.textContent = message; else alert(message);
    } finally {
      activeRequest = false;
      drawImportList();
    }
  }

  function readMeasurement(key) {
    const value = Number(key === 'weight' ? latestProfileWeight() : profile.height);
    return Number.isFinite(value) && value > 0 ? value : null;
  }

  async function prepareImage(file, width, height) {
    if (file.size > 25_000_000 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Unsupported photo');
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d');
      const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
      const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
      context.fillStyle = '#fff';
      context.fillRect(0, 0, width, height);
      context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
      // Keep the public image within the existing RPC's 600,000-character limit.
      for(const quality of [.86,.76,.64,.52]){
        const data=canvas.toDataURL('image/jpeg',quality);
        if(data.length<=600000)return data;
      }
      throw new Error('Image is too large');
    } finally { URL.revokeObjectURL(url); }
  }

  function renderDialog() {
    const body = node('div', 'athlete-link-dialog-body');
    const heading = node('div', 'athlete-link-dialog-head');
    const title = node('h2', '', t('DELTA HUB 연동', 'Connect DELTA HUB'));
    title.id = 'preview-link-title';
    dialog.setAttribute('aria-labelledby', title.id);
    const close = button('×', 'athlete-link-close');
    close.setAttribute('aria-label', t('닫기', 'Close'));
    close.onclick = () => dialog.close();
    heading.append(title, close);
    body.append(heading);
    const status = node('p', 'athlete-link-status');
    status.id = 'preview-link-status';
    status.setAttribute('role', 'status');
    if (!connected()) {
      if (link?.state==='pending') {
        const id = api.canonical(dataset, link.athleteId);
        body.append(node('p','',t('선수 본인 확인이 끝나면 허브에 연동 배지가 표시돼요.',
          'The connection badge appears after an administrator verifies the athlete.')));
        const actions = node('div','athlete-link-actions');
        const cancel = button(t('연동 요청 취소','Cancel request'));
        cancel.onclick = () => run(async()=>{link=await api.change('unlink');renderTile();renderDialog();});
        actions.append(publicLink(id),cancel);body.append(actions);
      } else {
        const search = node('input');
        search.id='hub-link-search'; search.type='search';
        search.placeholder=t('선수 이름 또는 소속','Athlete name or team');
        search.setAttribute('aria-label',search.placeholder);
        const matches = node('div','athlete-link-candidates');
        const info = node('p','',t('본인의 선수 기록을 선택해 주세요. 확인이 끝나면 허브에서 연동 배지를 볼 수 있어요. 키와 몸무게는 기본 비공개예요.',
          'Select your own athlete record. Once verified, the Hub shows your connection badge. Height and weight start private.'));
        const normalized = value => String(value||'').normalize('NFKC').toLowerCase().replace(/\s+/g,'');
        search.oninput = () => {
          matches.replaceChildren();
          const query=normalized(search.value);
          if(!query)return;
          const unique=new Map();
          for(const row of members()){
            const name=dataset.athleteDisplayNames?.[row.athlete]?.en || row.englishName;
            if(normalized([row.name,name,row.team].join(' ')).includes(query))unique.set(row.athlete,row);
          }
          for(const row of [...unique.values()].slice(0,12)){
            const group=node('div','athlete-link-player'),detail=node('div');
            const name=node('strong','',row.name),label=node('small','',[row.team,row.region,row.group].filter(Boolean).join(' · '));
            const verify=publicLink(row.athlete);
            verify.textContent=t('대회 이력','Results');
            const pick=button(t('연결 신청','Request link'),'athlete-link-primary');
            pick.onclick=()=>run(async()=>{
              const accepted=confirm(t(row.name+' 선수의 기록이 본인 것인가요? 관리자 승인 후 프로필을 저장하면 사진과 배경, 만 나이, 출생연도가 공개됩니다.',
                'Is '+row.name+' your athlete record? After approval, saving your profile shares your photo, cover, age and birth year.'));
              if(!accepted)return;
              link=await api.change('claim',{athleteId:row.athlete});
              renderTile();renderDialog();
            });
            detail.append(name,label,verify);group.append(detail,pick);matches.append(group);
          }
          if(!unique.size)matches.append(node('p','',t('일치하는 선수가 없어요.','No matching athlete.')));
        };
        if(link?.state==='rejected')body.append(node('p','',t('이전 연동 요청이 승인되지 않았어요. 대회 이력을 확인한 뒤 다시 신청할 수 있어요.',
          'The prior request was declined. Review the results and try again.')));
        body.append(info,search,matches);
      }
    }
    body.append(status);
    dialog.replaceChildren(body);
  }

  // Only approved links can mirror a LOG portrait. Never send the private birth date to HUB.
  function logPortrait(editor){
    if(editor.photo!==undefined)return editor.photo;
    const img=$('memberAvatar');return img.hidden?null:img.getAttribute('src');
  }
  function mount(form,editor){
    if(!connected()||editor.owner!==owner)return null;
    const id=link.athleteId;
    const body=node('section','athlete-link-card linked-profile-editor');
    body.translate=false;
    const status=node('p','athlete-link-status');
    status.id='preview-link-status';status.setAttribute('role','status');
    const draft=editor.hub??={cover:link.cover===link.photo?null:link.cover,
      height:link.height!=null,weight:link.weight!=null,changed:false,loading:0};
    const profileArea=node('section');
    profileArea.append(node('h3','',t('DELTA HUB 연동','DELTA HUB link')),
      node('p','',t('저장하면 프로필 사진과 배경, 만 나이, 출생연도가 허브에 공개됩니다. 생일의 월과 일은 공개되지 않습니다.','Saving shares your photo, cover, age and birth year on HUB. Your birth month and day stay private.')));
    const candidate=athlete(athleteId());
    const sample=view.card({name:candidate.name||window.deltaIdentity.display(editor,document.documentElement.lang==='ko')||editor.name||window.deltaIdentity.legacy()},draft,t);
    const files=node('div','athlete-link-file-row');
    function preview(){
      const fields={cover:draft.cover,photo:logPortrait(editor),...window.deltaIdentity.birthInfo(editor.birthDate)};
      for(const key of ['height','weight'])fields[key]=draft[key]&&Number(editor[key])>0?Number(editor[key]):null;
      sample.update(fields);
    }
    for(const [key,label,w,h] of [['cover',t('배경 이미지','Cover image'),1200,430]]){
      const box=node('div'),input=node('input');
      input.id='preview-'+key;input.type='file';input.accept='image/jpeg,image/png,image/webp';input.hidden=true;
      const choose=button(label+' '+t('변경','Change'));
      choose.onclick=()=>input.click();
      const remove=button(t('삭제','Remove'));
      remove.setAttribute('aria-label',label+' '+t('삭제','remove'));
      let request=0;
      remove.onclick=()=>{request++;draft[key]=null;draft.changed=true;input.value='';preview();};
      input.onchange=async()=>{
        const file=input.files[0];if(!file)return;
        input.value='';const current=++request;draft.loading++;choose.disabled=true;
        try{
          const data=await prepareImage(file,w,h);
          if(current===request){draft[key]=data;draft.changed=true;preview();status.textContent='';}
        }catch{
          if(current===request)status.textContent=t('JPG, PNG 또는 WebP 사진을 다시 선택해 주세요.','Choose a JPG, PNG, or WebP image.');
        }finally{draft.loading--;choose.disabled=false;}
      };
      box.append(input,choose,remove);files.append(box);
    }
    profileArea.append(sample.card,files);
    for(const [key,label] of [['height',t('키 공개','Share height')],['weight',t('몸무게 공개','Share weight')]]){
      const option=node('label','athlete-link-option'),toggle=node('input');
      toggle.type='checkbox';toggle.id='preview-show-'+key;toggle.checked=draft[key];
      toggle.onchange=()=>{draft[key]=toggle.checked;draft.changed=true;preview();};
      option.append(node('span','',label),toggle);profileArea.append(option);
    }
    form.addEventListener('input',e=>{if(['birthDate','height','weight'].includes(e.target.name)){if(draft[e.target.name])draft.changed=true;preview();}});
    preview();
    profileArea.append(publicLink(athleteId()||id));
    const resultsArea = node('section');
    resultsArea.append(node('h3', '', t('대회 기록', 'Competition results')));
    const toggleLabel = node('label', 'athlete-link-option'), toggleText = node('span', '', t('새 대회 자동 추가', 'Automatically add new results'));
    toggleText.append(node('small', '', t('켜고 나서 허브에 게시되는 결과를 캘린더에 추가해요.',
      'Add results published to the Hub after enabling this setting.')));
    const auto = node('input'); auto.type = 'checkbox'; auto.checked = link.auto; auto.id = 'preview-auto-add';
    toggleLabel.append(toggleText, auto);
    auto.onchange = () => {
      if (activeRequest) { auto.checked = link.auto; return; }
      return run(async () => {
        auto.disabled = true;
        try {
          const enabled=auto.checked;
          if(enabled){dataset=await loadResults();lastLookup=Date.now();}
          link = await api.change('auto', {enabled, baseline: enabled ? importer.baseline(dataset,athleteId()) : []});
          renderTile();
          status.textContent = link.auto ? t('새 대회 자동 추가를 켰어요.', 'Automatic imports enabled.') :
            t('새 대회 자동 추가를 껐어요.', 'Automatic imports disabled.');
        } finally { auto.checked = link.auto; auto.disabled = false; }
      });
    };
    const list = node('ul', 'athlete-link-imports'); list.id = 'preview-import-list';
    const importAll = button(t('대회 성적 확인 중…', 'Checking for results…'), 'athlete-link-primary', 'preview-import-all');
    importAll.disabled = true;
    importAll.onclick = () => run(async () => {
      importAll.disabled=true;
      await sync();
      if(conflict)throw new Error('Sync conflict');
      await applyItems(pending().filter(item=>!item.review));
    });
    const calendar = button(t('캘린더에서 보기', 'View in calendar'), '', 'preview-import-calendar');
    calendar.hidden = true;
    const importActions = node('div', 'athlete-link-actions'); importActions.append(importAll, calendar);
    resultsArea.append(toggleLabel, list, importActions);

    const unlink = button(t('연동 해제', 'Disconnect'), 'athlete-link-danger', 'hub-link-unlink');
    unlink.onclick = () => {
      if (!confirm(t('허브의 배지와 공개 프로필을 내릴까요? 가져온 대회 기록은 남아요.',
        'Remove the public profile and connection badge? Imported competitions are retained.'))) return;
      void run(async () => { link = await api.change('unlink'); renderTile(); body.remove(); });
    };
    body.append(profileArea,resultsArea,unlink,status);
    form.append(body);
    drawImportList();
    void refreshResults();
    return {
      preview,get loading(){return draft.loading>0;},
      async save(){
        if(!body.isConnected)return;
        if(!connected()||link.athleteId!==id||activeUser?.id!==editor.owner)throw Error('Connection changed');
        const next={photo:logPortrait(editor),cover:draft.cover,...window.deltaIdentity.birthInfo(editor.birthDate),
          height:draft.height?readMeasurement('height'):null,weight:draft.weight?readMeasurement('weight'):null};
        link=await api.change('profile',next);
        draft.changed=false;
        renderTile();
      }
    };
  }
  window.deltaAthleteEditor={mount};

  async function activity() {
    const account=approved ? activeUser?.id : null;
    if(account!==owner){
      owner=account; link=null; dataset=null; latest=null; initialized=false; lastLookup=0;
      if(dialog.open)dialog.close();
      document.querySelector('.linked-profile-editor')?.remove();
      hero.update(null);
      renderTile();
    }
    if(!account || !navigator.onLine || document.hidden || activeRequest) return;
    if(!checking){
      checking=true;
      try{
        const next=await api.owner(initialized);
        if(owner!==account || activeUser?.id!==account)return;
        const changed=link?.state!==next?.state||link?.athleteId!==next?.athleteId;
        link=next ? {...link,...next} : null;
        if(initialized&&changed&&next?.state==='approved')link=await api.owner();
        if(owner!==account || activeUser?.id!==account)return;
        initialized=true;
        renderTile();
        if(changed&&connected()&&$('profileEdit313')&&!document.querySelector('#profileEdit313 .linked-profile-editor')){
          window.deltaProfileEditor.refreshLink?.();
        }
        if(changed&&dialog.open){
          dataset=dataset||await loadResults();
          if(owner===account){if(connected())dialog.close();else renderDialog();}
        }
      }catch{return;}finally{checking=false;}
    }
    if(connected()&&link.auto)void refreshResults();
  }
  new MutationObserver(()=>void activity()).observe(document.body,{attributes:true,attributeFilter:['class']});
  window.addEventListener('focus',()=>void activity());
  window.addEventListener('online',()=>void activity());
  setInterval(()=>void activity(),120000);
  new MutationObserver(renderTile).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  void activity();

  const admin = $('adminPanel');
  const reviewPanel = node('section','athlete-link-card');
  const reviewHeading = node('h3');
  const loadReviews = button('','secondary-button');
  const queue = node('ul','athlete-link-admin-rows');
  const adminStatus = node('p','athlete-link-status');
  adminStatus.setAttribute('role','status');
  reviewPanel.append(reviewHeading,loadReviews,adminStatus,queue);
  admin.append(reviewPanel);
  function adminLabels(){
    reviewHeading.textContent=t('선수 연동 신청','Athlete link requests');
    loadReviews.textContent=t('연동 신청 확인','Review requests');
  }
  adminLabels();
  new MutationObserver(adminLabels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  new MutationObserver(()=>{
    if(admin.hidden){queue.replaceChildren();adminStatus.textContent='';}
  }).observe(admin,{attributes:true,attributeFilter:['hidden']});
  loadReviews.onclick = async () => {
    if(admin.hidden)return;
    const account=activeUser?.id;
    loadReviews.disabled=true;
    queue.replaceChildren();
    adminStatus.textContent='';
    try{
      const [requests,source]=await Promise.all([api.review('pending'),loadResults()]);
      if(admin.hidden||activeUser?.id!==account)return;
      if(!requests.length)adminStatus.textContent=t('대기 중인 연동 신청이 없어요.','No pending athlete links.');
      for(const request of requests){
        const id=api.canonical(source,request.athlete_id);
        const official=source.results.findLast(row=>row.athlete===id);
        const row=node('li');
        row.append(node('strong','',[request.name || t('회원','Member'),request.team,request.email].filter(Boolean).join(' · ')));
        row.append(node('p','',official ? [official.name,official.team,official.region,official.group].filter(Boolean).join(' · ') :
          t('현재 허브에 없는 선수 ID입니다.','This athlete ID is not in the current Hub results.')));
        const actions=node('div','athlete-link-actions');
        if(official)actions.append(publicLink(id));
        for(const [action,ko,en] of [['approve','본인 확인 후 승인','Verify and approve'],['reject','반려','Decline']]){
          const control=button(t(ko,en),'secondary-button');
          control.disabled=action==='approve'&&!official;
          control.onclick=async()=>{
            if(!confirm(action==='approve'?t('이 회원이 해당 선수 본인임을 확인했나요?','Have you verified that this member is this athlete?'):
              t('이 연동 신청을 반려할까요?','Decline this connection request?')))return;
            control.disabled=true;
            try{
              await api.review(action,{userId:request.user_id,requestedId:request.athlete_id,canonicalId:id,aliases:api.aliases(source,id)});
              row.remove();
              adminStatus.textContent=t('연동 신청을 처리했어요.','Link request processed.');
              if(activeUser?.id===request.user_id){initialized=false;void activity();}
            }catch(error){
              adminStatus.textContent=error.code==='23505'?t('이미 다른 계정에 연결된 선수예요.','This athlete is already linked.'):
                t('처리하지 못했어요. 신청 목록을 갱신해 주세요.','Could not process this request. Reload the review list.');
              control.disabled=false;
            }
          };
          actions.append(control);
        }
        row.append(actions);queue.append(row);
      }
    }catch{
      if(!admin.hidden&&activeUser?.id===account)adminStatus.textContent=t('신청 목록을 불러오지 못했어요.','Could not load requests.');
    }finally{loadReviews.disabled=false;}
  };
})();
