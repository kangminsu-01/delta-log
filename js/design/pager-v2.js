// DELTA persistent-panel pager: x-axis lock, frame-coalesced drag, velocity-driven spring.
// UI and data rendering are deliberately decoupled from motion.
(function(root){
 'use strict';
 const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
 function destination(index,count,dx,speed,width){
  if(!dx||(!Number.isFinite(speed)))return index;
  const direction=Math.sign(dx),distance=Math.abs(dx);
  const flick=distance>=24&&Math.sign(speed)===direction&&Math.abs(speed)>=.22;
  if(distance<Math.min(42,width*.18)&&!flick)return index;
  return clamp(index-direction,0,count-1);
 }
 function spring(from,to,velocity,elapsed){
  const delta=from-to,v=clamp(velocity,-3000,3000);
  const omega=34+Math.min(18,Math.abs(v)/155),t=Math.max(0,elapsed)/1000;
  // Critical damping: preserve release momentum without overshooting the target.
  const initial=delta===0?0:(v*delta<0?Math.sign(v)*Math.min(Math.abs(v),Math.abs(delta)*omega):v);
  const decay=Math.exp(-omega*t),term=initial+omega*delta;
  return {position:to+(delta+term*t)*decay,velocity:(initial-omega*term*t)*decay};
 }
 function releaseSpeed(samples,now,x){
  const recent=samples.filter(s=>now-s.t<=100);
  if(!recent.length)return 0;
  const first=recent[0],dt=now-first.t;
  return dt>=12?clamp((x-first.x)/dt,-3,3):0;
 }
 function create({viewport,track,initial=0,enabled=()=>true,onChange=()=>{},onSettle=()=>{},onDragStart=()=>true,allowMouse=true,exclude='',manageAccessibility=true,origin=()=>0}){
  if(!viewport||!track||track.parentElement!==viewport)throw new Error('Pager needs a viewport and its persistent track');
  const panels=[...track.children];if(!panels.length)throw new Error('Pager needs at least one panel');
  let index=clamp(initial,0,panels.length-1),width=viewport.clientWidth||root.innerWidth,position=-index*width;
  let drag=null,motion=null,frame=0,dragFrame=0,suppressClickUntil=0,destroyed=false;
  const ignored='input,textarea,select,[contenteditable]:not([contenteditable="false"]),video,canvas,[data-no-page-swipe],dialog,[role="dialog"]'+(exclude?','+exclude:'');
  const reduced=()=>root.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
  function paint(x){position=x;const dx=x+origin()*width;track.style.transform=Math.abs(dx)<.01?'':'translate3d('+dx+'px,0,0)';}
  function syncAccessibility(){
   if(!manageAccessibility)return;
   panels.forEach((node,i)=>{
    node.toggleAttribute('inert',i!==index);node.setAttribute('aria-hidden',String(i!==index));
   });
  }
  function select(next,reason){
   const changed=next!==index;index=next;syncAccessibility();
   if(changed)onChange(index,reason);
  }
  function stopMotion(){
   if(frame)root.cancelAnimationFrame(frame);
   if(motion){track.style.willChange='';motion=null;}
   frame=0;
  }
  function stopDrag(){
   if(dragFrame)root.cancelAnimationFrame(dragFrame);
   dragFrame=0;
   if(drag?.captured&&viewport.hasPointerCapture?.(drag.id)){
    try{viewport.releasePointerCapture(drag.id);}catch{}
   }
   drag=null;
  }
  function settle(next,speed,start,reason){
   stopMotion();select(next,reason);
   const target=-index*width,from=position;
   if(reduced()||Math.abs(from-target)<.5){paint(target);track.style.willChange='';onSettle({index,reason,ms:Math.max(0,root.performance.now()-start)});return;}
   track.style.willChange='transform';
   const began=root.performance.now();
   motion={target,from,speed,began,start,reason};
   function tick(now){
    if(!motion||destroyed)return;
    const m=motion,elapsed=Math.max(0,now-m.began),s=spring(m.from,m.target,m.speed,elapsed);
    paint(s.position);
    if((Math.abs(s.position-m.target)<1.1&&Math.abs(s.velocity)<18)||elapsed>=360){
     paint(m.target);stopMotion();onSettle({index,reason:m.reason,ms:Math.max(0,now-m.start)});return;
    }
    frame=root.requestAnimationFrame(tick);
   }
   frame=root.requestAnimationFrame(tick);
  }
  function go(next){
   stopDrag();stopMotion();width=viewport.clientWidth||width;
   const began=root.performance.now();select(clamp(Math.trunc(next),0,panels.length-1),'tap');
   paint(-index*width);track.style.willChange='';
   onSettle({index,reason:'tap',ms:root.performance.now()-began});
  }
  function blocked(target){
   if(!target?.closest||target.closest(ignored)||document.querySelector('dialog[open]'))return true;
   for(let el=target;el&&el!==viewport;el=el.parentElement){
    if(el.scrollWidth>el.clientWidth+8&&/auto|scroll/.test(root.getComputedStyle(el).overflowX))return true;
   }
   return false;
  }
  function down(e){
   // Do not swallow a new tap during the previous swipe's click guard.
   if(e.isPrimary&&e.button===0)suppressClickUntil=0;
   if(destroyed||!enabled()||!e.isPrimary||e.button!==0||(!allowMouse&&e.pointerType==='mouse')||blocked(e.target))return;
   if(e.pointerType==='touch'&&(e.clientX<24||e.clientX>root.innerWidth-24))return;
   if(drag)stopDrag();
   const now=root.performance.now();
   drag={id:e.pointerId,x:e.clientX,y:e.clientY,base:position,locked:false,captured:false,dx:0,offset:position,samples:[{t:now,x:e.clientX}]};
  }
  function move(e){
   const g=drag;if(!g||e.pointerId!==g.id||!enabled())return;
   const dx=e.clientX-g.x,dy=e.clientY-g.y,now=root.performance.now();
   if(!g.locked){
    if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)*1.1){stopDrag();return;}
    if(Math.abs(dx)<7||Math.abs(dx)<Math.abs(dy)*1.3)return;
    if(onDragStart({index,direction:Math.sign(dx)})===false){stopDrag();return;}
    stopMotion();g.base=position;g.locked=true;track.style.willChange='transform';
    try{viewport.setPointerCapture(e.pointerId);g.captured=true;}catch{}
   }
   if(e.cancelable)e.preventDefault();
   g.dx=dx;g.samples.push({x:e.clientX,t:now});g.samples=g.samples.filter(s=>now-s.t<=130);
   const min=-(panels.length-1)*width,max=0,raw=g.base+dx;
   const limitMin=Math.max(min,-(index+1)*width),limitMax=Math.min(max,-(index-1)*width);
   g.offset=raw<limitMin?limitMin-Math.min(26,(limitMin-raw)*.18):raw>limitMax?limitMax+Math.min(26,(raw-limitMax)*.18):raw;
   if(!dragFrame)dragFrame=root.requestAnimationFrame(()=>{dragFrame=0;if(drag===g)paint(g.offset);});
  }
  function up(e){
   const g=drag;if(!g||e.pointerId!==g.id)return;
   const now=root.performance.now(),locked=g.locked;
   if(!locked){stopDrag();return;}
   if(e.cancelable)e.preventDefault();
   paint(g.offset);
   const speed=releaseSpeed(g.samples,now,e.clientX),next=destination(index,panels.length,g.dx,speed,width);
   // Prevent a swipe from activating the card beneath the finger.
   suppressClickUntil=now+280;stopDrag();
   settle(next,speed*1000,now,next===index?'cancel':'swipe');
  }
  function cancel(e){
   if(!drag||(e&&e.pointerId!==drag.id))return;
   const locked=drag.locked;stopDrag();
   if(locked)settle(index,0,root.performance.now(),'cancel');
  }
  function suppress(e){
   if(root.performance.now()<suppressClickUntil){e.preventDefault();e.stopImmediatePropagation();}
  }
  function resize(){
   const next=viewport.clientWidth;if(!next||next===width)return;
   stopDrag();stopMotion();width=next;paint(-index*width);
  }
  viewport.addEventListener('pointerdown',down,{passive:true});
  root.addEventListener('pointermove',move,{passive:false});
  root.addEventListener('pointerup',up,{passive:false});
  root.addEventListener('pointercancel',cancel,{passive:true});
  viewport.addEventListener('click',suppress,true);
  const observer=typeof root.ResizeObserver==='function'?new root.ResizeObserver(resize):null;observer?.observe(viewport);
  root.addEventListener('resize',resize);
  paint(position);syncAccessibility();
  return {go,resize,repaint:()=>paint(position),get index(){return index;},get position(){return position;},get interacting(){return !!drag?.locked||!!motion;},
   destroy(){destroyed=true;stopDrag();stopMotion();observer?.disconnect();root.removeEventListener('resize',resize);viewport.removeEventListener('pointerdown',down);root.removeEventListener('pointermove',move);root.removeEventListener('pointerup',up);root.removeEventListener('pointercancel',cancel);viewport.removeEventListener('click',suppress,true);if(manageAccessibility)panels.forEach(n=>{n.removeAttribute('inert');n.removeAttribute('aria-hidden');});track.style.transform='';track.style.willChange='';}
  };
 }
 const api={create,destination,spring,releaseSpeed};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.DeltaPagerV2=api;
})(typeof window!=='undefined'?window:globalThis);
