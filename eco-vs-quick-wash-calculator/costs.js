// Energy is kWh, unit rates are p/kWh, water is £/m³. Keep costs in pence
// without rounding until display, including when comparing 52-week totals.
const WashCosts=(()=>{
  const clock=s=>Number(s.slice(0,2))*60+Number(s.slice(3));
  function overlap(start,duration,open,close){
    if(open===close)throw Error('Choose different start and end times for the off-peak period.');
    const end=close+(close<open?1440:0);
    let total=0;
    for(const shift of [-1440,0,1440]){
      total+=Math.max(0,Math.min(start+duration,end+shift)-Math.max(start,open+shift));
    }
    return total;
  }
  function timing(t,p){
    let minutes=0,full=0,partial=0;
    if(t.dual)for(let i=0;i<p.cyclesPerBatch;i++){
      const m=overlap((p.start+i*p.duration)%1440,p.duration,t.open,t.close);
      minutes+=m;
      if(m===p.duration)full++;
      else if(m>0)partial++;
    }
    return {minutes,full,partial};
  }
  function costs(t,p){
    const energy=p.reading/p.cycles;
    const {minutes,full,partial}=timing(t,p);
    const water=p.litres*t.water/10;
    const split=partial?p.cheapEnergy:0;
    if(split!==null&&(split<0||split>energy*partial+1e-10))
      throw Error(p.name+' off-peak kWh for the mixed cycles cannot exceed '+Number((energy*partial).toFixed(5))+' kWh.');
    // The two bounds only vary the energy of cycles that cross the tariff boundary.
    const electricity=(split===null?[energy*partial,0]:[split,split]).map(kwh=>{
      const cheap=(energy*full+kwh)/p.cyclesPerBatch;
      return cheap*t.low+(energy-cheap)*t.high;
    });
    const cycle=electricity.map(n=>n+water);
    const weekly=cycle.map(n=>n*p.runs);
    return {energy,minutes,full,partial,split,water,electricity,cycle,weekly,annual:weekly.map(n=>52*n),
      kwhYear:52*p.runs*energy,litresYear:52*p.runs*p.litres};
  }
  function difference(a,b){
    const low=b[0]-a[1],high=b[1]-a[0];
    if(low>1e-7)return {winner:'Eco',saving:[low,high]};
    if(high< -1e-7)return {winner:'Quick',saving:[-high,-low]};
    return {winner:Math.abs(low)+Math.abs(high)<1e-7?'Tie':'Uncertain'};
  }
  const loads=(batch,capacity)=>Math.ceil(batch/capacity-1e-10);
  return {clock,overlap,timing,costs,difference,loads};
})();
if(typeof module!=='undefined')module.exports=WashCosts;
