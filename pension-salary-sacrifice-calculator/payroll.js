// 2026/27, pounds, regular monthly category A pay. See the dated HMRC sources on the page.
const Pension=(()=>{
  const penny=n=>Math.round((n+1e-9)*100)/100;
  const bands={
    uk:[[37700,.20],[125140,.40],[Infinity,.45]],
    scotland:[[3967,.19],[16956,.20],[31092,.21],[62430,.42],[125140,.45],[Infinity,.48]]
  };
  const thresholds={1:2241.66,2:2448.75,4:2816.25,5:2083.33,pg:1750};
  function incomeTax(annual,region){
    const allowance=Math.max(0,12570-Math.max(0,annual-100000)/2);
    const taxable=Math.max(0,annual-allowance);
    let lower=0,total=0;
    for(const [upper,rate] of bands[region]){
      total+=Math.max(0,Math.min(taxable,upper)-lower)*rate;
      if(taxable<=upper)break;
      lower=upper;
    }
    return penny(total);
  }
  function employeeNI(pay){
    return penny(.08*Math.max(0,Math.min(pay,4189)-1048)+.02*Math.max(0,pay-4189));
  }
  const employerNI=pay=>penny(.15*Math.max(0,pay-417));
  function loan(pay,plan){
    if(!plan)return 0;
    const excess=Math.max(0,Math.round(pay*100)-Math.round(thresholds[plan]*100));
    return Math.floor(excess*(plan==='pg'?6:9)/10000);
  }
  function base(o){
    if(o.basis==='qualifying')return Math.max(0,Math.min(50270,o.salary)-6240);
    if(o.basis==='custom')return o.pensionable;
    return o.salary;
  }
  const amount=(o,n)=>penny(o.unit==='cash'?n:base(o)*n/1200);
  // An indicative minimum wage screen for a regular week, not a payroll compliance check.
  const room=o=>Math.max(0,Math.floor((o.salary-52*o.hours*12.71)*100/12+1e-7)/100);
  function model(o,n,cap=false){
    const annualBase=base(o),sac=amount(o,n),gross=o.salary/12;
    const cash=gross-sac;
    const niPay=penny(gross-(cap?Math.min(sac,2000/12):sac));
    const tax=incomeTax(o.salary-sac*12,o.region)/12;
    const ni=employeeNI(niPay),student=loan(niPay,o.plan),postgrad=loan(niPay,o.pg?'pg':0);
    const employer=penny(annualBase*o.fixed/1200);
    const match=penny(Math.min(sac,annualBase*o.matchLimit/1200)*o.match/100);
    const employerSaved=penny(employerNI(penny(gross))-employerNI(niPay));
    const shared=penny(employerSaved*o.share/100);
    return {sac,cash,tax,ni,student,postgrad,net:cash-tax-ni-student-postgrad,
      employer,match,employerSaved,shared,pension:penny(sac+employer+match+shared)};
  }
  function affordable(o,budget,cap=false){
    const before=model(o,o.current,cap);
    // Loan deductions change in whole-pound jumps. A binary search can miss a later affordable step.
    const max=Math.min(room(o),base(o)/12);
    const top=o.unit==='cash'?max:100;
    const count=Math.floor(top/o.step+1e-7);
    for(let i=count;i>0;i--){
      const n=penny(i*o.step);
      if(n<=o.current)break;
      if(amount(o,n)>room(o))continue;
      const after=model(o,n,cap);
      if(after.sac>before.sac && before.net-after.net<=budget+1e-8)return n;
    }
    return o.current;
  }
  return {penny,incomeTax,employeeNI,employerNI,loan,base,amount,room,model,affordable};
})();
if(typeof module!=='undefined')module.exports=Pension;
