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

// 훈련 추가 및 프로필은 직접 누른 경우에만 이동한다.
window.deltaSwipeNavigation.install({
 area:document.body,order:['feed','home','statistics','search'],
 current:()=>document.querySelector('.page.active')?.id,
 surface:()=>document.querySelector('.page.active'),
 enabled:()=>!window.deltaDesktopProfile.matches&&document.body.classList.contains('authorized')&&
  !$('profile').classList.contains('delta-sheet')&&
  document.querySelector('.page.active')!==null,
 go:next=>openPage(next),
 preview:next=>({element:$(next)}),
 exclude:'#authGate,#profile,#desktopMoreMenu314,#calendarGrid,#homeRange,#calendarModes'
});
