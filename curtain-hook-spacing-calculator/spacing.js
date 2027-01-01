const Spacing = (() => {
  function plan({mode, pair, size, outer, inner, count, basis, gap}) {
    const pockets = mode === 'pockets';
    // Converted inch values can have four decimal places in centimetres.
    const scale = pockets ? 1 : mode === 'measured' ? 10000 : 100;
    const valid = n => Number.isFinite(n) && n >= 0 && n <= (mode === 'measured' ? 25400 : 10000) &&
      (pockets ? Number.isInteger(n) : Math.abs(n*scale-Math.round(n*scale)) < 1e-6);
    if (![size, outer, inner].every(valid)) throw Error(pockets ?
      'Use whole pocket counts from 0 to 10,000 in all three boxes.' :
      'Use measurements from 0 to 10,000 with up to two decimal places.');

    const width = Math.round(size*scale);
    const first = Math.round(outer*scale) + (pockets ? 1 : 0);
    const distance = width - Math.round(inner*scale) - first;
    if (distance <= 0) throw Error(pockets ? 'Leave at least two usable pockets per curtain.' : 'The width must exceed the two end allowances combined.');
    if (basis === 'gap') {
      if (!valid(gap) || gap <= 0) throw Error('Enter a positive maximum gap in the same unit as the width.');
      count = 1 + Math.ceil(distance / Math.round(gap*scale));
    } else if (basis === 'total' && pair) {
      if (!Number.isInteger(count) || count % 2) throw Error('A matching pair needs an even total. For different counts, calculate each curtain separately.');
      count /= 2;
    }
    if (!Number.isInteger(count) || count < 2 || count > 500) throw Error('Allow between 2 and 500 hooks per curtain. Check your count or spacing.');
    if (count > distance + 1) throw Error(pockets ? 'Only '+(distance+1)+' pockets are available per curtain. Reduce the hook count or the empty ends.' : 'The spacing is too small. Use fewer hooks.');
    const left = Array.from({length: count}, (_,i) => first + Math.round(i*distance/(count-1)));
    const right = left.slice().reverse().map(x => width + (pockets ? 1 : 0) - x);
    const panels = (pair ? [left,right] : [left]).map(list => ({
      marks: list.map(x => x/scale),
      skips: list.slice(1).map((x,i) => (x-list[i]-(pockets ? 1 : 0))/scale)
    }));
    return {count, panels};
  }
  return {plan};
})();
if (typeof module !== 'undefined') module.exports = Spacing;
