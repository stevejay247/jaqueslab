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
  return pad(Math.floor(time / 60)) + ':' + pad(time % 60);
}
function schedule() {
  const start = minutes('#start'), end = minutes('#end'), now = minutes('#now');
  if (start === end) return 'Choose different start and end times.';
  const length = $('#duration').valueAsNumber;
  const step = Number($('#step').value);
  const finish = $('#mode').value === '1';
  const offset = finish ? length : 0;
  const windowLength = (end - start + 1440) % 1440;
  const stamp = n => clock(n) + (n >= 2880 ? ' (+2 days)' : n >= 1440 ? ' tomorrow' : ' today');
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
  form.oninput = update;
  form.onsubmit = event => { event.preventDefault(); update(); };
  update();
}
