(() => {
  const el=id=>document.getElementById(id);
  const value=id=>el(id).value;
  const num=id=>value(id)===''?null:el(id).valueAsNumber;
  const cash=n=>'£'+(Math.round((n+Number.EPSILON)*100)/100).toFixed(2);
  let status, previousDrying;
  const kgPerPound=0.45359237;
  const weightFields=['capacity','weight','limit'];
  const imperial=()=>value('units')==='1';
  const unit=()=>imperial()?'lbs':'kg';
  const rounded=n=>(Math.round((n+Number.EPSILON)*100)/100).toFixed(2);
  const formatWeight=kg=>rounded(imperial()?kg/kgPerPound:kg);
  const quantity=kg=>formatWeight(kg)+' '+unit();

  // Keep the original weight in kilograms so display rounding cannot change a limit check.
  const weights={};
  function displayWeights(reset=false){
    el('unitBar').classList.toggle('pounds',imperial());
    el('units').setAttribute('aria-valuetext',imperial()?'Imperial, pounds':'Metric, kilograms');
    for(const id of weightFields){
      const field=el(id);
      if(reset)weights[id]=field.defaultValue?Number(field.defaultValue):null;
      field.min=formatWeight(id==='capacity'?0.1:0.01);
      field.max=formatWeight(100);
      field.value=weights[id]===null?'':formatWeight(weights[id]);
    }
    for(const node of document.querySelectorAll('[data-kg]'))node.textContent=quantity(Number(node.dataset.kg));
    for(const node of document.querySelectorAll('.massUnit'))node.textContent=unit();
    render();
  }
  for(const id of weightFields){
    const field=el(id);
    field.addEventListener('input',()=>{
      weights[id]=num(id)===null?null:num(id)*(imperial()?kgPerPound:1);
    });
    field.addEventListener('blur',()=>{
      if(field.validity.valid&&weights[id]!==null)field.value=formatWeight(weights[id]);
    });
  }
  el('units').oninput=()=>displayWeights();
  for(const button of el('unitBar').querySelectorAll('button')){
    button.onclick=()=>{el('units').value=button.value;displayWeights();};
  }
  function render(){
    const box=el('result');
    if(!el('checker').checkValidity()){
      status='invalid';
      box.dataset.status=status;
      box.textContent='Check the highlighted numbers. Enter a positive machine capacity and use positive values for any optional limits.';
      prices();
      return;
    }
    const x={};
    for(const id of ['size','fill','manual','fit','care','dry'])x[id]=value(id);
    Object.assign(x,weights,{tog:num('tog'),maxTog:num('maxTog')});
    const r=Duvet.check(x);
    status=r.status;
    box.dataset.status=status;
    const title={stop:'Hold off washing',pending:'Check before washing',likely:'Likely suitable at home'}[status];
    const list=(heading,items)=>items.length?'<h3>'+heading+'</h3><ul>'+items.map(t=>'<li>'+t+'</li>').join('')+'</ul>':'';
    box.innerHTML='<small>'+x.size+' · '+(x.tog?x.tog+' tog · ':'')+quantity(x.capacity)+' machine</small><h2>'+title+'</h2>'+
      (r.stop.length?list('What rules it out',r.stop):list('Still to check',r.pending))+
      (status==='likely'?'<p>Your answers meet the checks for this programme. Follow the exact settings on the label and in your manual.</p>':'')+
      (r.target?'<div class="reference"><b>'+quantity(r.target)+'</b> general starting point for a '+x.size.toLowerCase()+' duvet. The machine’s programme limits still apply.</div>':'')+
      (r.stop.length?'':list('Care notes',r.notes))+
      '<p>This is a guide for one duvet. The label and appliance instructions take priority.</p><a href="#compare">Compare washing costs ↓</a>';
    prices();
  }
  const inputs=[...el('prices').querySelectorAll('input')];
  for(const field of inputs){
    field.type='number';
    field.min=field.id==='block'?1:0;
    field.max=10000;
    field.step=['block','minutes'].includes(field.id)?1:'any';
    field.required=true;
  }
  function prices(){
    const timed=value('billing')==='timed';
    el('timing').hidden=!timed;
    el('fixed').hidden=timed;
    for(const id of ['price','block','minutes'])el(id).disabled=!timed;
    el('flat').disabled=timed;
    const totals=el('totals');
    if(!el('prices').checkValidity()){
      totals.textContent='Enter a non-negative number in each price and usage box. Use whole minutes and at least one minute per block.';
      return;
    }
    const x=Object.fromEntries(inputs.map(f=>[f.id,num(f.id)]));
    const c=Duvet.costs({...x,timed});
    const difference=c.difference===0?'Both options cost the same.':(c.difference>0?'Home':'The launderette')+' costs '+cash(Math.abs(c.difference))+' less per duvet.';
    const caution=value('care')==='no'?'The label rules out both machine washes. These prices are illustrative only.':
      status!=='likely'?'Price comparison only. Resolve the checks above before washing.': 'Confirm the launderette accepts this duvet and drying method.';
    const dryNote=value('dry')==='air'&&x.dryEnergy>0?' You selected air drying. Set drying to zero if you use no electricity.':'';
    totals.innerHTML='<div class="columns"><div>Home <strong>'+cash(c.home)+'</strong>Wash '+cash(c.wash)+' · Dry '+cash(c.dry)+'</div><div>Launderette <strong>'+cash(c.shop)+'</strong>Wash '+cash(x.shopWash)+' · Dry '+cash(c.shopDry)+(timed?' ('+c.blocks+' blocks)':'')+'</div></div><p><b>'+difference+'</b> '+caution+dryNote+'</p>';
  }
  el('checker').oninput=e=>{
    if(e.target===el('dry')){
      if(value('dry')==='air'){
        previousDrying=value('dryEnergy');
        el('dryEnergy').value=0;
      }else if(previousDrying!==undefined){
        el('dryEnergy').value=previousDrying;
        previousDrying=undefined;
      }
    }
    if(['size','fill','capacity','tog'].includes(e.target.id)) el('manual').value='unknown';
    if(['size','capacity'].includes(e.target.id)) el('fit').value='unknown';
    render();
  };
  el('checker').onsubmit=e=>{e.preventDefault();el('result').focus();el('result').scrollIntoView();};
  el('checker').onreset=()=>{
    if(previousDrying!==undefined)el('dryEnergy').value=previousDrying;
    previousDrying=undefined;
    setTimeout(()=>displayWeights(true),0);
  };
  el('prices').oninput=e=>{
    if(e.target===el('dryEnergy'))previousDrying=undefined;
    prices();
  };
  el('prices').onreset=()=>setTimeout(()=>{
    previousDrying=undefined;
    if(value('dry')==='air'){
      previousDrying=value('dryEnergy');
      el('dryEnergy').value=0;
    }
    prices();
  },0);
  el('prices').onsubmit=e=>e.preventDefault();
  displayWeights(true);
})();
