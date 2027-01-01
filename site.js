const $ = selector => document.querySelector(selector);
const menu = $('#menu');
function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  $('#nav').classList.toggle('open', open);
}
menu.onclick = () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true');
$('#nav').onclick = () => toggleMenu(false);
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') toggleMenu(false);
});

const slides = [...document.querySelectorAll('.slide')];
if (slides.length) {
  let current = 0;
  function show(index) {
    current = index % slides.length;
    slides.forEach((slide, i) => slide.hidden = i !== current);
    $('#prev').disabled = current === 0;
    $('#next').textContent = current === slides.length - 1 ? 'Replay ↻' : 'Next step →';
  }
  $('#prev').onclick = () => show(current - 1);
  $('#next').onclick = () => show(current + 1);
}

const minutes = id => $(id).valueAsNumber / 60000;
const pad = n => String(n).padStart(2,'0');
function clock(n) {
  const time = (n + 1440) % 1440;
  const h = Math.floor(time / 60);
  if ($('#clockMode')?.value === '1') return (h % 12 || 12) + ':' + pad(time % 60) + (h < 12 ? ' AM' : ' PM');
  return pad(h) + ':' + pad(time % 60);
}
function schedule() {
  const start = minutes('#start'), end = minutes('#end'), now = minutes('#now');
  if (start === end) return 'Choose different start and end times.';
  const length = $('#duration').valueAsNumber;
  const step = Number($('#step').value);
  const finish = $('#mode').value === '1';
  const offset = finish ? length : 0;
  const windowLength = (end - start + 1440) % 1440;
  const stamp = n => '<span class="clockStamp">' + clock(n) + '</span>' + (n >= 2880 ? ' (+2 days)' : n >= 1440 ? ' tomorrow' : ' today');
  // Yesterday’s window can still be open after midnight.
  for (const opening of [start - 1440, start, start + 1440]) {
    const wait = Math.max(0, opening - now);
    const delay = Math.ceil((wait + offset) / step) * step;
    const run = now + delay - offset;
    if (run + length > opening + windowLength) continue;
    const setting = delay ? (finish ? 'Finishes in ' : 'Starts in ') +
      Math.floor(delay / 60) + 'h ' + delay % 60 + 'm' : 'Start now';
    return '<strong>' + setting + '</strong>Start ' + stamp(run) + ' · Finish ' + stamp(run + length);
  }
  return 'The programme won’t fit with these settings. Check the programme length and timer steps.';
}
function bedtimes() {
  const time = minutes('#wake') - $('#allow').valueAsNumber;
  return [6,5,4].map(n => {
    const bed = time - 90 * n;
    return '<div><b>' + clock(bed) + '</b> ' + (bed < 0 ? 'previous day' : 'same day') +
      ' · ' + n + ' cycles (' + ['6h, short night','7h 30m','9h'][n-4] + ')</div>';
  }).join('');
}
const form = $('#wake, #start')?.form;
if (form) {
  const update = () => {
    $('output').innerHTML = form.checkValidity() ? ($('#wake') ? bedtimes() : schedule()) : 'Check your inputs.';
  };
  setupClocks(form,update);
  form.oninput = update;
  form.onsubmit = event => { event.preventDefault(); update(); };
  update();
}

// Explicit hour and minute selectors keep the clock choice independent of browser locale.
function setupClocks(form,update) {
  const slider=$('#clockMode');
  if(!slider)return;
  const fields=[...form.querySelectorAll('input[type=time]')].map(input=>{
    const label=input.parentElement;
    const title=label.firstChild.textContent;
    const group=document.createElement('div');
    group.className='timeGroup';
    group.setAttribute('role','group');
    group.setAttribute('aria-label',title);
    label.replaceWith(group);
    group.innerHTML='<span>'+title+'</span><div class="timeParts"></div>';
    input.hidden=true;
    group.append(input);
    const parts=group.querySelector('.timeParts');
    function select(name){
      const field=document.createElement('select');
      field.id=input.id+name;
      field.setAttribute('aria-label',title+' '+name.toLowerCase());
      parts.append(field);
      return field;
    }
    const hour=select('Hour');
    parts.insertAdjacentHTML('beforeend','<b aria-hidden="true">:</b>');
    const minute=select('Minute'),period=select('Period');
    for(let n=0;n<60;n++)minute.add(new Option(pad(n),pad(n)));
    period.add(new Option('AM','AM'));period.add(new Option('PM','PM'));
    function write(){
      const h=Number(hour.value);
      const actual=slider.value==='1'?h%12+(period.value==='PM'?12:0):h;
      input.value=pad(actual)+':'+minute.value;
    }
    parts.oninput=write;
    parts.onchange=()=>{write();update();};
    return twelve=>{
      const [h,m]=input.value.split(':').map(Number);
      hour.replaceChildren();
      for(let n=twelve?1:0;n<=(twelve?12:23);n++)hour.add(new Option(pad(n),pad(n)));
      hour.value=pad(twelve?h%12||12:h);
      minute.value=pad(m);
      period.value=h>=12?'PM':'AM';
      period.hidden=!twelve;
    };
  });
  function switchClock(){
    const twelve=slider.value==='1';
    $('#clockBar').classList.toggle('twelve',twelve);
    slider.setAttribute('aria-valuetext',twelve?'AM and PM':'24-hour clock');
    fields.forEach(sync=>sync(twelve));
    for(const stamp of document.querySelectorAll('time[data-clock]')){
      stamp.textContent=clock(Number(stamp.dataset.clock));
    }
    update();
  }
  slider.oninput=switchClock;
  for(const button of document.querySelectorAll('#clockBar button')){
    button.onclick=()=>{slider.value=button.value;switchClock();};
  }
  switchClock();
}

// Reveal each card once. Never hide content while waiting for the observer.
if ('IntersectionObserver' in window && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
  const cards = document.querySelectorAll('#apps .card, .directory .card');
  if (cards.length) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        const card = entry.target;
        if (card.matches(':focus-within')) continue;
        card.classList.add('arrive');
        card.addEventListener('animationend', () => card.classList.remove('arrive'), { once:true });
      }
    });
    cards.forEach(card => observer.observe(card));
  }
}
