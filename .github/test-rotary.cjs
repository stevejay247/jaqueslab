const assert=require('node:assert/strict');
const {best,nearest,fit}=require('../rotary-washing-line-size-calculator/garden');
assert.equal(fit(225,261,60+30).spare,4.5);
assert.equal(fit(225,295,90).state,'tight');
assert.equal(fit(150,300,0).state,'blocked');
assert.equal(fit(225,270,90).state,'fits');
assert.equal(nearest({w:500,h:500,blocks:[{x:130,y:140,w:50,h:60}]},100,100).radius,50);
assert.equal(best({w:500,h:450,blocks:[]}).radius,225);
assert.equal(best({w:500,h:450,blocks:[{x:0,y:0,w:500,h:450}]}).radius,0);
let seed=9841;
const random=n=>((seed=seed*16807%2147483647)%n);
for(let i=0;i<120;i++){
  const w=20+random(20)*2,h=20+random(20)*2;
  const blocks=Array.from({length:1+random(5)},()=>{
    const x=random(w),y=random(h);
    return {x,y,w:1+random(w-x),h:1+random(h-y)};
  });
  let max=0;
  for(let x=0;x<=w;x++)for(let y=0;y<=h;y++){
    let r=Math.min(x,w-x,y,h-y);
    for(const b of blocks){
      const tx=Math.min(Math.max(x,b.x),b.x+b.w);
      const ty=Math.min(Math.max(y,b.y),b.y+b.h);
      r=Math.min(r,Math.hypot(tx-x,ty-y));
    }
    max=Math.max(max,r);
  }
  const point=best({w,h,blocks});
  assert.ok(Math.abs(point.radius-max)<0.010001);
}
console.log('120 layouts, corner distances, wind, standing room, and contact checks passed');
