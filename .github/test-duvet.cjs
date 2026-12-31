const assert=require('node:assert/strict');
const {check,costs}=require('../duvet-washing-machine-calculator/checker');
const rated={size:'King',capacity:9,tog:10.5,maxTog:10.5,weight:3,limit:3,care:'yes',manual:'yes',fit:'yes',dry:'air',fill:'Synthetic'};
const run=x=>check({...rated,...x}).status;
assert.equal(run({}),'likely');
for(const k of ['care','manual','fit','dry']){
  assert.equal(run({[k]:'unknown'}),'pending');
  assert.equal(run({[k]:'no'}),'stop');
}
for(const x of [{capacity:7},{weight:null},{tog:null},{limit:10},{fill:'Unknown'},{size:'Super king',capacity:8}])assert.equal(run(x),'pending');
for(const x of [{weight:3.1},{weight:10,limit:null},{maxTog:10},{care:'no',fit:'unknown',manual:'unknown'}])assert.equal(run(x),'stop');
assert.equal(run({weight:null,limit:null,tog:15,maxTog:null}),'likely');
const bill={washEnergy:0.9,rate:25,detergent:0.2,litres:65,water:4,dryEnergy:2,timed:true,minutes:35,block:10,price:1,shopWash:8};
assert.equal(costs(bill).difference,10.81);
assert.equal(costs({...bill,minutes:30}).blocks,3);
assert.equal(costs({...bill,minutes:0}).shop,8);
assert.equal(costs({...bill,timed:false,flat:3.5}).shop,11.5);
assert.equal(costs({...bill,dryEnergy:0,water:0}).home,0.43);
console.log('Duvet checks and price tests passed');
