const Duvet = (() => {
  const guide = {Single:6,Double:8,King:8,'Super king':9};
  function check(x) {
    const stop=[], pending=[], notes=[];
    const target=guide[x.size];
    if(x.care==='no') stop.push('The care label rules out machine washing. This also applies at a self-service launderette. Follow the specified cleaning method.');
    if(x.care==='unknown') pending.push('Check the sewn-in label or ask the duvet maker whether machine washing is allowed.');
    if(x.manual==='no') stop.push('Your chosen programme excludes this duvet. Check the handbook for an alternative or ask a specialist.');
    if(x.manual==='unknown') pending.push('Check the programme table for your duvet’s size, filling, tog, and permitted wash settings.');
    if(x.fit==='no') stop.push('The duvet is too tightly packed. Don’t force it into the drum.');
    if(x.fit==='unknown') pending.push('Check that the dry duvet fits loosely and can move as the drum turns.');
    if(x.weight!==null && x.weight>x.capacity) stop.push('The dry duvet exceeds the machine’s rated capacity.');
    if(x.limit!==null && x.limit>x.capacity) pending.push('The programme limit exceeds the machine rating. Check both figures.');
    if(x.limit!==null && x.weight===null) pending.push('Weigh the dry duvet to check the programme limit.');
    if(x.limit!==null && x.weight!==null && x.weight>x.limit) stop.push('The dry duvet exceeds the programme’s weight limit.');
    if(x.tog!==null && x.maxTog!==null && x.tog>x.maxTog) stop.push('The duvet exceeds the maximum tog for this programme.');
    if(x.tog===null && x.maxTog!==null) pending.push('Find the duvet’s tog rating to check the programme limit.');
    if(x.fill==='Unknown') pending.push('Identify the filling so you can check the programme restrictions.');
    if(target && x.capacity<target) pending.push('Your machine is below the general size guide. Get confirmation for this particular combination from the manufacturer.');
    if(!target) notes.push('There’s no general capacity estimate for a non-standard size. Use the exact dimensions in the manual.');
    if(x.dry==='unknown') pending.push('Check the drying symbols and arrange a suitable way to dry the filling completely before washing.');
    if(x.dry==='no') stop.push('You have no suitable drying method yet. Arrange drying before you wash.');
    if(x.fill==='Feather or down') notes.push('Check for explicit instructions for feather or down. Dry the filling right through, checking for damp clumps.');
    if(x.fill==='Wool'||x.fill==='Silk or other') notes.push('Check the maker’s instructions for this filling. A cycle named “Duvet” may be limited to synthetic fibres.');
    if(x.fill==='Synthetic') notes.push('Even a fibre duvet may exceed the programme’s maximum dimensions. Check its actual size.');
    if(x.dry==='air') notes.push('Follow the label’s air-drying instructions. Check the centre is dry before putting the duvet away.');
    if(x.dry==='tumble') notes.push('Check the dryer’s separate load limit and the permitted heat setting. Allow enough room for the duvet to tumble.');
    const status=stop.length?'stop':pending.length?'pending':'likely';
    return {status,target,stop,pending,notes};
  }
  function costs(x) {
    const wash=x.washEnergy*x.rate/100+x.detergent+x.litres*x.water/1000;
    const dry=x.dryEnergy*x.rate/100;
    const blocks=x.timed?Math.ceil(x.minutes/x.block):0;
    const shopDry=x.timed?blocks*x.price:x.flat;
    const home=Math.round((wash+dry)*100)/100;
    const shop=Math.round((x.shopWash+shopDry)*100)/100;
    return {wash,dry,shopDry,blocks,home,shop,difference:Math.round((shop-home)*100)/100};
  }
  return {check,costs};
})();
if(typeof module!=='undefined')module.exports=Duvet;
