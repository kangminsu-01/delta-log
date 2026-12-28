(()=>{
 const selector='input[type=date]:not(.date-source)';
 function connect(x){
  if(x.id==="date"||x.closest('.training-date-wrap,.comp-date-control,.date-shell')||x.hidden)return;
  const shell=document.createElement('span'),field=document.createElement('input'),calendar=document.createElement('span');
  shell.className='date-shell';field.type='text';field.placeholder='YYYY/MM/DD';field.inputMode='numeric';field.autocomplete='off';field.maxLength=10;field.setAttribute('aria-label',(x.getAttribute('aria-label')||x.labels?.[0]?.textContent.trim()||'날짜')+' YYYY/MM/DD');
  calendar.className='calendar-icon';calendar.innerHTML='<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.7"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/></svg>';
  x.before(shell);x.classList.add('date-source');shell.append(field,calendar);calendar.append(x);
  function show(){field.value=x.value.replaceAll('-','/');field.disabled=x.disabled;field.setCustomValidity('');}
  const prop=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value');
  Object.defineProperty(x,'value',{configurable:true,get:prop.get,set(v){prop.set.call(this,v);show()}});
  x.addEventListener('input',show);x.addEventListener('change',show);
  x.form?.addEventListener('reset',()=>queueMicrotask(show));show();
  field.oninput=e=>{
   e.stopPropagation();const raw=field.value.replace(/\D/g,'').slice(0,8);
   const display=[raw.slice(0,4),raw.slice(4,6),raw.slice(6)].filter(Boolean).join('/');
   field.value=display;prop.set.call(x,raw.length===8?display.replaceAll('/','-'):'');
   field.setCustomValidity(raw&&!x.value?'YYYY/MM/DD 형식으로 입력해 줘.':'');
   if(!raw||x.value)x.dispatchEvent(new Event('input',{bubbles:true}));
  };
  field.onchange=e=>{e.stopPropagation();if(field.checkValidity())x.dispatchEvent(new Event('change',{bubbles:true}));else field.reportValidity()};
  new MutationObserver(show).observe(x,{attributes:true,attributeFilter:['disabled','value']});
 }
 function scan(n){if(n.matches?.(selector))connect(n);n.querySelectorAll?.(selector).forEach(connect)}
 scan(document);new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(scan))).observe(document.body,{childList:true,subtree:true});
})();
