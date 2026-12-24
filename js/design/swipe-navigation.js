// Mobile tab pager: adjacent content tracks the finger; taps remain instant.
(function(root){
 'use strict';
 let switching=false,interaction=false;
 const controllers=new Set();
 function adjacent(order,current,dx){
  const i=order.indexOf(current);return i<0||!dx?null:order[i+(dx<0?1:-1)]||null;
 }
 function destination(order,current,dx,dy,elapsed){
  const distance=Math.abs(dx),duration=Math.max(1,elapsed);
  if(elapsed>900||distance<Math.abs(dy)*1.35)return null;
  if(distance<42&&!(distance>=24&&duration<=180&&distance/duration>=0.22))return null;
  return adjacent(order,current,dx);
 }
 function offsets(dx,width,hasNext=true){
  const current=hasNext?Math.max(-width,Math.min(width,dx)):Math.sign(dx)*Math.min(18,Math.abs(dx)*.18);
  return {current,next:current+(dx<0?width:-width)};
 }
 function fast(fn){const before=switching;switching=true;try{return fn();}finally{switching=before;}}
 function runFast(fn){for(const cancel of controllers)cancel(false);return fast(fn);}
 function install({area,order,current,go,enabled=()=>true,exclude='',surface=()=>area,preview=()=>null,previewTop=rect=>Math.max(0,rect.top)}){
  let gesture=null,settling=null;
  const reduced=()=>root.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
  const ignored='input,textarea,select,[contenteditable]:not([contenteditable="false"]),canvas,video,dialog,[role="dialog"],[data-no-page-swipe],[data-delta-swipe-preview],'+
   '#calendarGrid,#homeRange,#calendarModes,#nav,nav'+(exclude?','+exclude:'');
  function blocked(target){
   if(!(target instanceof Element)||target.closest(ignored)||document.querySelector('dialog[open]'))return true;
   for(let el=target;el&&el!==area;el=el.parentElement){
    const s=getComputedStyle(el);
    if((el.scrollWidth>el.clientWidth+8&&/auto|scroll/.test(s.overflowX))||s.touchAction==='none'||s.touchAction==='pan-x')return true;
   }
   return false;
  }
  function removePreview(g){
   if(!g?.preview)return;
   const h=g.preview,e=h.element;
   e.style.cssText=h.css;e.removeAttribute('data-delta-swipe-preview');
   if(h.aria===null)e.removeAttribute('aria-hidden');else e.setAttribute('aria-hidden',h.aria);
   if(h.inert===null)e.removeAttribute('inert');else e.setAttribute('inert',h.inert);
   h.cleanup?.();g.preview=null;g.next=null;
  }
  function attach(g,next){
   if(g.next===next)return;
   removePreview(g);
   if(!next||reduced())return;
   let h;try{h=preview(next);}catch{return;}
   if(!h?.element||h.element===g.element)return;
   const e=h.element,rect=g.rect,top=previewTop(rect);
   g.preview={...h,css:e.style.cssText,aria:e.getAttribute('aria-hidden'),inert:e.getAttribute('inert')};g.next=next;
   e.setAttribute('data-delta-swipe-preview',next);e.setAttribute('aria-hidden','true');e.setAttribute('inert','');
   Object.entries({display:'block',position:'fixed',left:rect.left+'px',top:top+'px',width:rect.width+'px',height:Math.max(1,root.innerHeight-top)+'px','max-width':'none',margin:'0',overflow:'hidden','pointer-events':'none','box-sizing':'border-box','z-index':'2',background:getComputedStyle(document.body).backgroundColor,'will-change':'translate',transition:'none'}).forEach(([k,v])=>e.style.setProperty(k,v,'important'));
  }
  function move(g,dx,next){
   attach(g,next);
   const o=offsets(dx,g.width,!!g.preview);
   g.offset=o.current;g.sign=Math.sign(dx);
   if(!g.moved){
    g.element.style.willChange='translate';g.element.style.transition='none';
    document.documentElement.style.overflowX='clip';g.moved=true;
   }
   g.element.style.translate=o.current+'px 0';
   if(g.preview)g.preview.element.style.translate=o.next+'px 0';
  }
  function reset(g){
   if(!g)return;
   removePreview(g);
   if(g.moved){
    g.element.style.translate=g.original;g.element.style.willChange=g.willChange;g.element.style.transition=g.transition;
    document.documentElement.style.overflowX=g.overflowX;
   }
  }
  function complete(commit){
   const s=settling;if(!s)return;settling=null;clearTimeout(s.timer);
   for(const a of s.animations)a.cancel();
   reset(s.g);interaction=false;
   if(commit&&s.next&&enabled()&&current()===s.g.page)fast(()=>go(s.next));
  }
  function cancel(commit=false){
   complete(commit);
   if(gesture){const g=gesture;gesture=null;reset(g);}
   interaction=false;
  }
  controllers.add(cancel);
  function settle(g,next){
   gesture=null;
   if(!g.moved||reduced()||!g.preview||typeof g.element.animate!=='function'){
    reset(g);interaction=false;if(next)fast(()=>go(next));return;
   }
   const end=next?g.sign*g.width:0,duration=next?120:100;
   const animations=[],options={duration,easing:'cubic-bezier(.2,.8,.2,1)',fill:'forwards'};
   try{
    animations.push(g.element.animate([{translate:g.offset+'px 0'},{translate:end+'px 0'}],options));
    animations.push(g.preview.element.animate([{translate:g.preview.element.style.translate},{translate:(end-g.sign*g.width)+'px 0'}],options));
   }catch{for(const a of animations)a.cancel();reset(g);interaction=false;if(next)fast(()=>go(next));return;}
   settling={g,next,animations,timer:setTimeout(()=>complete(!!next),duration)};
  }
  area.addEventListener('touchstart',e=>{
   cancel(true);
   const page=current(),element=surface();
   if(!enabled()||!order.includes(page)||!element?.contains(e.target)||e.touches.length!==1||blocked(e.target))return;
   const t=e.touches[0];if(t.clientX<24||t.clientX>root.innerWidth-24)return;
   interaction=true;
   gesture={id:t.identifier,x:t.clientX,y:t.clientY,date:Date.now(),page,horizontal:false,element,rect:element.getBoundingClientRect(),width:root.innerWidth,original:element.style.translate,willChange:element.style.willChange,transition:element.style.transition,overflowX:document.documentElement.style.overflowX,moved:false,offset:0};
  },{passive:true});
  area.addEventListener('touchmove',e=>{
   const g=gesture;if(!g)return;
   if(e.touches.length!==1||!enabled()||current()!==g.page){cancel();return;}
   const t=Array.from(e.touches).find(t=>t.identifier===g.id);if(!t){cancel();return;}
   const dx=t.clientX-g.x,dy=t.clientY-g.y,next=adjacent(order,g.page,dx);
   if(!g.horizontal&&Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)*1.1){cancel();return;}
   if(!g.horizontal&&Math.abs(dx)>=8&&Math.abs(dx)>Math.abs(dy)*1.35&&next)g.horizontal=true;
   if(!g.horizontal)return;
   if(e.cancelable)e.preventDefault();
   if(!reduced())move(g,dx,next);
  },{passive:false});
  area.addEventListener('touchend',e=>{
   const g=gesture;if(!g)return;
   if(e.touches.length||!enabled()||current()!==g.page){cancel();return;}
   const t=Array.from(e.changedTouches).find(t=>t.identifier===g.id);if(!t){cancel();return;}
   const dx=t.clientX-g.x,next=destination(order,g.page,dx,t.clientY-g.y,Date.now()-g.date);
   if((next||g.horizontal)&&e.cancelable)e.preventDefault();
   // Direction can reverse on the final event; never settle toward the wrong tab.
   if(next&&g.next!==next&&!reduced())move(g,dx,next);
   settle(g,next);
  },{passive:false});
  area.addEventListener('touchcancel',()=>cancel(),{passive:true});
  root.addEventListener('popstate',()=>cancel());
 }
 const api={destination,offsets,install,runFast,isSwitching:()=>switching,isInteracting:()=>interaction};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.deltaSwipeNavigation=api;
})(typeof window!=='undefined'?window:globalThis);
