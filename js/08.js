
// 33.2 풀런 FNS 선택 상태 동기화
(()=>{const sync=()=>{const input=document.getElementById('time');const box=document.querySelector('#timeFields .speed-code-buttons');if(box)for(const b of box.children){const active=b.textContent===input.value.trim().replace(/\s+/g,' ').toUpperCase();b.classList.toggle('active',active);b.setAttribute('aria-pressed',String(active));}};document.getElementById('workoutForm').addEventListener('reset',()=>setTimeout(sync,0));const old=calculateNetTime;calculateNetTime=function(){const result=old.apply(this,arguments);sync();return result;};})();
