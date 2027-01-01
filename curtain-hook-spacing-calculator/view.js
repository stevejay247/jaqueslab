(() => {
  const el = id => document.getElementById(id);
  const form = el('settings');
  const number = id => el(id).valueAsNumber;
  let previousBasis = 'each';
  const progress = () => {
    const ticks = el('diagrams').querySelectorAll('[aria-pressed=true]').length;
    el('progress').textContent = ticks+' of '+el('diagrams').querySelectorAll('button').length+' fitted';
  };
  const fields=['size','outer','inner','gap'];
  const imperial=()=>el('units').value==='1';
  const pocketsMode=()=>el('mode').value==='pockets';
  const factor=()=>imperial()?2.54:1;
  // Keep measurements in cm, including the exact equivalent of hundredths of an inch.
  const measurements={size:NaN,outer:0,inner:0,gap:NaN};
  const pocketCounts={size:61,outer:0,inner:0,gap:NaN};
  const formatted=n=>(Math.round(n/factor()*100+1e-8)/100).toFixed(2);
  function showField(id){
    const pockets=pocketsMode();
    const n=(pockets?pocketCounts:measurements)[id];
    el(id).value=Number.isFinite(n)?(pockets?n:formatted(n)):'';
  }
  function changeUnits(){
    const inches=imperial();
    el('unitBar').classList.toggle('imperial',inches);
    el('units').setAttribute('aria-valuetext',inches?'Imperial, inches':'Metric, centimetres');
    el('mode').options[1].textContent=inches?'Gathered width (inches)':'Gathered width (cm)';
    el('exampleUnits').textContent=inches?
      'For a 48.00 inch curtain with a 2.00 inch inset at each end, the hooks cover 44.00 inches. A maximum gap of 4.00 inches gives 11 gaps and 12 hooks, including both ends.':
      'For a 120.00 cm curtain with a 5.00 cm inset at each end, the hooks cover 110.00 cm. A maximum gap of 10.00 cm gives 11 gaps and 12 hooks, including both ends.';
    if(!pocketsMode())fields.forEach(showField);
    render(true);
  }
  el('units').oninput=changeUnits;
  for(const button of el('unitBar').querySelectorAll('button')){
    button.onclick=()=>{el('units').value=button.value;changeUnits();};
  }
  fields.forEach(id=>{
    el(id).onblur=()=>{if(!pocketsMode()&&Number.isFinite(measurements[id])&&measurements[id]>=0&&number(id)<=Number(el(id).max)){const refresh=el(id).validity.stepMismatch;showField(id);if(refresh)render(true);}};
  });
  function render(keepTicks=false) {
    const pockets=pocketsMode(), pair=el('panels').value==='2';
    const mode=pockets?'pockets':imperial()?'inches':'cm';
    const values=pockets?pocketCounts:measurements;
    const format=pockets?String:formatted;
    const ticks=keepTicks?[...el('diagrams').querySelectorAll('button')].map(b=>b.getAttribute('aria-pressed')):[];
    let tickIndex=0;
    const basisField = el('basis');
    basisField.options[1].disabled = !pair;
    if (!pair && basisField.value === 'total') basisField.value = 'each';
    const basis = basisField.value, estimate = basis === 'gap';
    if (basis !== previousBasis && number('count') > 0) {
      if (previousBasis === 'total') el('count').value = number('count')/2;
      if (basis === 'total') el('count').value = number('count')*2;
    }
    previousBasis = basis;
    const unit = pockets ? '' : ' ('+mode+')';
    el('sizeLabel').textContent = pockets ? 'Total pockets on one curtain' : 'Gathered width per curtain'+unit;
    el('hint').textContent = pockets ? 'Count one row, including both ends. Enter how many pockets to leave empty at each edge below.' : 'Measure along the heading. Enter the distance from each edge to its nearest hook below. Switching units preserves your original measurements.';
    el('outerLabel').textContent = (pair ? 'Outer edge' : 'Left edge')+unit;
    el('innerLabel').textContent = (pair ? 'Centre edge' : 'Right edge')+unit;
    el('gapLabel').textContent = pockets ? 'Maximum steps (1 to 9 is 8 steps)' : 'Maximum gap'+unit;
    for (const id of fields) {
      el(id).step = pockets ? 1 : 0.01;
      el(id).min = id === 'gap' ? el(id).step : 0;
      el(id).max = pockets||imperial() ? 10000 : 25400;
    }
    el('count').disabled = estimate;
    el('limit').hidden = el('gap').disabled = !estimate;
    el('fixed').hidden = estimate;
    const size = values.size;
    let plan;
    el('diagrams').replaceChildren();
    try {
      if(!pockets&&fields.some(id=>!el(id).disabled&&!el(id).validity.valid))throw Error('Use positive measurements with up to two decimal places. End allowances can be zero.');
      plan = Spacing.plan({mode:pockets?'pockets':'measured',pair,...values,basis,count:number('count')});
    } catch (error) {
      el('output').hidden = true;
      el('summary').textContent = error.message;
      return;
    }
    el('output').hidden = false;
    el('summary').textContent = plan.count+' hooks per curtain'+(pair ? ' · '+plan.count*2+' in total' : '');
    el('instructions').textContent = 'Face the window from inside the room. '+(pockets ? 'Number each curtain from left to right, starting at pocket 1.' : 'Measure in '+mode+' from the left edge of each curtain, starting at zero.')+' Tap a number to mark it fitted.';
    plan.panels.forEach(({marks,skips},i) => {
      const panel = document.createElement('div');
      const from = !pair ? 'Left' : i ? 'Centre' : 'Outer';
      const to = !pair ? 'Right' : i ? 'Outer' : 'Centre';
      const title = !pair ? 'Single curtain' : i ? 'Right curtain' : 'Left curtain';
      panel.className = 'panel';
      panel.innerHTML = '<h3>'+title+'</h3><div class="direction">'+from+' <span></span>→ '+to+'</div><div class="tape" aria-hidden="true"></div><div class="marks"></div><p>'+(pockets ? 'Empty pockets between hooks' : 'Gaps in '+mode)+'<br><strong>'+skips.map(format).join(' · ')+'</strong></p>';
      marks.forEach((x,j) => {
        const hook = document.createElement('i');
        hook.style.left = (pockets ? (x-1)/(size-1) : x/size)*100+'%';
        panel.querySelector('.tape').append(hook);
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', title+', hook '+(j+1)+(pockets ? ', pocket '+x : ', '+format(x)+' '+mode));
        button.setAttribute('aria-pressed',ticks[tickIndex++]||'false');
        button.textContent = format(x);
        button.onclick = () => {
          button.setAttribute('aria-pressed',button.getAttribute('aria-pressed') !== 'true');
          progress();
        };
        panel.querySelector('.marks').append(button);
      });
      el('diagrams').append(panel);
    });
    progress();
  }
  form.oninput = event => {
    const id=event.target.id;
    if(id==='mode')fields.forEach(showField);
    if(fields.includes(id)){
      if(pocketsMode())pocketCounts[id]=number(id);
      else measurements[id]=Number((Math.round(number(id)*100+1e-8)/100*factor()).toFixed(4));
    }
    render();
  };
  form.onreset = () => {
    Object.assign(pocketCounts,{size:61,outer:0,inner:0,gap:NaN});
    Object.assign(measurements,{size:NaN,outer:0,inner:0,gap:NaN});
    previousBasis = 'each';
    setTimeout(render,0);
  };
  form.onsubmit = event => {event.preventDefault();el('result').focus();el('result').scrollIntoView();};
  el('clear').onclick = () => {
    el('diagrams').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed','false'));
    progress();
  };
  el('print').onclick = () => window.print();
  changeUnits();
})();
