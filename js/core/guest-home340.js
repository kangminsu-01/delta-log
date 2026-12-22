// Public Home is the real app. Personal screens request authentication on demand.
(function(){
 let pendingPage=history.state?.deltaGuestPage||'feed';
 const previousOpen=openPage;
 function showGuestHome(){
  pendingPage='feed';document.body.classList.remove('delta-auth-view');
  if(location.pathname!=='/')history.replaceState(null,'','/');
  previousOpen('feed');
 }
 window.deltaShowGuestHome340=showGuestHome;
 window.deltaAfterLogin340=function(){
  const target=pendingPage;pendingPage='feed';document.body.classList.remove('delta-auth-view');
  history.replaceState(null,'','/');previousOpen(target);
 };
 openPage=function(page){
  if(!approved&&page!=='feed'){
   pendingPage=page;document.body.classList.add('delta-auth-view');
   if(!location.pathname.startsWith('/login/'))history.pushState({deltaGuestPage:page},'','/login/');
   else if(history.state?.deltaGuestPage)history.replaceState({...history.state,deltaGuestPage:page},'');
   window.scrollTo(0,0);return;
  }
  if(!approved&&page==='feed'){showGuestHome();return;}
  return previousOpen(page);
 };
 // The existing sign-in form remains the only production authentication path.
 $('desktopSettings396')?.addEventListener('click',e=>{if(!approved){e.preventDefault();e.stopImmediatePropagation();openPage('profile');}},true);
 const authGate=$('authGate');
 const recoveryActive=()=>typeof recovery!=='undefined'&&recovery;
 function backFromAuth(){
  if(approved||recoveryActive())return;
  if(history.state?.deltaGuestPage)history.back();else showGuestHome();
 }
 authGate.querySelector('.auth-home346')?.addEventListener('click',e=>{if(recoveryActive())return;e.preventDefault();backFromAuth();});
 let swipeStart=null;
 window.addEventListener('popstate',()=>{
  swipeStart=null;
  if(approved||recoveryActive())return;
  if(location.pathname.startsWith('/login/')){
   pendingPage=history.state?.deltaGuestPage||'feed';document.body.classList.add('delta-auth-view');window.scrollTo(0,0);
  }else if(document.body.classList.contains('delta-auth-view'))showGuestHome();
 });
 authGate.addEventListener('touchstart',e=>{
  swipeStart=null;
  if(window.deltaDesktopProfile?.matches||recoveryActive()||e.touches.length!==1||document.querySelector('dialog[open]')||e.target.closest('input,textarea,select,[contenteditable]'))return;
  const touch=e.touches[0];if(touch.clientX>32)return;
  swipeStart={x:touch.clientX,y:touch.clientY,id:touch.identifier};
 },{passive:true});
 authGate.addEventListener('touchmove',e=>{
  if(!swipeStart)return;
  const touch=e.touches.length===1&&e.touches[0];
  if(!touch||touch.identifier!==swipeStart.id){swipeStart=null;return;}
  const dx=touch.clientX-swipeStart.x,dy=touch.clientY-swipeStart.y;
  if(Math.abs(dy)>14&&Math.abs(dy)>Math.max(0,dx)*1.3){swipeStart=null;return;}
  if(dx>14&&dx>Math.abs(dy)*1.6&&e.cancelable)e.preventDefault();
 },{passive:false});
 authGate.addEventListener('touchcancel',()=>{swipeStart=null;},{passive:true});
 authGate.addEventListener('touchend',e=>{
  const start=swipeStart;swipeStart=null;if(!start)return;
  const touch=Array.from(e.changedTouches).find(t=>t.identifier===start.id);if(!touch)return;
  const dx=touch.clientX-start.x,dy=touch.clientY-start.y;
  if(dx>65&&dx>Math.abs(dy)*1.6){if(e.cancelable)e.preventDefault();backFromAuth();}
 },{passive:false});
 const label=()=>{if(!approved){$('feedFallback340').textContent=document.documentElement.lang==='ko'?'로그인':'Sign in';$('feedProfile340').setAttribute('aria-label',document.documentElement.lang==='ko'?'로그인':'Sign in');}};
 new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});new MutationObserver(label).observe(document.body,{attributes:true,attributeFilter:['class']});label();
})();
