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
