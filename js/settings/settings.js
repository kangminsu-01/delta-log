
/* 기존 설정 DOM을 이동하여 이벤트 및 저장 기능 유지 */
(()=>{const p=$('profile'),desktop=window.deltaDesktopProfile,settings=document.createElement('section');settings.id='deltaSettings';settings.hidden=true;settings.innerHTML='<div id="settingsLayout314"><aside id="settingsCategories314"><header class="settings-header314"><button type="button" id="deltaSettingsBack"></button><h1 id="deltaSettingsTitle">Settings</h1></header><div id="settingsCategoryList314"></div></aside><div id="settingsDetail314"><header class="settings-header314"><button type="button" id="settingsDetailBack314"></button><h1 id="settingsDetailTitle314"></h1></header></div></div><div class="card" id="deltaSyncCard"><h2 id="deltaSyncTitle"></h2><p id="deltaSyncDetail"></p><button class="secondary-button" id="deltaCheckUpdate"></button></div>';p.append(settings);const gear=document.createElement('button');gear.id='deltaSettingsGear';gear.type='button';gear.textContent='⚙';gear.setAttribute('aria-label','Settings');$('accountBox').after(gear);gear.innerHTML='<span><svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 26 28" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M12 2.5h2l.6 2.6 1.8.8 2.3-1.4 2.8 2.8-1.4 2.3.8 1.8 2.6.6v2l-2.6.6-.8 1.8 1.4 2.3-2.8 2.8-2.3-1.4-1.8.8-.6 2.6h-4l-.6-2.6-1.8-.8-2.3 1.4-2.8-2.8 1.4-2.3-.8-1.8L.5 14v-2l2.6-.6.8-1.8-1.4-2.3 2.8-2.8 2.3 1.4 1.8-.8.6-2.6z"/><circle cx="12" cy="13" r="3.5"/></svg></span><span id=deltaGearLabel>Settings</span><span>›</span>';
for(const el of [$('displayLanguage')?.closest('.card'),$('deltaAppearance')?.closest('.card'),$('renameExercise')?.closest('.card'),$('importFile')?.closest('.card'),$('deltaChangelog')])if(el)settings.append(el);
// 기존 저장 키는 그대로 사용하며 두 선택지를 같은 크기의 버튼으로 표시한다.
const viewCard=document.createElement('div');
viewCard.className='card';
viewCard.innerHTML='<h2 id="weightDefaultTitle"></h2><select id="weightDefault" hidden aria-hidden="true" tabindex="-1"></select><div id="weightDefaultChoices317" role="group"></div>';
$('deltaAppearance').closest('.card').after(viewCard);
const viewSelect=$('weightDefault'),viewChoices=$('weightDefaultChoices317');
function paintWeightView(){for(const button of viewChoices.children)button.setAttribute('aria-pressed',String(button.dataset.value===viewSelect.value));}
function viewSettings(){
    $('weightDefaultTitle').textContent=dlText('웨이트 기본 보기','Default weight view');
    viewChoices.setAttribute('aria-label',dlText('웨이트 기본 보기','Default weight view'));
    const choices=[['group',dlText('분류별','Grouped')],['time',dlText('수행순서별','Chronological')]];
    viewSelect.replaceChildren(...choices.map(([value,label])=>new Option(label,value)));
    viewSelect.value=deltaProdLocal.getItem('deltaWeightView')==='time'?'time':'group';
    viewChoices.replaceChildren();
    for(const [value,label] of choices){const b=document.createElement('button');b.type='button';b.dataset.value=value;b.textContent=label;b.onclick=()=>{viewSelect.value=value;viewSelect.onchange();};viewChoices.append(b);}
    paintWeightView();
}
viewSettings();
new MutationObserver(viewSettings).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
viewSelect.onchange=()=>{
    deltaProdLocal.setItem('deltaWeightView',viewSelect.value);
    paintWeightView();
    renderHome();
    renderCalendar();
};
const syncCard=$('deltaSyncCard');for(const id of ['cloudStatus','syncNow','resolveConflict']){const el=$(id);if(el)syncCard.append(el);}
/* 관리자 기능은 일반 설정과 분리하고 기존 권한 확인을 유지한다. */
const adminEntry=$('deltaAdminEntry'),adminPanel=$('adminPanel'),adminPage=$('adminPage');
const adminScreen=document.createElement('section');adminScreen.id='deltaAdminScreen';adminScreen.hidden=true;adminScreen.innerHTML='<button type="button" class="secondary-button" id="deltaAdminBack">‹ Back</button><h1 id="deltaAdminTitle">Admin Panel</h1>';adminScreen.append(adminPanel);p.append(adminScreen);settings.append(adminEntry);adminEntry.className='secondary-button';adminEntry.hidden=adminPanel.hidden;new MutationObserver(()=>{adminEntry.hidden=adminPanel.hidden;}).observe(adminPanel,{attributes:true,attributeFilter:['hidden']});adminEntry.onclick=()=>{if(adminPanel.hidden)return;settings.hidden=true;adminScreen.hidden=false;p.classList.add('admin-open');window.scrollTo(0,0);$('refreshMembers').click();};
function closeAdmin(){adminScreen.hidden=true;p.classList.remove('admin-open');settings.hidden=false;window.scrollTo(0,0);}
$('deltaAdminBack').onclick=closeAdmin;new MutationObserver(()=>{if(adminPanel.hidden&&p.classList.contains('admin-open'))closeAdmin();}).observe(adminPanel,{attributes:true,attributeFilter:['hidden']});

// 기존 설정 노드를 분류한다. 이벤트, 입력값, 동기화 기능을 그대로 유지한다.
const groups=[
 ['account','계정','Account','이메일과 프로필 정보를 확인하고 계정을 관리합니다. 회원탈퇴는 데이터를 백업한 뒤 진행할 수 있습니다.','Review your email and profile, manage your account and back up your data before deleting your account.'],
 ['security','보안','Security','로그인 유지 여부와 비밀번호를 관리합니다. 비밀번호를 변경하거나 재설정 메일을 요청해 계정을 보호할 수 있습니다.','Manage sign-in persistence, change your password, or request a password reset email to secure your account.'],
 ['data','데이터 관리','Data management','훈련 기록의 동기화, 백업 및 가져오기를 관리합니다. 훈련장소 즐겨찾기, 스피드 구간과 기록 인정 기준, 기존 기록 이름도 설정할 수 있습니다.','Manage synchronization, backups, imports, favorite training locations, speed segments and time thresholds, and rename saved records.'],
 ['appearance','화면 설정','Appearance','라이트·다크 등 화면 모드를 선택하고 웨이트 기록의 기본 보기 방식을 설정합니다. 기록 내용 자체는 변경되지 않습니다.','Choose your display theme and default weight-training view. These preferences do not change recorded workouts.'],
 ['language','언어','Language','DELTA LOG의 표시 언어를 한국어 또는 영어로 변경합니다. 저장된 운동명과 훈련 기록은 그대로 유지됩니다.','Switch the DELTA LOG interface between Korean and English. Saved exercise names and workout records are preserved.'],
 ['guide','사용 설명서','User guide','훈련 입력, 세션 수정, 통계, 개인 기록과 데이터 백업 기능의 사용 방법을 확인합니다. 필요한 내용을 검색할 수 있습니다.','Find instructions for entering and editing sessions, statistics, personal records, and backups. Search for the topic you need.'],
 ['shortcuts','단축키','Keyboard shortcuts','키보드로 캘린더에서 훈련을 시작하고, 작성 중인 기록을 임시저장하거나 저장할 수 있는 단축키를 확인합니다.','Review keyboard shortcuts for starting a workout from the calendar, saving drafts, and saving sessions.'],
 ['about','앱 정보','About','현재 DELTA LOG 버전과 업데이트 내역을 확인합니다. 새 버전을 확인하고 개인정보 처리 안내를 읽을 수 있습니다.','Check the current DELTA LOG version and release history, look for updates, and read the privacy information.']
];
const panels={},categoryButtons={},categoryIntros={},categoryHeadings=[];
let selected='',lastLanguage='';
const local=(a,b)=>document.documentElement.lang==='ko'?a:b;
// Original DELTA-style line icons; category color comes from the application's theme.
const categoryPaths={
 account:'<circle cx="12" cy="8" r="3.4"/><path d="M5 20v-2a7 7 0 0 1 14 0v2"/>',
 security:'<path d="M12 3 20 6v6c0 4-3.2 7-8 9-4.8-2-8-5-8-9V6l8-3Z"/><path d="m8.5 12 2.3 2.3 4.7-5"/>',
 data:'<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
 appearance:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8m-4-4v4"/><path d="M12 7a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z"/>',
 language:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
 guide:'<path d="M12 5c-3-2-6-2-9-1v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Zm0 0v15"/><path d="M6 8h3m6 0h3"/>',
 shortcuts:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M6 9h1m3 0h1m3 0h1m3 0h.1M6 12h1m3 0h1m3 0h1m3 0h.1M8 16h8"/>',
 about:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6m0-10h.01"/>'
};
function categoryIcon(key){const icon=document.createElement('span');icon.className='settings-category-icon315';icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+categoryPaths[key]+'</svg>';return icon;}
const sections=[
 ['계정','Account',['account','security']],
 ['앱 및 기록','App & records',['data','appearance','language']],
 ['지원 및 정보','Support & information',['guide','shortcuts','about']]
];
const list=$('settingsCategoryList314');list.setAttribute('translate','no');
const introParent=$('settingsDetail314');
for(const [ko,en,keys] of sections){
 const group=document.createElement('section'),heading=document.createElement('h2'),box=document.createElement('div');
 group.className='settings-group315';heading.className='settings-group-heading315';box.className='settings-group-box315';group.append(heading,box);list.append(group);categoryHeadings.push([heading,ko,en]);
 for(const key of keys){
  const section=document.createElement('section');section.id='settingsPanel'+key[0].toUpperCase()+key.slice(1);section.hidden=true;section.className='settings-panel314';introParent.append(section);panels[key]=section;
  const info=document.createElement('section'),title=document.createElement('h2'),description=document.createElement('p');
  info.className='settings-intro315';info.setAttribute('translate','no');info.append(categoryIcon(key),title,description);section.append(info);categoryIntros[key]={title,description};
  const b=document.createElement('button'),label=document.createElement('span'),name=document.createElement('strong'),arrow=document.createElement('span');
  b.type='button';b.className='settings-category314';b.setAttribute('aria-controls',section.id);b.onclick=()=>choose(key);
  label.className='settings-category-label315';label.append(name);arrow.className='settings-chevron314';arrow.textContent='›';arrow.setAttribute('aria-hidden','true');b.append(categoryIcon(key),label,arrow);box.append(b);categoryButtons[key]=b;
 }
}
function paintCategoryLabels(){
 for(const [heading,ko,en] of categoryHeadings)heading.textContent=local(ko,en);
 for(const [key,ko,en,descriptionKo,descriptionEn] of groups){
  const b=categoryButtons[key],intro=categoryIntros[key];b.querySelector('strong').textContent=local(ko,en);intro.title.textContent=local(ko,en);intro.description.textContent=local(descriptionKo,descriptionEn);
 }
}
paintCategoryLabels();
panels.data.append(syncCard,$('renameExercise').closest('.card'),$('importFile').closest('.card'));
// 사용자별 스피드 구간 설정은 데이터 관리에서 접근한다.
const segmentSettings=document.createElement('div');segmentSettings.className='card';segmentSettings.setAttribute('translate','no');
const segmentTitle=document.createElement('h2'),partConfig=document.createElement('button'),errorConfig=document.createElement('button');
for(const b of [partConfig,errorConfig]){b.type='button';b.className='secondary-button';}
partConfig.onclick=openPartSegmentSettings;errorConfig.onclick=openErrorRegionSettings;
function segmentSettingsLabels(){segmentTitle.textContent=local('스피드 구간 설정','Speed segment settings');partConfig.textContent=local('파트 구간 설정','Part segment settings');errorConfig.textContent=local('실수 구간 설정','Error region settings');}
const segmentButtons=document.createElement('div');segmentButtons.className='session-note-entry';segmentButtons.append(partConfig,errorConfig);segmentSettings.append(segmentTitle,segmentButtons);panels.data.append(segmentSettings);segmentSettingsLabels();window.deltaBulkRenameMount?.(panels.data);
// 풀루트 인정 기준: 날짜별로 설정하며 저장된 훈련/대회 기록에는 손대지 않는다.
const speedLimitCard=document.createElement('div');speedLimitCard.className='card';speedLimitCard.setAttribute('translate','no');speedLimitCard.id='speedLimitCard314';
const limitTitle=document.createElement('h2'),limitLabel=document.createElement('label'),limitInput=document.createElement('input'),limitDateLabel=document.createElement('label'),limitDate=document.createElement('input'),limitSave=document.createElement('button'),limitHint=document.createElement('p'),limitSummary=document.createElement('p'),limitStatus=document.createElement('p'),limitHistory=document.createElement('div');
limitInput.type='number';limitInput.min='0.001';limitInput.step='0.001';limitInput.inputMode='decimal';limitInput.id='speedTimeLimit314';limitLabel.htmlFor=limitInput.id;
limitDate.type='date';limitDate.id='speedTimeLimitDate314';limitDateLabel.htmlFor=limitDate.id;limitDate.value=today();limitSave.type='button';limitSave.className='primary';limitStatus.setAttribute('role','status');limitHistory.className='speed-limit-history314';
speedLimitCard.append(limitTitle,limitSummary,limitDateLabel,limitDate,limitLabel,limitInput,limitHint,limitSave,limitStatus,limitHistory);panels.data.append(speedLimitCard);
// Two explicitly selected locations, stored in the signed-in profile (not shared across accounts).
function normalizeFavoriteVenues(values){
 if(!Array.isArray(values))return [];
 const seen=new Set(),out=[];
 for(const item of values){
  if(typeof item!=='string')continue;
  const value=upperPlace(item.normalize('NFC').trim().replace(/\s+/g,' ')),key=value.toUpperCase();
  if(!value||value.length>100||seen.has(key))continue;
  seen.add(key);out.push(value);if(out.length===2)break;
 }
 return out;
}
const favoriteCard=document.createElement('div');favoriteCard.className='card';favoriteCard.id='favoriteTrainingLocations315';favoriteCard.setAttribute('translate','no');
const favoriteTitle=document.createElement('h2'),favoriteHint=document.createElement('p'),favoriteFields=document.createElement('div'),favoriteSave=document.createElement('button'),favoriteStatus=document.createElement('p');
favoriteFields.className='favorite-location-fields315';favoriteSave.type='button';favoriteSave.className='primary';favoriteStatus.setAttribute('role','status');
const favoriteInputs=[],favoriteLabels=[];
for(let i=0;i<2;i++){
 const label=document.createElement('label'),span=document.createElement('span'),input=document.createElement('input');
 input.type='text';input.maxLength=100;input.autocomplete='off';input.setAttribute('list','locationOptions');input.id='favoriteVenue315-'+i;label.append(span,input);favoriteFields.append(label);favoriteInputs.push(input);favoriteLabels.push(span);
}
favoriteCard.append(favoriteTitle,favoriteHint,favoriteFields,favoriteSave,favoriteStatus);panels.data.append(favoriteCard);
const favoriteBar=document.createElement('div');favoriteBar.id='favoriteVenueQuick315';favoriteBar.hidden=true;favoriteBar.setAttribute('translate','no');
const locationInput=$('trainingLocation');locationInput.closest('label').after(favoriteBar);
let favoriteSignature='',favoriteOwner=null;
function refreshFavorites(){
 const owner=approved&&activeUser?activeUser.id:null,stored=owner?normalizeFavoriteVenues(profile.favoriteTrainingLocations):[];
 const signature=JSON.stringify([owner,stored,document.documentElement.lang]);
 if(signature!==favoriteSignature){
  const changedOwner=owner!==favoriteOwner;favoriteOwner=owner;favoriteSignature=signature;
  favoriteTitle.textContent=local('훈련장소 즐겨찾기','Favorite training locations');
  favoriteHint.textContent=local('자주 사용하는 장소를 최대 두 곳 등록하세요. 훈련 입력 화면에서 한 번 눌러 바로 선택할 수 있습니다. 비워 두고 저장하면 해당 즐겨찾기가 삭제됩니다.','Save up to two places you train regularly. Tap a favorite beneath the workout location field to select it. Leave a slot blank and save to remove it.');
  for(let i=0;i<2;i++){favoriteLabels[i].textContent=local('즐겨찾기 '+(i+1),'Favorite '+(i+1));favoriteInputs[i].placeholder=local('장소 이름 입력 또는 선택','Enter or select a location');if(changedOwner||document.activeElement!==favoriteInputs[i])favoriteInputs[i].value=stored[i]||'';}
  favoriteSave.textContent=local('즐겨찾기 저장','Save favorites');favoriteSave.disabled=!owner;
  if(changedOwner)favoriteStatus.textContent='';
  favoriteBar.replaceChildren();
  for(const value of stored){
   const b=document.createElement('button');b.type='button';b.className='favorite-location-chip315';b.textContent=value;b.setAttribute('aria-label',local('훈련장소 선택: ','Select training location: ')+value);
   b.onclick=()=>{if(locationInput.disabled||locationInput.readOnly||!approved||activeUser?.id!==owner)return;locationInput.value=value;locationInput.dispatchEvent(new Event('change',{bubbles:true}));paintFavoriteSelection();};favoriteBar.append(b);
  }
 }
 favoriteBar.hidden=!favoriteBar.children.length||locationInput.disabled||locationInput.readOnly||!!$('meetChoice')?.value;
 paintFavoriteSelection();
}
function paintFavoriteSelection(){for(const b of favoriteBar.children)b.setAttribute('aria-pressed',String(b.textContent===upperPlace(locationInput.value.trim())));}
locationInput.addEventListener('input',paintFavoriteSelection);locationInput.addEventListener('change',paintFavoriteSelection);$('meetChoice')?.addEventListener('change',refreshFavorites);
favoriteSave.onclick=()=>{
 if(!approved||!activeUser||activeUser.id!==favoriteOwner)return;
 const raw=favoriteInputs.map(x=>x.value.trim()),values=normalizeFavoriteVenues(raw);
 if(raw.filter(Boolean).length!==values.length){favoriteStatus.textContent=local('장소 두 곳은 서로 다르게 입력하세요.','Enter two different locations.');return;}
 const next={...profile,favoriteTrainingLocations:values};
 try{accountStore.setItem('trainingProfile',JSON.stringify(next));profile=next;favoriteSignature='';refreshFavorites();favoriteStatus.textContent=local('즐겨찾기를 저장했어요.','Favorites saved.');}
 catch{favoriteStatus.textContent=local('저장하지 못했습니다. 다시 시도하세요.','Could not save. Try again.');}
};
refreshFavorites();
const dataGroups=[['동기화 및 백업','Sync & backup',[syncCard,$('importFile').closest('.card')]],['훈련 설정','Training settings',[favoriteCard,segmentSettings,speedLimitCard]],['기록 관리','Record management',Array.from(panels.data.children).filter(x=>!x.classList.contains('settings-intro315')&&![syncCard,$('importFile').closest('.card'),segmentSettings,speedLimitCard,favoriteCard].includes(x))]];
for(const [ko,en,cards] of dataGroups){const group=document.createElement('section'),title=document.createElement('h3');group.className='data-settings-group330';title.textContent=local(ko,en);group.append(title,...cards);panels.data.append(group);new MutationObserver(()=>title.textContent=local(ko,en)).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});}
let lastLimitState='',editDate=null;
function limitDraft(date){limitDate.value=date;limitInput.value=String(date?speedTimeLimit(date):baseSpeedTimeLimit());editDate=null;limitStatus.textContent='';}
function refreshSpeedLimit(){
 const rules=speedLimitHistory(),signature=JSON.stringify([activeUser?.id,document.documentElement.lang,baseSpeedTimeLimit(),rules]);if(lastLimitState===signature)return;lastLimitState=signature;
 limitTitle.textContent=local('스피드 기록 기준','Speed time threshold');
 limitSummary.textContent=local('오늘 적용하는 기준: ','Current threshold: ')+speedTimeLimit().toFixed(3)+local('초',' s');
 limitDateLabel.textContent=local('적용 시작일 (비우면 기본 기준)','Effective date (blank for default)');
 limitLabel.textContent=local('통계 제외 기준 (초)','Exclude times at or above (s)');
 limitHint.textContent=local('시작일부터 다음 기준 전날까지 적용합니다. 기준 이상인 일반 풀루트 기록은 최고·평균, PB·SB에서 제외합니다. 원본·시도 횟수와 공식 대회 기록은 보존합니다.','Applies from the effective date until the next rule. Full-route training times at or above the limit are excluded from best/average and PB/SB comparisons. Original attempts and official results are preserved.');
 limitSave.textContent=local('저장','Save');
 limitDraft(limitDate.value||today());limitHistory.replaceChildren();
 const row=(date,value)=>{
  const line=document.createElement('div'),label=document.createElement('span'),edit=document.createElement('button');line.className='speed-limit-row314';
  label.textContent=(date||local('기본 기준','Default'))+' · '+value.toFixed(3)+local('초',' s');edit.type='button';edit.className='secondary-button';edit.textContent=local('수정','Edit');edit.onclick=()=>{limitDraft(date);limitInput.value=String(value);editDate=date;limitInput.focus();};
  line.append(label,edit);if(date){const remove=document.createElement('button');remove.type='button';remove.className='secondary-button';remove.textContent=local('삭제','Delete');
   remove.onclick=()=>{if(!confirm(local('이 날짜의 인정 기준을 삭제할까요? 기록 자체는 삭제되지 않습니다.','Remove this threshold rule? Workout records are not deleted.')))return;saveSpeedLimit({...profile,speedTimeLimits:speedLimitHistory().filter(x=>x.date!==date)});};line.append(remove);}
  limitHistory.append(line);
 };
 for(const {date,value} of [...rules].reverse())row(date,value);row('',baseSpeedTimeLimit());
}
function saveSpeedLimit(next){
 try{accountStore.setItem('trainingProfile',JSON.stringify(next));profile=next;editDate=null;lastLimitState='';refreshSpeedLimit();renderAll();limitStatus.textContent=local('저장되었습니다.','Saved.');return true;}
 catch(e){limitStatus.textContent=local('저장하지 못했습니다.','Could not save.');return false;}
}
limitSave.onclick=()=>{
 const value=Number(limitInput.value),date=limitDate.value;if(!Number.isFinite(value)||value<=0||limitInput.value===''){limitStatus.textContent=local('0초보다 큰 시간을 입력해 주세요.','Enter a time greater than zero.');return;}
 const rounded=Number(value.toFixed(3));if(rounded<=0||date&&!validSpeedLimitDate(date)){limitStatus.textContent=local('시간과 적용 시작일을 확인해 주세요.','Check the time and effective date.');return;}
 if(!date){saveSpeedLimit({...profile,speedTimeLimit:rounded});return;}
 const rules=speedLimitHistory().filter(x=>x.date!==date&&(editDate===null||x.date!==editDate));rules.push({date,value:rounded});rules.sort((a,b)=>a.date.localeCompare(b.date));saveSpeedLimit({...profile,speedTimeLimits:rules});
};
limitDate.onchange=()=>{if(editDate===null)limitDraft(limitDate.value);};
refreshSpeedLimit();
new MutationObserver(segmentSettingsLabels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});

