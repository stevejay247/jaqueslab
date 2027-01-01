// Geometry uses centimetres, with the origin at the top left of the plan.
const Garden=(()=>{
  const models=[
    ['Minky Easy Breeze 35 m (3 arms)',219,3],
    ['Argos Home 40 m (3 arms)',250,3],
    ['Minky Easy Breeze 45 m (4 arms)',244,4],
    ['Argos Home 50 m (4 arms)',261,4],
    ['Brabantia Topspinner 50 m',295,4],
    ['Minky RoTaLift 60 m',310,4]
  ];
  function nearest({w,h,blocks},x,y){
    const edges=[[x,'left boundary'],[w-x,'right boundary'],[y,'top boundary'],[h-y,'bottom boundary']];
    blocks.forEach((b,i)=>edges.push([Math.hypot(Math.max(0,b.x-x,x-b.x-b.w),Math.max(0,b.y-y,y-b.y-b.h)),b.name+' '+(i+1)]));
    const radius=Math.min(...edges.map(a=>a[0]));
    return {x,y,radius,limit:edges.filter(a=>Math.abs(a[0]-radius)<1e-8).map(a=>a[1]).join(' and ')};
  }
  // For each whole-cm column, skip the intervals inside expanded obstacles.
  // Among feasible sockets prefer the one closest to the garden centre.
  function find({w,h,blocks},r){
    const pad=Math.ceil(r);
    let best=null,dist=Infinity;
    for(let x=pad;x<=w-pad;x++){
      const dx2=(x-w/2)**2;
      if(dx2>=dist)continue;
      const ranges=[];
      for(const b of blocks){
        const dx=Math.max(0,b.x-x,x-b.x-b.w);
        if(dx>=r)continue;
        const reach=Math.sqrt(r*r-dx*dx);
        ranges.push([Math.floor(b.y-reach+1e-9)+1,Math.ceil(b.y+b.h+reach-1e-9)-1]);
      }
      ranges.sort((a,b)=>a[0]-b[0]);
      let low=pad;
      for(const [a,b] of [...ranges,[h-pad+1,h]]){
        const high=Math.min(h-pad,a-1);
        if(low<=high){
          const y=Math.max(low,Math.min(high,Math.round(h/2)));
          const d=dx2+(y-h/2)**2;
          if(d<dist){best={x,y};dist=d;}
        }
        low=Math.max(low,b+1);
        if(low>h-pad)break;
      }
    }
    return best;
  }
  function best(g){
    const mid=nearest(g,g.w/2,g.h/2);
    if(mid.radius>=Math.min(g.w,g.h)/2)return mid;
    let lo=1,hi=Math.min(g.w,g.h)*50,point=null;
    while(lo<=hi){
      const n=Math.floor((lo+hi)/2),p=find(g,n/100);
      if(p){point=p;lo=n+1;}else hi=n-1;
    }
    return point?nearest(g,point.x,point.y):mid;
  }
  function fit(radius,diameter,clearance){
    const gap=radius-diameter/2;
    const spare=gap-clearance;
    const state=gap<=1e-8?'blocked':spare< -1e-8?'tight':'fits';
    return {gap,spare,state};
  }
  return {nearest,best,fit,models};
})();
if(typeof module!=='undefined')module.exports=Garden;
