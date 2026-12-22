// Public Home is the real app. Personal screens request authentication on demand.
(function(){
 let pendingPage='feed';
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
   if(!location.pathname.startsWith('/login/'))history.replaceState(null,'','/login/');
   window.scrollTo(0,0);return;
  }
  if(!approved&&page==='feed'){showGuestHome();return;}
  return previousOpen(page);
 };
 // The existing sign-in form remains the only production authentication path.
 $('desktopSettings396')?.addEventListener('click',e=>{if(!approved){e.preventDefault();e.stopImmediatePropagation();openPage('profile');}},true);
 const entry=$('authGate').querySelector('.public-home-link340');
 entry?.addEventListener('click',e=>{if(typeof recovery!=='undefined'&&recovery)return;e.preventDefault();showGuestHome();});
 const label=()=>{if(!approved){$('feedFallback340').textContent=document.documentElement.lang==='ko'?'로그인':'Sign in';$('feedProfile340').setAttribute('aria-label',document.documentElement.lang==='ko'?'로그인':'Sign in');}};
 new MutationObserver(label).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});new MutationObserver(label).observe(document.body,{attributes:true,attributeFilter:['class']});label();
})();
