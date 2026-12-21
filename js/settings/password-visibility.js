// 입력값은 건드리지 않고 현재 칸의 표시 방식만 변경한다.
(function(){
 const svg=(shown)=>'<svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(shown?'<path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.2A10.6 10.6 0 0112 5c6 0 9.5 7 9.5 7a16.7 16.7 0 01-2.3 3.2M6.5 6.5C3.9 8.5 2.5 12 2.5 12s3.5 7 9.5 7a9.6 9.6 0 004.2-.9"/>':'<path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z"/><circle cx="12" cy="12" r="2.5"/>')+'</svg>';
 function mount(input){
  if(!input||input.dataset.deltaEye)return;
  input.dataset.deltaEye='1';
  const wrap=document.createElement('span');wrap.className='delta-password-wrap';
  const button=document.createElement('button');button.type='button';button.className='delta-password-eye';
  function render(){const shown=input.type==='text';button.innerHTML=svg(shown);button.setAttribute('aria-label',shown?dlText('비밀번호 숨기기','Hide password'):dlText('비밀번호 보기','Show password'));button.setAttribute('aria-pressed',String(shown));}
  input.before(wrap);wrap.append(input,button);button.onclick=()=>{input.type=input.type==='password'?'text':'password';render();};render();
  return {hide(){input.type='password';render();}};
 }
 const mounted=[$('authPassword'),$('authPasswordConfirm')].map(mount);
 function hideAuth(){mounted.forEach(x=>x?.hide());}
 $('authToggle').addEventListener('click',hideAuth);
 window.deltaPasswordVisibility={mount,hideAuth};
})();
