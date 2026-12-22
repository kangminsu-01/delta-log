
/* 화면 모드: 기기별 저장 및 시스템 설정 변경 감지 */
(function(){const root=document.documentElement, media=matchMedia('(prefers-color-scheme: dark)');let mode='system';try{mode=deltaProdLocal.getItem('deltaAppearance')||'system'}catch(e){}if(!['light','dark','system'].includes(mode))mode='system';const card=document.createElement('div');card.className='card';card.innerHTML='<h2></h2><div id="deltaAppearance"></div>';$('accountBox').after(card);const box=card.lastElementChild;function apply(){root.dataset.theme=mode==='system'?(media.matches?'dark':'light'):mode;document.querySelector('meta[name=theme-color]').content=root.dataset.theme==='dark'?'#000000':'#ffffff';const ko=root.lang==='ko';card.firstElementChild.textContent=ko?'화면 모드':'Appearance';box.replaceChildren();for(const [v,k,e] of [['light','라이트','Light'],['dark','다크','Dark'],['system','시스템','System']]){const b=document.createElement('button');b.type='button';b.textContent=ko?k:e;b.setAttribute('aria-pressed',String(v===mode));b.onclick=()=>{mode=v;try{deltaProdLocal.setItem('deltaAppearance',v)}catch(e){}apply()};box.append(b);}}media.addEventListener?.('change',apply);new MutationObserver(apply).observe(root,{attributes:true,attributeFilter:['lang']});apply();})();
/* 프로필은 일반 페이지로 열고 하위 설정/보관함의 기존 history 상태를 유지한다. */
// delta-sheet 클래스는 기존 설정 및 More 메뉴의 호환용 상태명이다. 더 이상 시트/오버레이가 아니다.
(function(){
 const p=$('profile'),handle=document.createElement('button');handle.id='deltaSheetHandle';handle.type='button';handle.setAttribute('aria-label','Back');handle.hidden=true;handle.tabIndex=-1;handle.setAttribute('aria-hidden','true');p.prepend(handle);
 const original=openPage;let shown=false,returnPage='feed';
 function cleanState(){const state={...history.state};for(const k of ['deltaProfile','deltaSettings','deltaSettingsCategory','record392','archiveMode317','archiveSport317'])delete state[k];return state;}
 function hide(){if(!shown)return;window.deltaSettingsClose?.(false);shown=false;p.classList.remove('shown','delta-sheet');}
 function close(){if(!shown)return;if(p.classList.contains('record-subpage')){window.deltaRecordBack?.();return;}if(p.classList.contains('settings-open')){window.deltaSettingsClose?.();return;}hide();if(history.state?.deltaProfile)history.replaceState(cleanState(),'');original(returnPage);}
 function show(){if(shown)return;returnPage=document.querySelector('.page.active')?.id||'feed';if(returnPage==='profile')returnPage='feed';shown=true;p.classList.add('delta-sheet','shown');if(!history.state?.deltaProfile)history.pushState({...cleanState(),deltaProfile:true},'');original('profile');}
 openPage=function(page){if(page==='profile'){show();return;}if(shown){hide();if(history.state?.deltaProfile)history.replaceState(cleanState(),'');}return original(page);};
 window.addEventListener('popstate',()=>{if(!shown)return;if(!history.state?.deltaProfile){hide();original(returnPage);return;}if(p.classList.contains('settings-open')&&!history.state?.deltaSettings)window.deltaSettingsClose?.(false);});
 window.deltaProfileBack=close;handle.onclick=close;
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&shown&&!document.querySelector('dialog[open]'))close();});
})();
