(() => {
  const el = id => document.getElementById(id);
  const form = el('settings');
  const number = id => el(id).valueAsNumber;
  let previousMode = 'pockets', previousBasis = 'each';
  const progress = () => {
    const ticks = el('diagrams').querySelectorAll('[aria-pressed=true]').length;
    el('progress').textContent = ticks+' of '+el('diagrams').querySelectorAll('button').length+' fitted';
  };
  function render() {
    const mode = el('mode').value, pockets = mode === 'pockets', pair = el('panels').value === '2';
    if (mode !== previousMode) {
      for (const id of ['size','outer','inner','gap']) {
        const field = el(id);
        if (pockets || previousMode === 'pockets') field.value = ['outer','inner'].includes(id) ? 0 : '';
        else if (field.value) field.value = +(number(id)*(mode === 'cm' ? 2.54 : 1/2.54)).toFixed(2);
      }
    }
    previousMode = mode;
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
    el('hint').textContent = pockets ? 'Count one row, including both ends. Enter how many pockets to leave empty at each edge below.' : 'Measure along the heading. Enter the distance from each edge to its nearest hook below.';
    el('outerLabel').textContent = (pair ? 'Outer edge' : 'Left edge')+unit;
    el('innerLabel').textContent = (pair ? 'Centre edge' : 'Right edge')+unit;
    el('gapLabel').textContent = pockets ? 'Maximum steps (1 to 9 is 8 steps)' : 'Maximum gap'+unit;
    for (const id of ['size','outer','inner','gap']) {
      el(id).step = pockets ? 1 : 0.01;
      el(id).min = id === 'gap' ? el(id).step : 0;
      el(id).max = 10000;
    }
    el('count').disabled = estimate;
    el('limit').hidden = el('gap').disabled = !estimate;
    el('fixed').hidden = estimate;
    const size = number('size');
    let plan;
    el('diagrams').replaceChildren();
    try {
      plan = Spacing.plan({mode,pair,size,outer:number('outer'),inner:number('inner'),basis,count:number('count'),gap:number('gap')});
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
      panel.innerHTML = '<h3>'+title+'</h3><div class="direction">'+from+' <span></span>→ '+to+'</div><div class="tape" aria-hidden="true"></div><div class="marks"></div><p>'+(pockets ? 'Empty pockets between hooks' : 'Gaps in '+mode)+'<br><strong>'+skips.join(' · ')+'</strong></p>';
      marks.forEach((x,j) => {
        const hook = document.createElement('i');
        hook.style.left = (pockets ? (x-1)/(size-1) : x/size)*100+'%';
        panel.querySelector('.tape').append(hook);
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', title+', hook '+(j+1)+(pockets ? ', pocket '+x : ', '+x+' '+mode));
        button.setAttribute('aria-pressed','false');
        button.textContent = x;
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
  form.oninput = render;
  form.onreset = () => {
    previousMode = 'pockets';
    previousBasis = 'each';
    setTimeout(render,0);
  };
  form.onsubmit = event => {event.preventDefault();el('result').focus();el('result').scrollIntoView();};
  el('clear').onclick = () => {
    el('diagrams').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed','false'));
    progress();
  };
  el('print').onclick = () => window.print();
  render();
})();
