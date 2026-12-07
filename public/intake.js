'use strict';

// These records describe fictional specimens used for teaching. Catalog IDs identify editions.
const Intake = (() => {
  const classic = [
    'cmgs9n5ep0001jo04mocc2vse', 'cmrlgl8lj004kj00abdeomttx',
    'cmq6v1bc901lqkz042ln80nrx', 'cmh7n6h2n003tjo04waouex9h',
    'cmo1nhmyj0017lb041kpipzq5', 'cmo1njpia003rjp0425qa24t2'
  ];
  function scope() {
    return mode === 'local'
      ? {network:'walkthrough', contract:'', batch:local.batchId}
      : {network:mode === 'base' ? '84532' : '1337', contract:chain.loaded().toLowerCase(), batch:'1'};
  }
  function record(item, context, edition) {
    const {network, contract, batch} = context;
    const number = String(item.id).padStart(3, '0');
    const intake = [network, contract || 'local', batch, 'PC-' + number].join('/');
    const creased = item.id === 6 && edition === classic[1];
    const demoGrades = ['No visible crease', 'No visible crease', 'Light edge wear', 'No visible crease', 'Small corner nick', 'No visible crease'];
    const condition = network === '84532' ? 'No off-chain inspection on file' :
      creased ? 'Visible corner crease' : demoGrades[item.id-1] || 'Not inspected';
    return {network, contract, batch, token:item.id, intake, edition,
      label:'PC-' + number, condition,
      source:network==='84532'?'No linked warehouse record':'Fictional warehouse inspection', conditionVersion:network==='84532'?0:1};
  }
  function forItem(item) {
    const edition = item.refId || classic[item.id - 1];
    return record(item, scope(), edition);
  }
  function fields(item) {
    const r = forItem(item);
    return '<dl class="edition-fields intake-fields"><div><dt>'+ (r.network==='84532'?'Warehouse inspection · '+r.label:'Demo inspection · '+r.label)+'</dt><dd>'+h(r.condition)+'</dd></div><div><dt>Warehouse copy</dt><dd>'+h(r.label)+'</dd></div></dl>';
  }
  function scanMatches(expected, scanned) { return Boolean(scanned) && expected.intake === scanned; }
  return {classic, scope, record, forItem, fields, scanMatches};
})();
if (typeof module !== 'undefined') module.exports = Intake;
