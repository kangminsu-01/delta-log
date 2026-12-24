// Mobile tab navigation: responsive flicks, compositor-only feedback and immediate commit.
// Existing horizontal controls, scrolling and browser-edge gestures remain native.
(function(root){
 'use strict';
 let switching=false,interaction=false;
 function adjacent(order,current,dx){
  const i=order.indexOf(current);return i<0||!dx?null:order[i+(dx<0?1:-1)]||null;
 }
 function destination(order,current,dx,dy,elapsed){
  const distance=Math.abs(dx),duration=Math.max(1,elapsed);
  if(elapsed>900||distance<Math.abs(dy)*1.35)return null;
  if(distance<42&&!(distance>=24&&duration<=180&&distance/duration>=0.22))return null;
  return adjacent(order,current,dx);
 }
 function install({area,order,current,go,enabled=()=>true,exclude='',surface=()=>area}){
  let gesture=null,animation=null;
  const reduced=()=>root.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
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
  function stopAnimation(){if(animation){animation.cancel();animation=null;}}
  function animate(element,from){
   if(!element||!from||reduced()||typeof element.animate!=='function')return;
   stopAnimation();
   try{
    const a=element.animate([{translate:from+'px 0'},{translate:'0px 0'}],{duration:100,easing:'cubic-bezier(.2,.8,.2,1)'});
    animation=a;a.onfinish=()=>{if(animation===a)animation=null;};
   }catch{}
  }
  function clear(animateBack=false){
   const g=gesture;gesture=null;interaction=false;
   if(g?.element&&g.moved){
    g.element.style.translate=g.original;
    if(animateBack)animate(g.element,g.offset);
   }
   return g;
  }
  area.addEventListener('touchstart',e=>{
   clear();
   const page=current(),element=surface();
   if(!enabled()||!order.includes(page)||!element?.contains(e.target)||e.touches.length!==1||blocked(e.target))return;
   const t=e.touches[0];
   if(t.clientX<24||t.clientX>root.innerWidth-24)return;
   stopAnimation();interaction=true;
   gesture={id:t.identifier,x:t.clientX,y:t.clientY,date:Date.now(),page,horizontal:false,element,original:element.style.translate,moved:false,offset:0};
  },{passive:true});
  area.addEventListener('touchmove',e=>{
   const g=gesture;if(!g)return;
   if(e.touches.length!==1||!enabled()||current()!==g.page){clear();return;}
   const t=Array.from(e.touches).find(t=>t.identifier===g.id);if(!t){clear();return;}
   const dx=t.clientX-g.x,dy=t.clientY-g.y;
   if(!g.horizontal&&Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)*1.1){clear();return;}
   const next=adjacent(order,g.page,dx);
   if(!g.horizontal&&Math.abs(dx)>=8&&Math.abs(dx)>Math.abs(dy)*1.35&&next)g.horizontal=true;
   if(!g.horizontal)return;
   if(e.cancelable)e.preventDefault();
   if(!reduced()){
    g.offset=Math.sign(dx)*Math.min(next?88:18,Math.abs(dx)*(next ? .55 : .18));
    g.element.style.translate=g.offset+'px 0';g.moved=true;
   }
  },{passive:false});
  area.addEventListener('touchend',e=>{
   const g=gesture;if(!g)return;
   if(e.touches.length||!enabled()||current()!==g.page){clear();return;}
   const t=Array.from(e.changedTouches).find(t=>t.identifier===g.id);if(!t){clear(true);return;}
   const dx=t.clientX-g.x,next=destination(order,g.page,dx,t.clientY-g.y,Date.now()-g.date);
   if(!next){if(g.horizontal&&e.cancelable)e.preventDefault();clear(true);return;}
   if(e.cancelable)e.preventDefault();
   clear();switching=true;
   try{go(next);}finally{switching=false;}
   // New content is visible immediately; never wait for an animation to finish.
   if(current()===next)animate(surface(),dx<0?32:-32);
  },{passive:false});
  area.addEventListener('touchcancel',()=>clear(true),{passive:true});
  root.addEventListener('popstate',()=>{clear();stopAnimation();});
 }
 const api={destination,install,isSwitching:()=>switching,isInteracting:()=>interaction};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.deltaSwipeNavigation=api;
})(typeof window!=='undefined'?window:globalThis);
