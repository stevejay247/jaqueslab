(()=>{
const el=id=>document.getElementById(id),num=id=>Number(el(id).value);
const form=el('calc'),result=el('answer');
const {penny,base,amount,room,model,affordable}=Pension;
const pounds=new Intl.NumberFormat('en-GB',{style:'currency',currency:'GBP'});
const money=n=>pounds.format(Math.abs(n)<.005?0:n);
const delta=n=>(n>=.005?'+':'')+money(n);
const budgetMode=()=>form.elements.mode.value==='budget';
// The host receives only geometry for layout, never the calculation or inputs.
function resize(focus){
  const height=Math.ceil(document.querySelector('main').getBoundingClientRect().height);
  if(parent!==window)parent.postMessage({type:'jl-size',height,focus},'https://jaqueslab.uk');
}
new ResizeObserver(()=>resize()).observe(document.querySelector('main'));
function toggle(id,visible){
  const node=el(id);node.hidden=!visible;
  node.querySelectorAll('input,select').forEach(x=>x.disabled=!visible);
}
function settings(clear=false){
  const cash=el('unit').value==='cash',reverse=budgetMode();
  const suffix=cash?' (£/month)':' (%)';
  el('currentLabel').textContent='Current sacrifice'+suffix;
  el('newLabel').textContent='Proposed sacrifice'+suffix;
  for(const id of ['current','proposed']){
    el(id).max=cash?85000:100;
    if(clear)el(id).value=id==='current'?'0':'';
  }
  el('proposed').placeholder=cash?'e.g. 250':'e.g. 8';
  if(clear||!el('step').options.length){
    el('step').replaceChildren();
    for(const step of cash?[1,5,10,25]:[1,0.5,0.1,0.01])
      el('step').add(new Option(cash?'£'+step+' a month':step+(step===1?' percentage point':' percentage points'),step));
  }
  toggle('proposal',!reverse);toggle('budgetWrap',reverse);toggle('settings',reverse);
  toggle('custom',el('basis').value==='custom');
  el('calculate').textContent=reverse?'Find an affordable increase →':'Compare take-home pay →';
}
function hide(){result.hidden=true;el('error').textContent='';}
form.addEventListener('input',hide);
form.addEventListener('change',e=>{hide();settings(e.target.id==='unit');});
el('clearFigures').onclick=()=>{form.reset();result.replaceChildren();hide();settings(true);el('salary').focus();};
settings();
function read(){
  const o={};
  for(const id of ['salary','hours','current','proposed','budget','fixed','match','matchLimit','share','pensionable','step'])o[id]=num(id);
  for(const id of ['region','unit','plan','basis'])o[id]=el(id).value;
  o.pg=el('pg').value==='yes';
  return o;
}
const level=(o,n)=>o.unit==='cash'?money(n)+' a month':n+'%';
function validate(o){
  if(!base(o)||base(o)>o.salary)return 'Check your pensionable pay. It must be positive and no higher than your full salary.';
  if(Boolean(o.match)!==Boolean(o.matchLimit))return 'Enter both the employer match and its limit, or set both to zero.';
  if(o.salary<52*o.hours*12.71)return 'This salary falls below the estimated hourly minimum for these hours. Check your figures and payroll eligibility.';
  if(!budgetMode()&&o.proposed<o.current)return 'Enter a proposed sacrifice equal to or above the current amount.';
  for(const n of budgetMode()?[o.current]:[o.current,o.proposed]){
    if(o.unit==='cash'&&n>base(o)/12)return 'Your monthly sacrifice is above your monthly pensionable pay.';
    if(amount(o,n)>room(o))return 'This would fall below the estimated wage floor. The estimated maximum total sacrifice is '+money(room(o))+' a month. Confirm it with payroll.';
  }
}
function table(labels,rows){
  return '<table class="compare"><thead><tr><th scope="col">Monthly estimate</th>'+labels.map(l=>'<th scope="col">'+l+'</th>').join('')+'</tr></thead><tbody>'+rows.map(([name,values,key])=>'<tr class="'+(key?'key':'')+'"><th scope="row">'+name+'</th>'+values.map((v,i)=>'<td data-title="'+labels[i]+'">'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
}
function show(o){
  const reverse=budgetMode(),n=reverse?affordable(o,o.budget):o.proposed;
  const a=model(o,o.current),b=model(o,n),c=model(o,o.current,true),d=model(o,n,true);
  const cost=a.net-b.net,gain=b.pension-a.pension;
  let html='<h2>Estimated change · 2026/27</h2>';
  html+='<p>From <b>'+level(o,o.current)+'</b> to <b>'+level(o,n)+'</b> on '+money(base(o))+' annual pensionable pay.</p>';
  html+='<p>'+(o.region==='scotland'?'Scottish Income Tax':'England, Wales or Northern Ireland')+' · '+(o.plan?'Student loan Plan '+o.plan:'No undergraduate loan')+(o.pg?' · Postgraduate loan':'')+'</p>';
  if(reverse){
    html+='<p>'+(n===o.current?'No higher step fits this budget and wage limit.':'Largest step within your '+money(o.budget)+' monthly budget. Remaining budget · '+money(o.budget-cost)+'.')+'</p>';
  }
  html+='<div class="headline"><div>Monthly take-home change<strong>'+delta(-cost)+'</strong>'+delta(-cost*12)+' a year</div><div>Monthly pension change<strong>'+delta(gain)+'</strong>'+delta(gain*12)+' a year</div></div>';
  html+='<p>Income Tax saved <b>'+money(a.tax-b.tax)+'</b> and employee NI saved <b>'+money(a.ni-b.ni)+'</b> per month. Combined annual saving <b>'+money(12*(a.tax-b.tax+a.ni-b.ni))+'</b>.</p>';
  if(o.pg||o.plan)html+='<p>Monthly loan deductions fall by '+money(a.student+a.postgrad-b.student-b.postgrad)+'. Lower repayments may extend repayment time and are excluded from tax savings.</p>';
  if(b.pension*12>60000||o.salary>200000)html+='<p class="alert">Check your annual allowance before changing contributions. This estimate excludes pension tax charges, tapering, and carry-forward.</p>';
  html+='<p class="disclaimer"><strong>These figures are a guide only and do not constitute financial advice.</strong> Check the final figures with your HR team before changing your pension contributions.</p>';
  const row=(title,k,key=false)=>[title,[money(a[k]),money(b[k]),delta(b[k]-a[k])],key];
  html+='<h3>Your payslip</h3>'+table(['Current','Proposed','Change'],[
    row('Salary after sacrifice','cash'),row('Income Tax','tax'),row('Employee NI','ni'),row('Student loan','student'),row('Postgraduate loan','postgrad'),row('Take-home pay','net',true)
  ]);
  html+='<h3>Money going into your pension</h3>'+table(['Current','Proposed','Change'],[
    row('Your salary sacrifice','sac'),row('Fixed employer amount','employer'),row('Employer match','match'),row('NI passed on','shared'),row('Total per month','pension',true),
    ['Total per year',[money(a.pension*12),money(b.pension*12),delta(gain*12)],true]
  ]);
  html+='<p>At the proposed rate, estimated employer NI savings are '+money(b.employerSaved)+' a month compared with no sacrifice. Only the '+o.share+'% passed on is included in the pension total.</p>';
  if(reverse){
    const budgets=[...new Set([50,100,200,o.budget])].sort((x,y)=>x-y);
    html+='<h3>Compare monthly budgets</h3>'+table(['Total sacrifice','Pay change','Extra pension'],budgets.map(v=>{
      const rate=affordable(o,v),alt=model(o,rate);
      return [money(v)+' budget',[level(o,rate),delta(alt.net-a.net),delta(alt.pension-a.pension)],v===o.budget];
    }));
  }
  const future=(title,x,y)=>[title,[money(x),money(y),delta(y-x)]];
  html+='<h3>April 2029 illustration</h3><p>Same contributions and 2026/27 rates, with the £2,000 annual NI exemption spread evenly over 12 months. These are estimates, not a future payslip forecast.</p>';
  html+=table(['2026/27','With NI cap','Difference'],[
    future('Current take-home',a.net,c.net),future('Proposed take-home',b.net,d.net),
    future('Cost of increase',cost,c.net-d.net),future('Proposed employee NI',b.ni,d.ni),
    future('Proposed employer NI saving',b.employerSaved,d.employerSaved),
    future('Proposed NI passed on',b.shared,d.shared),future('Proposed pension total',b.pension,d.pension)
  ]);
  if(o.pg||o.plan)html+='<p>This illustration assumes student loan deductions follow the revised NI earnings basis. Future payroll rules may differ.</p>';
  if(reverse)html+='<p>With the same budget and the NI cap, the largest total sacrifice would be <b>'+level(o,affordable(o,o.budget,true))+'</b>.</p>';
  html+='<p>Figures use a full year of equal monthly pay and may differ by pennies due to rounding. Confirm your scheme terms and payroll limits before making changes.</p>';
  result.innerHTML=html;result.hidden=false;
  result.focus({preventScroll:true});resize(Math.round(result.offsetTop));
}
form.onsubmit=e=>{
  e.preventDefault();hide();
  const o=read(),error=validate(o);
  if(error){el('error').textContent=error;el('error').focus();resize(Math.round(el('error').offsetTop));return;}
  show(o);
};
})();
