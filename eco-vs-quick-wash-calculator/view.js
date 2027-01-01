(()=>{
  const {costs,clock,timing,difference,loads}=WashCosts;
  const el=id=>document.getElementById(id);
  const val=id=>el(id).value;
  const num=id=>Number(val(id));
  const programmes=['eco','quick'];
  const money=p=>p>0&&p<0.5?'under £0.01':(p/100).toLocaleString('en-GB',{style:'currency',currency:'GBP'});
  const nice=n=>n.toLocaleString('en-GB',{maximumFractionDigits:4});
  const pence=n=>n>0&&n<0.001?'under 0.001p':nice(n)+'p';
  const showRange=([a,b],f)=>f(a)===f(b)?f(a):f(a)+' – '+f(b);
  const form=el('wash'),result=el('results');
  function toggle(id,on){
    const node=el(id);node.hidden=!on;
    node.querySelectorAll('input,select').forEach(x=>x.disabled=!on);
  }
  const dual=()=>val('tariff')==='dual';
  const sized=()=>el('capacity').checked;
  const water=()=>el('meter').checked;
  function rates(){
    const high=num('high');
    return {dual:dual(),high,low:dual()?num('low'):high,open:clock(val('open')),close:clock(val('close')),water:water()?num('water'):0};
  }
  function programme(k){
    const cyclesPerBatch=sized()?loads(num('quantity'),num(k+'Size')):1;
    return {name:k==='eco'?'Eco':'Quick',reading:num(k+'Energy'),cycles:num(k+'Unit'),
      start:clock(val(k+'Start')),duration:num(k+'Minutes'),litres:water()?num(k+'Litres'):0,
      runs:sized()?cyclesPerBatch*num('times'):num(k+'Runs'),cyclesPerBatch,
      cheapEnergy:val(k+'Split')===''?null:num(k+'Split')};
  }
  // Some browsers commit a field again on blur after submit. Only real edits invalidate results.
  const signature=()=>JSON.stringify([...form.querySelectorAll('input,select')].map(field=>
    field.type==='checkbox'?field.checked:[field.value,field.validity.badInput]));
  let previous;
  const twelve=()=>val('clockMode')==='1';
  const pad=n=>String(n).padStart(2,'0');
  function displayTime(minutes){
    const hour=Math.floor(minutes/60)%24,mins=pad(minutes%60);
    return twelve()?(hour%12||12)+':'+mins+(hour<12?' AM':' PM'):pad(hour)+':'+mins;
  }
  // Use explicit selectors so the display follows the chosen clock on every device.
  const times=['open','close','ecoStart','quickStart'].map(id=>{
    const field=el(id),label=field.parentElement;
    const title=label.firstChild.textContent;
    const group=document.createElement('div');
    group.className='clockGroup';
    group.setAttribute('role','group');
    group.setAttribute('aria-label',title);
    group.innerHTML='<span>'+title+'</span><div class="clockParts"></div>';
    label.replaceWith(group);
    field.hidden=true;field.required=false;
    group.append(field);
    const parts=group.querySelector('.clockParts');
    function select(part,description){
      const box=document.createElement('select');
      box.id=id+part;
      box.dataset.time=id;
      box.required=true;
      box.setAttribute('aria-label',title+' '+description);
      parts.append(box);
      return box;
    }
    const hour=select('Hour','hour');
    parts.insertAdjacentHTML('beforeend','<b aria-hidden="true">:</b>');
    const minute=select('Minute','minute'),period=select('Period','AM or PM');
    minute.add(new Option('MM',''));
    for(let n=0;n<60;n++)minute.add(new Option(pad(n),pad(n)));
    period.add(new Option('AM','AM'));period.add(new Option('PM','PM'));
    function write(){
      const h=Number(hour.value);
      const actual=twelve()?h%12+(period.value==='PM'?12:0):h;
      field.value=hour.value&&minute.value?pad(actual)+':'+minute.value:'';
    }
    function sync(){
      const [h,m]=field.value.split(':');
      hour.value=h?pad(twelve()?Number(h)%12||12:h):'';
      minute.value=m||'';
      period.value=Number(h)>=12?'PM':'AM';
    }
    function switchFormat(){
      const partial=hour.value,pm=period.value==='PM';
      hour.replaceChildren(new Option('HH',''));
      for(let n=twelve()?1:0;n<=(twelve()?12:23);n++)hour.add(new Option(pad(n),pad(n)));
      period.hidden=!twelve();
      if(field.value)sync();
      else if(partial){
        const h=Number(partial);
        hour.value=pad(twelve()?h%12||12:h%12+(pm?12:0));
        period.value=h>=12?'PM':'AM';
      }
    }
    for(const control of [hour,minute,period]){
      control.oninput=control.onchange=write;
    }
    field.oninput=sync;
    return {sync,switchFormat,period};
  });
  function switchClock(){
    el('clockBar').classList.toggle('twelve',twelve());
    el('clockMode').setAttribute('aria-valuetext',twelve()?'AM and PM':'24-hour clock');
    times.forEach(t=>{t.switchFormat();t.period.disabled=!dual()||!twelve();});
    describeWindow();
    result.querySelectorAll('time[data-end]').forEach(t=>t.textContent=displayTime(Number(t.dataset.end)));
    previous=signature();
  }
  el('clockMode').oninput=switchClock;
  el('clockBar').querySelectorAll('button').forEach(button=>{
    button.onclick=()=>{el('clockMode').value=button.value;switchClock();};
  });
  function describeWindow(){
    const hint=el('windowHint');
    hint.hidden=el('clockBar').hidden=!dual();
    if(!dual())return;
    const {open,close}=rates();
    const minutes=(close-open+1440)%1440;
    const duration=Math.floor(minutes/60)+' h '+minutes%60+' min';
    hint.textContent=val('open')&&val('close')&&minutes?
      'Off-peak runs from '+displayTime(open)+' to '+displayTime(close)+' for '+duration+(close<open?' and ends the next day.':'.')+
      (!twelve()&&open===690?' 11:30 is late morning. For 11.30 pm, enter 23:30.':''):
      twelve()?'Choose AM or PM for each time. 12:00 AM is midnight and 12:00 PM is noon.':'Use the 24-hour clock. For example, enter 23:30 for 11.30 pm.';
  }
  function update(){
    describeWindow();
    result.hidden=true;el('error').textContent='';
    const dishes=val('appliance')==='dishes';
    el('batchLabel').textContent=dishes?'Place settings per batch':'Laundry per batch (kg)';
    el('quantity').min=dishes?'1':'0.1';
    el('quantity').step=dishes?'1':'any';
    el('rateLabel').textContent=dual()?'Peak (p/kWh)':'Electricity (p/kWh)';
    toggle('rates',dual());toggle('waterWrap',water());toggle('batch',sized());
    el('timing').hidden=!dual();
    for(const k of programmes){
      el(k+'SizeLabel').textContent=dishes?'Place settings per cycle':'Maximum kg per cycle';
      el(k+'Size').min=dishes?'1':'0.1';
      el(k+'Size').step=dishes?'1':'any';
      toggle(k+'Load',sized());toggle(k+'Weekly',!sized());
      toggle(k+'Water',water());toggle(k+'Schedule',dual());
      const t=rates(),p=programme(k);
      const {partial}=dual()&&t.open!==t.close&&p.cyclesPerBatch<=100&&p.duration>0?timing(t,p):{partial:0};
      el(k+'MeasureLabel').textContent='Off-peak kWh across '+partial+' mixed '+(partial===1?'cycle':'cycles')+' (optional)';
      toggle(k+'Measured',partial>0);
      el(k+'Energy').placeholder=p.cycles===100?(k==='eco'?'e.g. 70':'e.g. 45'):(k==='eco'?'e.g. 0.70':'e.g. 0.45');
      el(k+'Reading').textContent=p.reading>0?nice(p.reading/p.cycles)+' kWh per cycle':'';
      el(k+'Count').textContent=Number.isFinite(p.runs)&&p.runs>0&&sized()?p.cyclesPerBatch+' per batch · '+p.runs+' per week':'';
    }
    times.forEach(t=>t.period.disabled=!dual()||!twelve());
    previous=signature();
  }
  function edited(e){
    if(e.target.id==='clockMode'||signature()===previous)return;
    const changed=e.target.dataset.time||e.target.id;
    if(e.target.id==='appliance'){
      for(const k of programmes)for(const name of ['Energy','Litres','Size','Split','Minutes'])el(k+name).value='';
      el('quantity').value='';el('demo').hidden=true;
    }
    if(['open','close','tariff','quantity','capacity'].includes(changed))for(const k of programmes)el(k+'Split').value='';
    for(const k of programmes)if(['Start','Minutes','Energy','Unit','Size'].some(s=>k+s===changed))el(k+'Split').value='';
    update();
  }
  form.addEventListener('input',edited);
  form.addEventListener('change',edited);
  function resetFigures(){
    const mode=val('clockMode');
    form.reset();
    el('clockMode').value=mode;
    times.forEach(t=>t.sync());
  }
  el('clear').onclick=()=>{resetFigures();el('demo').hidden=true;update();el('appliance').focus();};
  function example(){
    const dishwasher=val('appliance')==='dishes';
    resetFigures();el('appliance').value=dishwasher?'dishes':'laundry';
    el('capacity').checked=true;
    const data=dishwasher?{quantity:12,times:5,ecoEnergy:75,quickEnergy:1.05,ecoSize:12,quickSize:12,ecoLitres:10,quickLitres:13,ecoMinutes:210,quickMinutes:60}:
      {quantity:6,times:4,ecoEnergy:70,quickEnergy:0.45,ecoSize:6,quickSize:3,ecoLitres:48,quickLitres:30,ecoMinutes:180,quickMinutes:30};
    Object.assign(data,{high:25,low:10,open:'13:00',close:'16:00',ecoStart:'13:00',quickStart:'13:00',ecoUnit:100,quickUnit:1,water:4.50});
    for(const [id,v] of Object.entries(data))el(id).value=v;
    times.forEach(t=>t.sync());
    el('demo').hidden=false;update();form.requestSubmit();
  }
  el('example').onclick=example;
  function schedule(p,r){
    if(!dual())return '';
    const total=p.start+p.duration*p.cyclesPerBatch,end=total%1440;
    const time='<time data-end="'+end+'">'+displayTime(end)+'</time>'+(total>=1440?' next day':'');
    const status=r.full+' off-peak, '+(p.cyclesPerBatch-r.full-r.partial)+' peak, '+r.partial+' mixed. '+r.minutes+' minutes off-peak.';
    return '<li><b>'+p.name+'</b> finishes at '+time+' · '+status+'</li>';
  }
  function render(){
    const tariff=rates(),items=programmes.map(programme);
    if(dual()&&tariff.low>=tariff.high)throw Error('Enter an off-peak price lower than the peak price, or use one electricity rate.');
    if(items.some(p=>p.cyclesPerBatch>100))throw Error('Choose a smaller batch, up to 100 cycles per batch.');
    if(dual()&&items.some(p=>p.duration*p.cyclesPerBatch>1440))throw Error('Choose a batch that finishes within 24 hours for the daily tariff comparison.');
    const results=items.map(p=>costs(tariff,p)),[eco,quick]=results;
    const verdict=difference(eco.annual,quick.annual),single=difference(eco.cycle,quick.cycle);
    let title,detail='';
    if(verdict.winner==='Tie')title='Both options cost the same per year';
    else if(verdict.winner==='Uncertain'){
      title='The cheaper wash depends on the energy split';
      detail='The annual ranges overlap. Enter the measured off-peak kWh for the mixed cycles to narrow the estimate.';
    }else{
      title=verdict.winner+' saves '+showRange(verdict.saving,money)+' a year';
      if(['Eco','Quick'].includes(single.winner)&&single.winner!==verdict.winner)
        detail=single.winner+' costs less per cycle, but '+verdict.winner+' needs fewer runs for the amounts entered.';
    }
    let html='<small>'+ (el('demo').hidden?'YOUR ESTIMATE':'EXAMPLE · CHECK YOUR OWN FIGURES')+'</small><h2>'+title+'</h2>';
    if(detail)html+='<p>'+detail+'</p>';
    if(results.some(r=>r.energy>=10))html+='<p><b>Check your units.</b> At least one programme uses 10 kWh or more per cycle in this estimate. If you used an energy label, check whether the figure is per 100 cycles.</p>';
    html+='<p>'+el('appliance').selectedOptions[0].textContent+' · '+(water()?'Electricity and metered water':'Electricity only')+' · 52 weeks</p>';
    const row=(name,fn)=>'<tr'+(name==='Per year'?' class="annual"':'')+'><th scope="row">'+name+'</th>'+results.map((r,i)=>'<td>'+fn(r,items[i])+'</td>').join('')+'</tr>';
    html+='<table><thead><tr><th scope="col">Comparison</th><th scope="col">Eco</th><th scope="col">Quick</th></tr></thead><tbody>';
    html+=row('Cycles a week',(r,p)=>nice(p.runs))+row('Electricity per cycle',r=>showRange(r.electricity,pence));
    if(water())html+=row('Water per cycle',r=>pence(r.water));
    html+=row('Total per cycle',r=>showRange(r.cycle,pence))+row('Per week',r=>showRange(r.weekly,money))+row('Per year',r=>showRange(r.annual,money))+row('Annual energy',r=>nice(r.kwhYear)+' kWh');
    if(water())html+=row('Annual water',r=>nice(r.litresYear)+' L');
    html+='</tbody></table>';
    if(dual()){
      html+='<h3>How the tariff applies</h3><ul>'+items.map((p,i)=>schedule(p,results[i])).join('')+'</ul>';
      if(results.some(r=>r.split===null))html+='<p>The range assumes all energy could fall at either rate. Heating can take more energy than rinsing, so minutes alone cannot give the exact cost.</p>';
      if(sized())html+='<p>Each batch runs back to back with no gaps. Per-cycle costs are averages. Each new batch starts at the same time of day.</p>';
      else html+='<p>All weekly repeats use the same start time and tariff schedule.</p>';
    }
    html+='<p>Compare loads that give a suitable clean. Figures use the data entered and exclude fixed charges and detergent.</p><div class="buttons"><button class="quiet" id="edit" type="button">Change figures</button><a href="/delay-calculator/">Calculate a delay →</a></div>';
    result.innerHTML=html;result.hidden=false;
    el('edit').onclick=()=>{el('high').focus({preventScroll:true});form.scrollIntoView();};
    result.focus({preventScroll:true});result.scrollIntoView();
  }
  // Keep a visible explanation beside the button, even when browser validation bubbles disappear.
  form.noValidate=true;
  form.onsubmit=event=>{
    event.preventDefault();
    try{
      update();
      const invalid=[...form.querySelectorAll('input:invalid,select:invalid')];
      if(invalid.length){
        const labels=invalid.map(field=>{
          const programme=field.closest('fieldset')?.querySelector('legend').textContent;
          if(field.dataset.time)return [programme,field.getAttribute('aria-label')].filter(Boolean).join(' ');
          const label=field.labels[0];
          const name=label.querySelector('span:not(.hint)')?.textContent||label.firstChild.textContent.trim();
          return [programme,name].filter(Boolean).join(' ');
        });
        el('error').textContent='Please check '+labels.join(', ')+'. '+invalid[0].validationMessage;
        invalid[0].focus();
        invalid[0].reportValidity();
        return;
      }
      render();
    }catch(e){el('error').textContent=e.message;el('error').focus();}
  };
  switchClock();
  update();
})();