const weekCard315=document.createElement('div');
weekCard315.className='card';weekCard315.setAttribute('translate','no');
weekCard315.innerHTML='<h2 id="weekLabel315"></h2><div role="group" aria-labelledby="weekLabel315" class="week-pair315"><button type="button" class="secondary-button" value="1"></button><button type="button" class="secondary-button" value="0"></button></div>';
function updateWeek315(){
 weekCard315.querySelector('h2').textContent=local('일주일의 시작','First day of the week');
 for(const b of weekCard315.querySelectorAll('button')){
  b.textContent=b.value==='1'?local('월요일','Monday'):local('일요일','Sunday');
  b.setAttribute('aria-pressed',String(Number(b.value)===Number(mondayFirst315())));
  b.onclick=()=>{deltaProdLocal.setItem('deltaWeekStart',b.value);updateWeek315();renderCalendar();};
 }
}
updateWeek315();
new MutationObserver(updateWeek315).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
panels.appearance.append($('deltaAppearance').closest('.card'),weekCard315,viewCard);
panels.language.append($('displayLanguage').closest('.card'));
window.deltaUserGuide.mount(panels.guide);
const shortcuts=document.createElement('div');shortcuts.className='card shortcut-list';shortcuts.setAttribute('translate','no');panels.shortcuts.append(shortcuts);
function paintShortcuts340(){
 const commands=[['Enter',local('캘린더에서 선택된 날짜 훈련 입력','Start training on the selected calendar date')],['⌘ / Ctrl + S',local('훈련 임시저장','Save workout draft')],['⌘ / Ctrl + Enter',local('훈련저장','Save workout')],['⌘ / Ctrl + Shift + Enter',local('저장 후 다음 세션 기록','Save and start next session')]];
 shortcuts.replaceChildren(...commands.flatMap(([key,description])=>{const h=document.createElement('h3');h.textContent=key;const p=document.createElement('p');p.textContent=description;const row=document.createElement('div');row.append(h,p);return [row];}));
}paintShortcuts340();new MutationObserver(paintShortcuts340).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
const updateCard=document.createElement('div');updateCard.className='about-update';updateCard.append($('deltaCheckUpdate'));panels.about.append(updateCard,$('deltaChangelog'));
const accountCard=document.createElement('div');accountCard.className='card';accountCard.innerHTML='<h2 id="settingsAccountTitle314"></h2><p id="settingsAccountEmail314"></p><p id="settingsAccountStatus314"></p><button type="button" class="secondary-button" id="settingsEditProfile314"></button>';panels.account.append(accountCard,adminEntry);
const adminIssue=document.createElement('div');adminIssue.id='adminAccessIssue';adminIssue.hidden=true;adminIssue.className='card';
const adminIssueText=document.createElement('p'),adminRetry=document.createElement('button');
adminIssueText.setAttribute('role','status');adminRetry.type='button';adminRetry.className='secondary-button';
adminRetry.onclick=()=>window.deltaRefreshAdminAccess?.(false);
adminIssue.append(adminIssueText,adminRetry);panels.account.append(adminIssue);
window.deltaAdminRefreshStatus=()=>{
 const problem=typeof adminAccessError==='string'?adminAccessError:'';
 adminIssue.hidden=deltaPreview||!approved||!problem;
 adminIssueText.textContent=problem==='offline'?local('관리자 권한은 온라인에서 확인할 수 있습니다.','Admin access requires an online connection.'):local('관리자 권한 확인 실패: ','Admin permission check failed: ')+problem;
 adminRetry.textContent=local('다시 확인','Retry');
};
// 보안은 로그인 유지와 비밀번호 재설정으로 구분한다. 회원탈퇴는 계정 관리에 별도 배치한다.
const securityCard=document.createElement('div');securityCard.className='card';
securityCard.innerHTML='<div class="settings-switch-row317"><h2 id="settingsSessionTitle314"></h2><input id="settingsStaySwitch317" type="checkbox" role="switch" aria-labelledby="settingsSessionTitle314"></div><p id="settingsSessionHint314"></p><p id="settingsSessionStatus317" role="status"></p>';
const passwordCard=document.createElement('div');passwordCard.className='card';
passwordCard.innerHTML='<h2 id="settingsPasswordTitle317"></h2><button type="button" class="secondary-button" id="settingsPassword314"></button><p id="settingsPasswordStatus314" role="status"></p>';
panels.security.append(securityCard,passwordCard);
const deleteCard=document.createElement('div');deleteCard.className='card';deleteCard.id='settingsDeleteAccount317';
deleteCard.innerHTML='<h2 id="settingsDeleteTitle317"></h2><p id="settingsDeleteHint317"></p><button type="button" class="secondary-button" id="settingsDeleteButton317"></button>';
panels.account.append(deleteCard,adminEntry,adminIssue);
const securitySwitch=$('settingsStaySwitch317');
securitySwitch.checked=$('staySignedIn').checked;
securitySwitch.onchange=()=>{
 const ok=window.deltaSetStaySignedIn(securitySwitch.checked);
 securitySwitch.checked=$('staySignedIn').checked;
 $('settingsSessionStatus317').textContent=ok?'':local('로그인 유지 설정을 변경하지 못했어요.','Could not change the sign-in preference.');
};
$('settingsPassword314').onclick=async()=>{
 if(deltaPreview){$('settingsPasswordStatus314').textContent=local('미리보기에서는 메일을 보내지 않습니다.','No email is sent in preview.');return;}
 if(!approved||!activeUser?.email||!client||!navigator.onLine){$('settingsPasswordStatus314').textContent=local('온라인 로그인 상태에서 이용할 수 있습니다.','Available when signed in online.');return;}
 if(!confirm(local('비밀번호 재설정 메일을 보낼까요?','Send a password reset email?')))return;
 const b=$('settingsPassword314');b.disabled=true;
 try{const r=await client.auth.resetPasswordForEmail(activeUser.email,{redirectTo:window.deltaSignupPolicy.redirectURL});$('settingsPasswordStatus314').textContent=r.error?local('메일 전송 실패. 잠시 후 다시 시도하세요.','Could not send email. Try again later.'):local('재설정 메일을 확인하세요.','Check your password reset email.');}
 catch(e){$('settingsPasswordStatus314').textContent=local('메일 전송 실패.','Could not send email.');}finally{b.disabled=false;}
};
function display(key){
 selected=panels[key]?key:'';
 if(desktop.matches&&!selected)selected='account';
 for(const [k,section] of Object.entries(panels)){section.hidden=k!==selected;categoryButtons[k].setAttribute('aria-pressed',String(k===selected));categoryButtons[k].setAttribute('aria-expanded',String(k===selected));}
 const group=groups.find(g=>g[0]===selected);
 $('settingsDetailTitle314').textContent=group?local(group[1],group[2]):'';
 settings.classList.toggle('settings-detail-open314',!!selected);
 if(selected==='account')window.deltaRefreshAdminAccess?.(false);
 if(selected==='data')deltaDeviceSync.update();
 p.scrollTop=0;window.scrollTo(0,0);
}
function choose(key){
 if(!panels[key]||selected===key)return;
 if(!desktop.matches&&history.state?.deltaSettings){
  if(history.state.deltaSettingsCategory)history.replaceState({...history.state,deltaSettingsCategory:key},'');
  else history.pushState({...history.state,deltaSettingsCategory:key},'');
 }
 display(key);
}
function show(initial,fromFeed=false){
 if(p.classList.contains('settings-open'))return;
 p.classList.add('settings-open');settings.hidden=false;window.scrollTo(0,0);
 const state={...history.state,deltaSettings:true};delete state.deltaSettingsCategory;delete state.record392;delete state.archiveMode317;delete state.archiveSport317;
 // A direct Home shortcut occupies a single history entry. Back returns to Home.
 if(fromFeed)history.replaceState(state,'');
 else history.pushState(state,'');
 display(desktop.matches?'account':'');if(typeof initial==='string')choose(initial);window.deltaBulkRenameRefresh?.();refresh();
}
window.deltaSettingsClose=(back=true)=>{
 if(!p.classList.contains('settings-open'))return;
 if(p.classList.contains('admin-open')){closeAdmin();if(back)return;}
 if(back&&history.state?.deltaSettingsCategory){if(desktop.matches){window.deltaSettingsClose(false);history.go(-2);}else history.back();return;}
 if(back&&!desktop.matches&&selected&&history.state?.deltaSettings){display('');return;}
 p.classList.remove('settings-open');settings.hidden=true;selected='';window.scrollTo(0,0);
 if(back&&history.state?.deltaSettings)history.back();
};
window.addEventListener('popstate',()=>{
 if(!p.classList.contains('settings-open')||!history.state?.deltaSettings)return;
 if(p.classList.contains('admin-open'))closeAdmin();
 display(history.state.deltaSettingsCategory||'');
});
desktop.addEventListener?.('change',()=>{if(p.classList.contains('settings-open'))display(history.state?.deltaSettingsCategory||'');});
const shortcut=document.createElement('button');
shortcut.id='feedSettings315';shortcut.type='button';shortcut.setAttribute('aria-controls','deltaSettings');
shortcut.onclick=()=>{
 if(!approved||!$('feed').classList.contains('active'))return;
 openPage('profile');
 show('',true);
};
$('feedProfile340').after(shortcut);
gear.onclick=()=>show();$('deltaSettingsBack').onclick=()=>window.deltaSettingsClose();$('settingsDetailBack314').onclick=()=>window.deltaSettingsClose();
$('settingsEditProfile314').onclick=()=>{
 if(!history.state?.deltaSettings)return;
 const steps=history.state.deltaSettingsCategory?2:1;
 const next=()=>{
  if(!p.classList.contains('active'))openPage('profile');
  $('profileMenu392')?.firstElementChild?.click();
 };
 window.deltaSettingsClose(false);window.addEventListener('popstate',next,{once:true});history.go(-steps);
};
const badge=document.createElement('button');badge.id='deltaSyncBadge';badge.type='button';$('home').prepend(badge);badge.onclick=()=>{openPage('profile');show('data');};
let ready=false;function refresh(){refreshSpeedLimit();refreshFavorites();const ko=document.documentElement.lang==='ko';
 if(lastLanguage!==document.documentElement.lang){
 lastLanguage=document.documentElement.lang;
 shortcut.title=local('설정','Settings');shortcut.setAttribute('aria-label',shortcut.title);
 $('deltaSettingsTitle').textContent=local('설정','Settings');$('deltaGearLabel').textContent=local('설정','Settings');
 adminEntry.textContent=local('관리자 패널','Admin Panel')+'  ›';$('deltaAdminTitle').textContent=local('관리자 패널','Admin Panel');
 for(const id of ['deltaSettingsBack','settingsDetailBack314','deltaAdminBack'])window.deltaBackButton($(id),local('뒤로','Back'));
 window.deltaBackButton($('deltaSheetHandle'),local('뒤로','Back'));const legacyBack=adminPage?.querySelector('button');if(legacyBack)window.deltaBackButton(legacyBack,local('뒤로','Back'));
 paintCategoryLabels();
 const group=groups.find(g=>g[0]===selected);$('settingsDetailTitle314').textContent=group?local(group[1],group[2]):'';
 $('settingsAccountTitle314').textContent=local('로그인 계정','Signed-in account');$('settingsEditProfile314').textContent=local('프로필 수정','Edit Profile');
 $('settingsSessionTitle314').textContent=local('로그인 유지','Stay signed in');$('settingsSessionHint314').textContent=local('끄면 현재 브라우저 세션에서만 로그인을 유지합니다.','When off, sign-in is retained only for the current browser session.');
 $('settingsPasswordTitle317').textContent=local('비밀번호 재설정','Reset password');
 $('settingsPassword314').textContent=local('재설정 메일 보내기','Send reset email');
 $('settingsDeleteTitle317').textContent=local('회원탈퇴','Delete account');
 $('settingsDeleteHint317').textContent=local('탈퇴 전 기록을 백업하고 비밀번호를 다시 확인하세요.','Back up your records and confirm your password before deleting your account.');
 $('settingsDeleteButton317').textContent=local('회원탈퇴','Delete account');
 $('deltaSyncTitle').textContent=local('동기화','Sync');$('deltaCheckUpdate').textContent=local('업데이트 확인','Check for updates');
 }
 $('settingsAccountEmail314').textContent=deltaPreview?local('로컬 테스트 계정','Local test account'):(activeUser?.email||'—');
 $('settingsAccountStatus314').textContent=approved?local('로그인됨','Signed in'):local('로그인 필요','Sign-in required');
 securitySwitch.checked=$('staySignedIn').checked;
 window.deltaAdminRefreshStatus?.();
 paintSync();
}
const syncDevices=document.createElement('details');
const syncDeviceHeading=document.createElement('summary'),syncDeviceList=document.createElement('p');
const deviceInput=document.createElement('input'),deviceSave=document.createElement('button'),nameStatus=document.createElement('small');
deviceInput.maxLength=24;deviceInput.autocomplete='off';deviceInput.id='deviceName319';
deviceSave.type='button';deviceSave.className='secondary-button';nameStatus.setAttribute('role','status');
syncDevices.append(syncDeviceHeading,deviceInput,deviceSave,nameStatus,syncDeviceList);
deviceSave.onclick=async()=>{
 if(!approved||!activeUser||deltaPreview)return;
 const e=epoch;
 deviceSave.disabled=true;
 try{
  const ok=navigator.onLine&&await deltaDeviceSync.rename(deviceInput.value);
  if(e!==epoch)return;
  nameStatus.textContent=ok?local('저장했어.','Saved.'):local('저장 실패 · 연결을 확인해 줘.','Could not save. Check your connection.');
  if(ok)deviceInput.value=deltaDeviceSync.name();
 }finally{deviceSave.disabled=false;}
};
syncDeviceList.style.cssText='white-space:pre-line;line-height:1.65;font-size:13px;font-variant-numeric:tabular-nums';
syncDeviceHeading.style.cssText='padding:12px 0;cursor:pointer;font-weight:600';
syncDevices.ontoggle=()=>{if(syncDevices.open&&approved){deviceInput.value=deltaDeviceSync.name();nameStatus.textContent='';deltaDeviceSync.update();}};
$('deltaSyncDetail').after(syncDevices);
function paintSync(){
 const el=$('cloudStatus'),btn=$('syncNow'),detail=$('deltaSyncDetail');
 const last=approved&&activeUser?deltaProdLocal.getItem(scoped('lastSync')):null;
 const key=deltaPreview?'preview':!navigator.onLine?'offline':conflict?'conflict':syncBusy?'busy':el.dataset.sync==='failed'?'failed':dirty?'pending':last?'ok':'waiting';
 const messages={
 preview:['이 기기에만 저장','Local preview'],offline:['오프라인','Offline'],conflict:['기록 충돌','Sync conflict'],busy:['동기화 중…','Syncing…'],failed:['동기화 실패','Sync failed'],pending:['저장 대기 중','Pending changes'],ok:['동기화 완료','Synced'],waiting:['연결 확인 중','Connecting']};
 const explanations={
 preview:['미리보기에서는 서버에 저장하지 않아.','Preview does not save to the server.'],
 offline:['인터넷에 연결하면 다시 시도해.','Sync will retry when you reconnect.'],
 conflict:['기기 기록을 백업한 뒤 차이를 확인해. 직접 선택하기 전에는 충돌한 값을 바꾸지 않아.','Back up this device and review differences before merging.'],
 auth:['로그인 상태와 계정 승인을 확인해.','Check sign-in and account approval.'],
 network:['인터넷 연결을 확인하고 다시 시도해.','Check the connection and retry.'],
 storage:['기기 저장 공간을 확인해.','Check device storage.'],
 unknown:['서버와 기록을 주고받지 못했어. 잠시 후 다시 시도해.','Server sync failed. Try again shortly.'],
 ok:['이 기기와 서버의 기록이 일치해.','All changes synced.'],pending:['기기에 저장한 변경 사항을 서버로 보낼 예정이야.','Local changes are waiting to upload.']};
 const label=local(...messages[key]),why=explanations[key==='failed'?el.dataset.reason||'unknown':key];
 const write=(n,v)=>{if(n.textContent!==v)n.textContent=v};
 syncCard.dataset.state=key;
 syncDevices.hidden=!approved||deltaPreview;
 if(!approved){syncDevices.open=false;deviceInput.value='';nameStatus.textContent='';}
 write(syncDeviceHeading,local('기기 이름 및 동기화 기록','Device names and sync'));
 deviceInput.placeholder=local('이 기기 이름 (예: 내 아이폰)','Device name (e.g. My iPhone)');
 deviceInput.setAttribute('aria-label',local('이 기기 이름','This device name'));
 write(deviceSave,local('기기 이름 저장','Save device name'));
 write(syncDeviceList,syncDevices.open?deltaDeviceSync.describe(local):'');
 write(badge,'● '+label);write(el,label);
 write(detail,[why?local(...why):'',dirty&&['failed','offline'].includes(key)?local('서버에 반영되지 않은 변경 사항이 있어.','Unsynced changes remain.'):'',local('마지막 동기화  ','Last sync  ')+(last?new Date(last).toLocaleString(document.documentElement.lang==='ko'?'ko-KR':'en-US'):'—')].filter(Boolean).join('\n'));
 write(btn,key==='failed'?local('다시 시도','Retry'):local('지금 동기화','Sync now'));
 btn.disabled=deltaPreview||!approved||!navigator.onLine||conflict||syncBusy;
 btn.hidden=conflict||deltaPreview;
 $('resolveConflict').hidden=!conflict;
 $('resolveConflict').disabled=syncBusy||!navigator.onLine;
 write($('resolveConflict'),local('기록 비교하고 합치기','Review and merge'));
}
window.deltaPaintSync=paintSync;
syncCard.setAttribute('translate','no');
$('deltaSyncTitle').after($('cloudStatus'));
window.addEventListener('online',paintSync);window.addEventListener('offline',paintSync);
function mark(){for(const b of document.querySelectorAll('#workoutForm button'))if(/add (set|rep|attempt|weight)|세트 추가|시도 추가|반복 추가/i.test(b.textContent))b.classList.add('delta-add');}new MutationObserver(mark).observe($('workoutForm'),{childList:true,subtree:true});mark();setInterval(refresh,1500);refresh();
/* 설치 및 활성화는 서비스 워커, 현재 화면 전환은 앱이 담당한다.
   버전은 실제 제어 중인 워커의 응답으로 확인하며 작성 중에는 새로고침하지 않는다. */
