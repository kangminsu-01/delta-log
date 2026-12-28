// 모바일 하단 네비: 스크롤 방향을 누적해 작은 움직임에 깜박이지 않게 한다.
(function(){
 const nav=$('nav').parentElement,desktop=window.deltaDesktopProfile;
 let last=Math.max(0,window.scrollY),travel=0,frame=0;
 function reset(){travel=0;last=Math.max(0,window.scrollY);nav.classList.remove('nav-compact314');}
 function update(){
  frame=0;const y=Math.max(0,window.scrollY),dy=y-last;last=y;
  if(desktop.matches||!document.body.classList.contains('authorized')||y<30){reset();return;}
  if(dy!==0){if(Math.sign(dy)!==Math.sign(travel))travel=0;travel+=dy;}
  if(travel>=24){nav.classList.add('nav-compact314');travel=0;}
  if(travel<=-16){nav.classList.remove('nav-compact314');travel=0;}
 }
 window.addEventListener('scroll',()=>{if(!frame)frame=requestAnimationFrame(update);},{passive:true});
 desktop.addEventListener?.('change',reset);
 nav.addEventListener('click',e=>{if(e.target.closest('.nav-button'))reset();});
 // 통계 기간 헤더에서도 모바일에서 동일한 기간 스와이프 동작을 제공.
 const range=$('homeRange');let start=null;
 range.style.touchAction='pan-y pinch-zoom';
 range.addEventListener('touchstart',e=>{start=!desktop.matches&&e.touches.length===1?{x:e.touches[0].clientX,y:e.touches[0].clientY,id:e.touches[0].identifier}:null;},{passive:true});
 range.addEventListener('touchcancel',()=>{start=null;},{passive:true});
 range.addEventListener('touchend',e=>{const g=start;start=null;if(!g||e.touches.length)return;const p=[...e.changedTouches].find(t=>t.identifier===g.id);if(!p)return;const dx=p.clientX-g.x,dy=p.clientY-g.y;if(Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.7){if(e.cancelable)e.preventDefault();changeMonth(dx<0?1:-1);}}, {passive:false});
})();

// Keep actual LOG pages mounted, preserving the original window scroll and input state.
(function(){
 const order=['feed','home','statistics','search'],current=()=>document.querySelector('.page.active')?.id;
 const enabled=()=>!window.deltaDesktopProfile.matches&&document.body.classList.contains('authorized')&&
  !$('profile').classList.contains('delta-sheet')&&order.includes(current());
 const pager=window.DeltaFlowPager.create({parent:$('feed').parentElement,panels:order.map($),keys:order,initial:current(),enabled,
  commit:next=>window.deltaSwipeNavigation.runFast(()=>openPage(next)),
  exclude:'#authGate,#profile,#desktopMoreMenu314,#calendarGrid,#homeRange,#calendarModes,nav'});
 window.deltaLogPager=pager;
 const legacy=window.deltaSwipeNavigation,wasInteracting=legacy.isInteracting;
 legacy.isInteracting=()=>wasInteracting()||pager.interacting;
 const sync=()=>pager.sync(current());
 const observer=new MutationObserver(sync);
 for(const el of [...document.querySelectorAll('.page'),document.body])observer.observe(el,{attributes:true,attributeFilter:['class']});
 window.deltaDesktopProfile.addEventListener?.('change',()=>pager.sync(current(),true));
 window.addEventListener('resize',()=>pager.sync(current(),true),{passive:true});
 window.addEventListener('popstate',()=>pager.sync(current(),true));
 // A deliberate touch release jumps instantly even if a swipe is still settling.
 const nav=$('nav');let touch=null,last=null;
 nav.addEventListener('pointerdown',e=>{const b=e.target.closest('.nav-button');touch=e.pointerType==='touch'&&(order.includes(b?.dataset.page)||b?.dataset.page==='entryPage')?{id:e.pointerId,x:e.clientX,y:e.clientY,b}:null;},{passive:true});
 nav.addEventListener('pointercancel',()=>{touch=null;},{passive:true});
 nav.addEventListener('pointerup',e=>{
  const t=touch;touch=null;
  if(!t||e.pointerId!==t.id||e.target.closest('.nav-button')!==t.b||Math.hypot(e.clientX-t.x,e.clientY-t.y)>12)return;
  last={b:t.b,t:performance.now()};
  // Use the same click path as the Home shortcut, including draft and repeat-tab guards.
  if(t.b.dataset.page==='entryPage')t.b.click();
  else deltaTabTap(t.b.dataset.page);
 });
 nav.addEventListener('click',e=>{if(last&&e.detail>0&&e.target.closest('.nav-button')===last.b&&performance.now()-last.t<350){e.preventDefault();e.stopImmediatePropagation();}},true);
})();
