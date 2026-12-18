// 프로필·설정 공통 뒤로가기 아이콘. 표시 문구 대신 접근성 이름을 제공한다.
window.deltaBackButton=function(button,label){
 button.classList.add('delta-back-icon');
 button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5l-7 7 7 7M5 12h15"/></svg>';
 button.setAttribute('aria-label',label);
 button.title=label;
 return button;
};
window.deltaDesktopProfile=matchMedia('(min-width:500px) and (hover:hover) and (pointer:fine)');
// 모바일 왼쪽 가장자리에서 오른쪽으로 밀면 현재 하위 화면만 닫는다.
(()=>{
 const p=$('profile');let start=null;
 p.addEventListener('touchstart',e=>{
  if(window.deltaDesktopProfile.matches||!p.classList.contains('delta-sheet')||e.touches.length!==1)return;
  const touch=e.touches[0],left=p.getBoundingClientRect().left;
  if(touch.clientX-left>32||e.target.closest('input,textarea,select,button,svg,[contenteditable]')){start=null;return;}
  start={x:touch.clientX,y:touch.clientY};
 },{passive:true});
 p.addEventListener('touchcancel',()=>{start=null;},{passive:true});
 p.addEventListener('touchend',e=>{
  if(!start)return;
  const touch=e.changedTouches[0],dx=touch.clientX-start.x,dy=touch.clientY-start.y;
  start=null;if(dx>65&&dx>Math.abs(dy)*1.6){if(e.cancelable)e.preventDefault();window.deltaProfileBack?.();}
 },{passive:false});
})();
