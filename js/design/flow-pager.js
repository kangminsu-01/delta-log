// Adapt the persistent pager to DELTA's document-scrolling pages.
// Real panel nodes stay mounted; only the track transform changes during drag.
(function(root){
 'use strict';
 function create({parent,panels,keys,initial,enabled,prepare=()=>true,commit,exclude='',alignTop=()=>0}){
  const viewport=document.createElement('div'),track=document.createElement('div');
  viewport.className='delta-flow-viewport';track.className='delta-flow-track';
  const first=panels.find(p=>p.parentNode===parent);
  if(first)parent.insertBefore(viewport,first);else parent.append(viewport);
  viewport.append(track);
  const original=panels.map(p=>({inert:p.hasAttribute('inert'),aria:p.getAttribute('aria-hidden')}));
  panels.forEach(p=>{p.classList.add('delta-flow-pane');track.append(p);});
  let basis=Math.max(0,keys.indexOf(initial)),active=false,moving=false,silent=false,committing=false,engine=null;
  function layout(){
   panels.forEach((p,i)=>{
    p.style.setProperty('--delta-slot',String(i-basis));
    p.toggleAttribute('data-flow-current',i===basis);
    if(active){p.toggleAttribute('inert',i!==basis);p.setAttribute('aria-hidden',String(i!==basis));}
    else {p.toggleAttribute('inert',original[i].inert);if(original[i].aria===null)p.removeAttribute('aria-hidden');else p.setAttribute('aria-hidden',original[i].aria);}
   });
  }
  function stopLayout(){
   moving=false;viewport.classList.remove('delta-flow-moving');viewport.style.minHeight='';
   for(const p of panels){p.style.removeProperty('--delta-pane-top');p.style.removeProperty('--delta-pane-limit');}
  }
  function startLayout({index,direction}){
   if(!active||!enabled())return false;
   // Materialize any stale neighbor before the first translated frame, without replacing the current page.
   for(const i of [index,index-direction,index+direction])if(i>=0&&i<keys.length&&i!==basis){try{prepare(keys[i]);}catch{}}
   if(!moving){
    const rect=viewport.getBoundingClientRect(),offset=Math.max(0,Math.round(alignTop()-rect.top));
    viewport.style.minHeight=Math.max(viewport.offsetHeight,Math.ceil(root.innerHeight-rect.top))+'px';
    for(const p of panels){p.style.setProperty('--delta-pane-top',offset+'px');p.style.setProperty('--delta-pane-limit',root.innerHeight+64+'px');}
    moving=true;viewport.classList.add('delta-flow-moving');
   }
   return true;
  }
  function align(index){
   silent=true;
   try{engine?.go(index);}finally{silent=false;}
  }
  function sync(key,force=false){
   const i=keys.indexOf(key),next=i>=0&&enabled();
   if(!force&&next===active&&(!next||i===basis))return;
   stopLayout();active=next;if(i>=0)basis=i;
   viewport.classList.toggle('delta-flow-active',active);
   layout();align(basis);
  }
  engine=root.DeltaPagerV2.create({viewport,track,initial:basis,enabled:()=>active&&enabled(),allowMouse:false,manageAccessibility:false,origin:()=>basis,exclude,onDragStart:startLayout,
   onSettle:({index})=>{
    if(silent)return;
    if(!active||!enabled()){stopLayout();align(basis);return;}
    if(index===basis){stopLayout();engine.repaint();return;}
    // At the exact end of the movement, make the destination the flow anchor.
    // Reanchor and update application state within one task; no detached preview or swap frame.
    committing=true;
    try{commit(keys[index]);}finally{committing=false;}
    stopLayout();basis=index;layout();engine.repaint();
   }
  });
  sync(initial,true);
  return {viewport,track,sync(key,force=false){if(!committing)sync(key,force);},cancel(){if(!committing){stopLayout();align(basis);}},get committing(){return committing;},get interacting(){return moving||engine.interacting;},get current(){return active?keys[basis]:null;}};
 }
 root.DeltaFlowPager={create};
})(window);
