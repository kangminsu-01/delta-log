// 데이터 보관함 공통 그래프: 실제 기록의 날짜와 단위에 기반한 PB/SB 진행 이력.
// 기록 계산 및 원본 저장 구조에는 관여하지 않는다.
(function(){
 const NS='http://www.w3.org/2000/svg',t=(a,b)=>document.documentElement.lang==='ko'?a:b;
 function el(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;}
 function svg(tag,attrs,text){const e=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));if(text!=null)e.textContent=text;return e;}
 function niceStep(value){const p=Math.pow(10,Math.floor(Math.log10(value)));return ([1,2,2.5,5,10].find(n=>n*p>=value)||10)*p;}
 window.deltaArchiveChart=function(parent,records,{unit,digits,direction,label,total}){
  const r=records.filter(x=>Number.isFinite(Number(x.value))&&Number.isFinite(Date.parse(x.date))).map(x=>({...x,value:Number(x.value)})).sort((a,b)=>a.date.localeCompare(b.date));
  if(!r.length){parent.append(el('p',t('기록 없음','No records')));return;}
  const card=el('div',null,'archive-chart314'),first=r[0],last=r.at(-1),change=last.value-first.value;
  const f=v=>Number(v).toFixed(digits),signed=v=>(v>0?'+':v<0?'−':'')+f(Math.abs(v));
  const summary=el('div',null,'archive-chart-summary314');
  const metric=(label,value,sub)=>{const d=el('div');d.append(el('small',label),el('strong',value),el('small',sub));return d;};
  summary.append(metric(label,f(last.value)+' '+unit,last.date),metric(t('첫 기록 대비 개선','Improvement from first'),f(Math.abs(change))+' '+unit,((direction==='lower'?-change:change)/first.value*100).toFixed(1)+'%'),metric(t('갱신 횟수','Record improvements'),String(Math.max(0,r.length-1)),t('유효 기록 ','Valid records ')+String(total??r.length)));
  card.append(summary,el('p',first.date+' – '+last.date,'archive-period314'));
  const low=Math.min(...r.map(x=>x.value)),high=Math.max(...r.map(x=>x.value));
  const pad=Math.max((high-low)*.08,Math.pow(10,-digits)*2);
  const step=niceStep(Math.max(high-low+2*pad,pad*4)/4),min=Math.max(0,Math.floor((low-pad)/step)*step),max=Math.max(min+step,Math.ceil((high+pad)/step)*step);
  const t0=Date.parse(first.date),t1=Date.parse(last.date),left=55,right=344,top=16,bottom=174;
  const x=d=>t0===t1?(left+right)/2:left+(right-left)*(Date.parse(d)-t0)/(t1-t0),y=v=>bottom-(bottom-top)*(v-min)/(max-min);
  const chart=svg('svg',{viewBox:'0 0 360 210',role:'group','aria-label':label+' '+t('날짜별 최고 기록','Record progression'),class:'archive-chart-svg314'});
  const axes=svg('g',{class:'archive-chart-axes314'});chart.append(axes);
  const tickDigits=Math.max(0,Math.min(digits,Math.ceil(-Math.log10(step))+1));
  for(let i=0;i<=Math.round((max-min)/step);i++){const value=min+i*step,yy=y(value);axes.append(svg('line',{x1:left,y1:yy,x2:right,y2:yy,class:'archive-grid314'}),svg('text',{x:left-7,y:yy+3.5,'text-anchor':'end'},value.toFixed(tickDigits)));}
  axes.append(svg('text',{x:4,y:9},unit));
  for(const fraction of t0===t1?[.5]:t1-t0<172800000?[0,1]:[0,.5,1]){
   const xx=left+(right-left)*fraction,date=new Date(t0+(t1-t0)*fraction).toISOString().slice(0,10);
   axes.append(svg('line',{x1:xx,y1:bottom,x2:xx,y2:bottom+4,class:'archive-grid314'}),svg('text',{x:xx,y:bottom+19,'text-anchor':fraction===0?'start':fraction===1?'end':'middle'},date));
  }
  chart.append(svg('polyline',{points:r.map(a=>x(a.date)+','+y(a.value)).join(' '),fill:'none',class:'archive-plot314'}));
  const control=el('div',null,'archive-point-control314'),pick=el('select');pick.setAttribute('aria-label',t('기록 선택','Select record'));
  const detail=el('div',null,'archive-point-detail314');detail.setAttribute('aria-live','polite');
  const dots=[];
  function select(i){
   const a=r[i];if(!a)return;pick.value=String(i);
   dots.forEach((dot,j)=>{dot.setAttribute('aria-pressed',String(i===j));dot.setAttribute('r',i===j?'5.5':'3.4');});
   detail.replaceChildren(el('strong',f(a.value)+' '+unit),el('span',a.date),el('span',i?t('직전 최고 기록 대비 ','vs previous best ')+signed(a.value-r[i-1].value)+' '+unit:t('첫 기록','First record')));
  }
  for(const [i,a] of r.entries()){
   const dot=svg('circle',{cx:x(a.date),cy:y(a.value),r:3.4,tabindex:0,role:'button','aria-label':a.date+' '+f(a.value)+' '+unit,class:'archive-point314'});
   dot.append(svg('title',{},a.date+' · '+f(a.value)+' '+unit));dot.addEventListener('click',()=>select(i));dot.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(i);}});chart.append(dot);dots.push(dot);
   pick.add(new Option(a.date+' · '+f(a.value)+' '+unit,String(i)));
  }
  pick.onchange=()=>select(Number(pick.value));control.append(pick,detail);card.append(chart,control);select(r.length-1);
  const heading=el('h3',t('기록 변화','Record history'));card.append(heading);
  const table=el('table',null,'archive-history314'),head=el('thead'),hr=el('tr');for(const l of [t('날짜','Date'),t('기록','Record')+' ('+unit+')',t('변화','Change')+' ('+unit+')'])hr.append(el('th',l));head.append(hr);table.append(head);
  const body=el('tbody');[...r].reverse().forEach((a,index)=>{const i=r.length-1-index,row=el('tr');row.append(el('td',a.date),el('td',f(a.value)),el('td',i?signed(a.value-r[i-1].value):'—'));body.append(row);});table.append(body);card.append(table);parent.append(card);
 };
})();