const updateText=(ko,en)=>document.documentElement.lang==='ko'?ko:en;
const updateStatus=document.createElement('p');updateStatus.id='deltaUpdateStatus318';updateStatus.setAttribute('role','status');updateStatus.setAttribute('aria-live','polite');updateCard.append(updateStatus);
const CURRENT=window.deltaLogVersion,supported=!deltaPreview&&'serviceWorker' in navigator&&location.protocol==='https:';
let registration=null,registering=null,checking=false,availableVersion='',controllerVersion='',reloadPending=false,reloading=false,lastChecked=0,lastActivation=0,manualUntil=0,lastInstallError='';
const setUpdate=(ko,en)=>{updateStatus.textContent=updateText(ko,en);};
const validVersion=v=>typeof v==='string'&&/^\d+\.\d+\.\d+$/.test(v);
const newer=(a,b)=>{if(!validVersion(a)||!validVersion(b))return false;const x=a.split('.').map(Number),y=b.split('.').map(Number);for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]>y[i];return false;};
function safeToReload(){
 if(document.hidden||!navigator.onLine||dirty||syncBusy||conflict||(typeof authBusy!=='undefined'&&authBusy)||(typeof recovery!=='undefined'&&recovery)||document.body.classList.contains('auth-checking')||document.querySelector('dialog[open],#entryPage.active,#independentCompetition.active,#profile.record-subpage,#profile.admin-open')||document.activeElement?.matches?.('input,textarea,select,[contenteditable=true]'))return false;
 if(!approved)return !(['authEmail','authPassword','authPasswordConfirm','memberName','memberTeam','signup-familyKo','signup-givenKo','signup-familyEn','signup-givenEn'].some(id=>$(id)?.value)||$('authAgeConfirm')?.checked||$('authPrivacyConsent')?.checked);
 // 자동 적용은 홈, 수동 적용은 사용자가 업데이트 확인을 누른 앱 정보 화면만 허용.
 return ($('home').classList.contains('active')||$('feed')?.classList.contains('active'))||Date.now()<manualUntil&&p.classList.contains('settings-open')&&selected==='about';
}
function applyWhenSafe(){
 if(!reloadPending||reloading)return false;
 if(!safeToReload()){setUpdate('새 버전 준비 완료 · 저장·동기화를 마치고 홈으로 이동하면 적용됩니다.','Update ready · finish editing and syncing, then return Home.');return false;}
 // 새 HTML이 열리지 않은 경우 반복 새로고침을 막고 수동 재시도를 안내.
 const key='delta:update:reload:'+controllerVersion;
 try{if(Date.now()-Number(sessionStorage.getItem(key)||0)<15000){setUpdate('새 버전이 준비됐습니다. 잠시 후 다시 확인해 주세요.','Update ready. Please check again shortly.');return false;}sessionStorage.setItem(key,String(Date.now()));}catch{}
 reloading=true;setUpdate('업데이트 적용 중: '+controllerVersion,'Applying update: '+controllerVersion);location.reload();return true;
}
function probe(prepare=false){
 const worker=navigator.serviceWorker.controller;
 if(!worker)return;
 try{worker.postMessage({type:'DELTA_PROD_PROBE'});if(prepare)worker.postMessage({type:'DELTA_PROD_PREPARE'});}catch{}
}
function activateWaiting(){
 const w=registration?.waiting;if(!w||!validVersion(availableVersion)||newer(CURRENT,availableVersion)||Date.now()-lastActivation<3000)return false;
 lastActivation=Date.now();
 try{w.postMessage({type:'DELTA_PROD_ACTIVATE'});setUpdate('다운로드 완료 · 새 버전 활성화 중…','Download complete · activating update…');return true;}catch{return false;}
}
const watched=new WeakSet();
function watch(worker){
 if(!worker||watched.has(worker))return;watched.add(worker);
 worker.addEventListener('statechange',()=>{
  if(worker.state==='installed'){setTimeout(activateWaiting,0);}
  if(worker.state==='activated')probe(true);
  if(worker.state==='redundant'&&!reloadPending&&newer(availableVersion,CURRENT))setUpdate('업데이트 파일 준비 실패'+(lastInstallError?'\n'+lastInstallError:' · 다시 확인해 주세요.'),'Update files could not be prepared'+(lastInstallError?'\n'+lastInstallError:'. Check again.'));
 });
}
async function register(){
 if(registration)return registration;if(registering)return registering;
 registering=navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(r=>{registration=r;r.addEventListener('updatefound',()=>watch(r.installing));watch(r.installing);watch(r.waiting);return r;}).finally(()=>{registering=null;});return registering;
}
function onVersion(v){
 if(!validVersion(v))return;
 controllerVersion=v;
 if(newer(v,CURRENT)){reloadPending=true;applyWhenSafe();}
}
async function check(manual=false){
 if(deltaPreview){if(manual)setUpdate('미리보기는 본섭 업데이트를 확인하지 않습니다.','Preview does not check production updates.');return;}
 if(!supported){if(manual)setUpdate('이 환경에서는 자동 업데이트를 지원하지 않습니다.','Automatic updates are unavailable in this environment.');return;}
 if(manual){manualUntil=Date.now()+60000;lastActivation=0;}
 if(reloadPending){applyWhenSafe();return;}
 if(!navigator.onLine){if(manual)setUpdate('인터넷에 연결한 뒤 다시 확인해 주세요.','Reconnect to check for updates.');return;}
 // 이미 설치된 워커는 update()를 다시 호출하기 전에 전환을 요청한다.
 if(activateWaiting())return;
 if(checking){if(manual)setUpdate('업데이트 확인 또는 다운로드 중…','Checking or downloading update…');return;}
 if(!manual&&Date.now()-lastChecked<15000){probe();return;}
 checking=true;lastChecked=Date.now();let stage='version';if(manual)setUpdate('업데이트 확인 중…','Checking for updates…');
 const controller=typeof AbortController==='function'?new AbortController():null,timer=setTimeout(()=>controller?.abort(),12000);
 let updateTimer;
 try{
  const r=await fetch('./version.json?t='+Date.now(),{cache:'no-store',...(controller?{signal:controller.signal}:{})});if(!r.ok)throw Error('version');const info=await r.json();
  if(info.environment!=='PROD'||!validVersion(info.version))throw Error('invalid version');
  if(newer(CURRENT,info.version)){availableVersion='';setUpdate('배포 버전 확인 중 · 잠시 후 다시 시도해 주세요.','Deployment version is propagating. Try again shortly.');return;}
  availableVersion=info.version;stage='worker';const reg=await register();lastInstallError='';probe();
  if(activateWaiting()||reloadPending)return;
  // 설치 자체는 백그라운드에서 계속 진행한다. 오래 걸리는 check()가 수동 재시도를 막지 않는다.
  const result=await Promise.race([reg.update().then(()=>true),new Promise(resolve=>{updateTimer=setTimeout(()=>resolve(false),15000);})]);
  watch(reg.installing);watch(reg.waiting);if(activateWaiting()||reloadPending)return;probe();
  if(reg.installing||!result||newer(info.version,CURRENT))setUpdate('업데이트 다운로드 또는 활성화 중…','Downloading or activating update…');
  else setUpdate('현재 최신 버전입니다. ('+CURRENT+')','Up to date. ('+CURRENT+')');
 }catch(e){
  if(activateWaiting()||reloadPending)return;
  setUpdate(stage==='version'?'버전 정보 확인 실패 · 인터넷 연결 후 다시 시도해 주세요.':'업데이트 파일 확인 실패 · 다시 시도해 주세요.'+(lastInstallError?'\n'+lastInstallError:''),stage==='version'?'Could not check version information. Reconnect and try again.':'Could not check update files. Try again.'+(lastInstallError?'\n'+lastInstallError:''));
 }finally{clearTimeout(timer);clearTimeout(updateTimer);checking=false;}
}
$('deltaCheckUpdate').onclick=async function(){
 this.disabled=true;this.setAttribute('aria-busy','true');this.textContent=updateText('확인 중…','Checking…');
 try{await check(true)}finally{this.disabled=false;this.removeAttribute('aria-busy');this.textContent=updateText('업데이트 확인','Check for updates')}
};
if(supported){
 navigator.serviceWorker.addEventListener('message',e=>{
  const d=e.data;if(!d)return;
  if(d.type==='DELTA_PROD_READY'){ready=!!d.ready;refresh();}
  if(['DELTA_PROD_READY','DELTA_PROD_ACTIVE','DELTA_PROD_VERSION'].includes(d.type)&&navigator.serviceWorker.controller&&e.source===navigator.serviceWorker.controller)onVersion(d.version);
  else if(d.type==='DELTA_PROD_ACTIVE')probe(true);
  if(d.type==='DELTA_PROD_INSTALL_ERROR'){lastInstallError=String(d.detail||'').slice(0,240);setUpdate('업데이트 파일 준비 실패: '+lastInstallError,'Update file preparation failed: '+lastInstallError);}
 });
 navigator.serviceWorker.addEventListener('controllerchange',()=>{controllerVersion='';probe(true);});
 register().then(()=>{probe(true);check();}).catch(()=>setUpdate('업데이트 준비 실패 · 다시 확인해 주세요.','Update setup failed. Check again.'));
 // iOS에서 controllerchange 이벤트가 누락되거나 일시 정지된 경우에도 화면 버전과 비교한다.
 setInterval(()=>{if(!document.hidden){if(reloadPending)applyWhenSafe();else if(registration?.waiting)activateWaiting();}},2000);
}
window.addEventListener('online',()=>{refresh();check();});window.addEventListener('offline',refresh);window.addEventListener('focus',()=>{if(supported)probe();check();});document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(supported)probe();check();}});setInterval(()=>{if(!document.hidden)check();},30000);
})();
