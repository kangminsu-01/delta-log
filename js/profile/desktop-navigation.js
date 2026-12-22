
// 기존 탭과 프로필 설정 동작을 재사용하고 모바일에는 새 버튼을 숨긴다.
(()=>{const nav=$('nav'),p=$('profile');const make=(id,icon,action)=>{const b=document.createElement('button');b.id=id;b.type='button';b.innerHTML=icon+'<span class="desktop-label"></span>';b.onclick=action;nav.append(b);return b;};
const brand=make('desktopBrand396','<img class="desktop-brand-logo398" alt="">',()=>openPage('feed'));brand.querySelector('img').src=document.querySelector('.auth-brand img').src;
// More는 데스크톱 사이드바 맨 아래에 위치하며, 기존 설정/로그아웃 핸들러를 호출한다.
const settings=make('desktopSettings396','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',()=>toggleMore(menu.hidden));
settings.setAttribute('aria-controls','desktopMoreMenu314');settings.setAttribute('aria-expanded','false');
const menu=document.createElement('div');menu.id='desktopMoreMenu314';menu.hidden=true;document.body.append(menu);
const settingsItem=document.createElement('button'),logoutItem=document.createElement('button');
settingsItem.type=logoutItem.type='button';menu.append(settingsItem,logoutItem);
function positionMore(){
 if(menu.hidden)return;
 const rect=nav.parentElement.getBoundingClientRect();menu.style.left=Math.min(rect.right+8,Math.max(8,window.innerWidth-menu.offsetWidth-8))+'px';
 menu.style.bottom=Math.max(8,window.innerHeight-settings.getBoundingClientRect().bottom)+'px';
}
function toggleMore(open){
 // 메뉴가 열려 있는 동안 사이드바 폭도 유지한다. 외부 클릭·ESC·항목 선택 시에만 해제.
 nav.parentElement.classList.toggle('desktop-more-pinned',open);menu.hidden=!open;settings.setAttribute('aria-expanded',String(open));if(open)positionMore();
}
settingsItem.onclick=()=>{
 toggleMore(false);
 const go=()=>{openPage('profile');$('deltaSettingsGear').click();};
 if(p.classList.contains('record-subpage')){
  if(window.deltaProfileEditor?.isBusy())return;
  window.addEventListener('popstate',go,{once:true});window.deltaRecordBack?.();
 }else go();
};
logoutItem.onclick=()=>{toggleMore(false);$('accountLogout').click();};
document.addEventListener('pointerdown',e=>{if(!menu.hidden&&!menu.contains(e.target)&&!settings.contains(e.target))toggleMore(false);});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!menu.hidden){e.preventDefault();e.stopImmediatePropagation();toggleMore(false);settings.focus();}},true);
window.addEventListener('resize',()=>{if(!window.deltaDesktopProfile.matches)toggleMore(false);else positionMore();});
window.deltaDesktopProfile.addEventListener?.('change',()=>toggleMore(false));
new ResizeObserver(positionMore).observe(nav.parentElement);
new MutationObserver(()=>{if(!document.body.classList.contains('authorized'))toggleMore(false);}).observe(document.body,{attributes:true,attributeFilter:['class']});
function refresh(){const ko=document.documentElement.lang==='ko';const names={feed:ko?'홈':'HOME',home:ko?'캘린더':'CALENDAR',statistics:ko?'통계':'SUMMARY',entryPage:ko?'훈련 추가':'ADD TRAINING',search:ko?'검색':'SEARCH',profile:ko?'프로필':'PROFILE'};for(const b of nav.querySelectorAll('.nav-button')){let l=b.querySelector('.desktop-label');if(!l){l=document.createElement('span');l.className='desktop-label';b.append(l);}l.textContent=names[b.dataset.page]||'';}brand.querySelector('span').textContent='DELTA LOG';brand.setAttribute('aria-label','DELTA LOG');settings.querySelector('span').textContent=ko?'더 보기':'More';settings.setAttribute('aria-label',ko?'더 보기':'More');settings.title=ko?'더 보기':'More';settingsItem.textContent=ko?'설정':'Settings';logoutItem.textContent=ko?'로그아웃':'Log Out';if(!matchMedia('(min-width:500px) and (hover:hover) and (pointer:fine)').matches)return;const shown=p.classList.contains('delta-sheet');const active=shown&&p.classList.contains('settings-open');settings.classList.toggle('active',active);if(shown){for(const b of nav.querySelectorAll('.nav-button'))b.classList.toggle('active',b.dataset.page==='profile'&&!active);}else{const id=document.querySelector('.page.active')?.id;for(const b of nav.querySelectorAll('.nav-button'))b.classList.toggle('active',b.dataset.page===id);}}
const old=renderAll;renderAll=function(...args){const result=old.apply(this,args);refresh();return result;};new MutationObserver(refresh).observe(p,{attributes:true,attributeFilter:['class']});new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});refresh();})();
