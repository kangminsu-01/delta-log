const assert=require('node:assert/strict'),{destination,offsets}=require('../js/design/swipe-navigation.js');
const hub=['home','events','rankings','teams','search'],log=['feed','home','statistics','search'];
for(const order of [hub,log]){
 for(let i=0;i<order.length;i++){
  assert.equal(destination(order,order[i],-110,7,250),order[i+1]||null);
  assert.equal(destination(order,order[i],110,7,250),order[i-1]||null);
  assert.equal(destination(order,order[i],-40,0,250),null);
  assert.equal(destination(order,order[i],-45,5,250),order[i+1]||null);
  assert.equal(destination(order,order[i],-32,3,90),order[i+1]||null);
  assert.equal(destination(order,order[i],32,3,90),order[i-1]||null);
  assert.equal(destination(order,order[i],-23,0,60),null);
  assert.equal(destination(order,order[i],-32,3,220),null);
  assert.equal(destination(order,order[i],-110,90,250),null);
  assert.equal(destination(order,order[i],-110,2,1000),null);
 }
}
assert.equal(destination(log,'entryPage',-110,0,200),null);
assert.equal(destination(log,'profile',-110,0,200),null);
assert.equal(destination(hub,'athlete',-110,0,200),null);
assert.equal(destination(hub,'event',-110,0,200),null);
console.log('Swipe direction, boundaries and excluded pages passed.');

assert.deepEqual(offsets(-180,390),{current:-180,next:210});
assert.deepEqual(offsets(180,390),{current:180,next:-210});
assert.deepEqual(offsets(-500,390),{current:-390,next:0});
console.log('Adjacent-page tracking passed.');

const v2=require('../pager-preview/pager-v2.js');
assert.equal(v2.destination(0,5,-42,0,390),1);
assert.equal(v2.destination(0,5,-28,-.5,390),1);
assert.equal(v2.destination(1,5,-28,.5,390),1);
assert.equal(v2.destination(4,5,-150,-2,390),4);
assert.equal(v2.destination(0,5,150,2,390),0);
assert.equal(v2.destination(2,5,28,.6,390),1);
assert.equal(v2.destination(2,5,15,.7,390),2);
assert.equal(v2.releaseSpeed([{t:10,x:100},{t:50,x:80}],70,70),-.5);
assert.equal(v2.releaseSpeed([{t:10,x:100}],200,70),0);
const slow=v2.spring(0,-390,0,80),fast=v2.spring(0,-390,-1500,80);
assert(fast.position<slow.position&&fast.position>=-390,'Flick must carry velocity, without overshoot');
for(let t=0;t<=480;t+=4){
 const a=v2.spring(-125,-390,-1700,t),b=v2.spring(-125,0,1700,t);
 assert(a.position>=-390&&b.position<=0,'Critically damped spring must not cross its target');
}
assert(Math.abs(v2.spring(0,-390,0,480).position+390)<.1);
console.log('Persistent pager velocity, damping, and tab boundaries passed.');

const productionV2=require('../js/design/pager-v2.js');
assert.equal(productionV2.destination(1,4,-42,0,390),2);
assert(Math.abs(productionV2.spring(0,-390,-500,180).position+390)<5,'Faster production settling');
console.log('Production pager physics passed.');

// A synthesized click from a swipe is suppressed. A fresh press is a new gesture.
{
 const listeners={},root={performance:{now:()=>100},document:{querySelector:()=>null},
  matchMedia:()=>({matches:true}),innerWidth:390,addEventListener:(k,f)=>{listeners[k]=f},
  requestAnimationFrame:()=>1,cancelAnimationFrame:()=>{}};
 require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('../js/design/pager-v2.js'),'utf8'),root);
 const viewport={clientWidth:390,addEventListener:root.addEventListener};
 const track={parentElement:viewport,style:{},children:[{},{}]};
 root.DeltaPagerV2.create({viewport,track,manageAccessibility:false,allowMouse:false});
 const ev={isPrimary:true,button:0,pointerId:2,pointerType:'touch',target:{closest:()=>null},clientX:300,clientY:20};
 listeners.pointerdown(ev);
 listeners.pointermove({...ev,clientX:120});
 listeners.pointerup({...ev,clientX:120});
 let blocked=0;
 const click={preventDefault:()=>blocked++,stopImmediatePropagation:()=>{}};
 listeners.click(click);assert.equal(blocked,1);
 listeners.pointerdown({...ev,pointerType:'mouse'});
 listeners.click(click);assert.equal(blocked,1,'New filter tap after swipe must work immediately');
}
