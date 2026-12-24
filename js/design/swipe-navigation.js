// Mobile top-level tab gestures. Existing horizontal controls keep their own gestures.
(function(root){
 'use strict';
 function destination(order,current,dx,dy,elapsed){
  const i=order.indexOf(current);
  if(i<0||elapsed>900||Math.abs(dx)<72||Math.abs(dx)<Math.abs(dy)*1.65)return null;
  return order[i+(dx<0?1:-1)]||null;
 }
 function install({area,order,current,go,enabled=()=>true,exclude=''}) {
  let gesture=null;
  const ignored='input,textarea,select,[contenteditable]:not([contenteditable="false"]),canvas,video,dialog,[role="dialog"],[data-no-page-swipe],'+
   '#calendarGrid,#homeRange,#calendarModes,#nav,nav'+(exclude?','+exclude:'');
  function blocked(target){
   if(!(target instanceof Element)||target.closest(ignored)||document.querySelector('dialog[open]'))return true;
   for(let el=target;el&&el!==area;el=el.parentElement){
    const s=getComputedStyle(el);
    if((el.scrollWidth>el.clientWidth+8&&/auto|scroll/.test(s.overflowX))||s.touchAction==='none'||s.touchAction==='pan-x')return true;
   }
   return false;
  }
  area.addEventListener('touchstart',e=>{
   gesture=null;
   if(!enabled()||!order.includes(current())||e.touches.length!==1||blocked(e.target))return;
   const t=e.touches[0];
   if(t.clientX<24||t.clientX>window.innerWidth-24)return;
   gesture={id:t.identifier,x:t.clientX,y:t.clientY,date:Date.now(),page:current(),horizontal:false};
  },{passive:true});
  area.addEventListener('touchmove',e=>{
   const g=gesture;if(!g)return;
   if(e.touches.length!==1||!enabled()||current()!==g.page){gesture=null;return;}
   const t=Array.from(e.touches).find(t=>t.identifier===g.id);if(!t){gesture=null;return;}
   const dx=t.clientX-g.x,dy=t.clientY-g.y;
   if(!g.horizontal&&Math.abs(dy)>14&&Math.abs(dy)>Math.abs(dx)*0.85){gesture=null;return;}
   if(Math.abs(dx)>16&&Math.abs(dx)>Math.abs(dy)*1.65&&destination(order,g.page,dx<0?-72:72,0,0)){
    g.horizontal=true;if(e.cancelable)e.preventDefault();
   }
  },{passive:false});
  area.addEventListener('touchend',e=>{
   const g=gesture;gesture=null;
   if(!g||e.touches.length||!enabled()||current()!==g.page)return;
   const t=Array.from(e.changedTouches).find(t=>t.identifier===g.id);if(!t)return;
   const next=destination(order,g.page,t.clientX-g.x,t.clientY-g.y,Date.now()-g.date);
   if(next){if(e.cancelable)e.preventDefault();go(next);}
  },{passive:false});
  area.addEventListener('touchcancel',()=>{gesture=null;},{passive:true});
  root.addEventListener('popstate',()=>{gesture=null;});
 }
 const api={destination,install};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.deltaSwipeNavigation=api;
})(typeof window!=='undefined'?window:globalThis);
