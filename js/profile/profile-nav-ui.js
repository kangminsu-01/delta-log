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
 const signature=()=>JSON.stringify([history.state, p.classList.contains('admin-open'), p.classList.contains('settings-open'), p.classList.contains('record-subpage')]);
 p.addEventListener('touchstart',e=>{
  start=null;
  if(window.deltaDesktopProfile.matches||!p.classList.contains('delta-sheet')||e.touches.length!==1)return;
  const touch=e.touches[0],left=p.getBoundingClientRect().left;
  if(touch.clientX-left>32||e.target.closest('input,textarea,select,[contenteditable]')||document.querySelector('dialog[open]'))return;
  start={x:touch.clientX,y:touch.clientY,id:touch.identifier,state:signature(),horizontal:false};
 },{passive:true});
 p.addEventListener('touchmove',e=>{
  if(!start)return;
  if(e.touches.length!==1){start=null;return;}
  const touch=Array.from(e.touches).find(t=>t.identifier===start.id);if(!touch){start=null;return;}
  const dx=touch.clientX-start.x,dy=touch.clientY-start.y;
  if(!start.horizontal&&Math.abs(dy)>14&&Math.abs(dy)>Math.max(0,dx)*1.3){start=null;return;}
  if(dx>14&&dx>Math.abs(dy)*1.6){start.horizontal=true;if(e.cancelable)e.preventDefault();}
 },{passive:false});
 p.addEventListener('touchcancel',()=>{start=null;},{passive:true});
 p.addEventListener('touchend',e=>{
  const g=start;start=null;if(!g)return;
  const touch=Array.from(e.changedTouches).find(t=>t.identifier===g.id);if(!touch)return;
  const dx=touch.clientX-g.x,dy=touch.clientY-g.y;
  if(dx>65&&dx>Math.abs(dy)*1.6&&signature()===g.state){if(e.cancelable)e.preventDefault();window.deltaProfileBack?.();}
 },{passive:false});
 // 네이티브 브라우저 뒤로가기가 먼저 실행된 경우 같은 제스처를 다시 처리하지 않는다.
 window.addEventListener('popstate',()=>{start=null;});
})();
