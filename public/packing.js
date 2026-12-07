'use strict';

const Packing = (() => {
  const reviewed = new Map();
  const choices = new Map();
  function clear() { reviewed.clear(); choices.clear(); }
  function initialRecipient(item) { return item.registrant ?? (item.id - 1); }
  function chosen(item) { return choices.get(item.id) ?? initialRecipient(item); }
  function allowed(item) {
    const check = reviewed.get(item.id);
    return item.status === 2 && check?.owner === item.owner && check.rev === item.rev && chosen(item) === item.owner;
  }
  function controls(item) {
    const owner = chosen(item), ready = allowed(item);
    const options = roles.slice(0, chain?.size() || 6).slice(0,6).map((name,i) => option(name,i,owner===i)).join('');
    const message = ready ? 'Recipient verified against the locked claim.' : owner !== item.owner ?
      'Hold packing. The draft label still names a different recipient.' : 'Check this label against the locked claim before dispatch.';
    return '<div class="packing-check"><label>Draft label recipient<select data-packing-choice="' + item.id + '">' +
      options + '</select></label><p role="status">' + message + '</p><button data-verify-packing="' + item.id +
      '">Verify recipient</button> ' + button('Record demo dispatch','dispatch',item.id,!ready,'primary') + '</div>';
  }
  async function verify(id) {
    await sync();
    const item = cards.find(c => c.id === id);
    if (role !== 6 || !canBe(6) || item?.status !== 2) throw Error('A warehouse role and a locked claim are required.');
    reviewed.delete(id);
    if (chosen(item) !== item.owner) throw Error('Packing on hold. Update the draft label to the current claim holder and verify again.');
    if (mode === 'base' && !await chain.finalizedLock(item)) throw Error('Packing on hold. The lock and recipient must appear in a finalized Base block. Try again later.');
    reviewed.set(id, {owner: item.owner, rev: item.rev});
    say(mode === 'base' ? 'Finalized testnet lock and draft recipient agree.' : 'The demo label matches the locked claim.');
  }
  function init() {
    $('stock').addEventListener('change', event => {
      const select = event.target.closest('[data-packing-choice]');
      if (!select || busy) return;
      const id = Number(select.dataset.packingChoice);
      choices.set(id, Number(select.value));
      reviewed.delete(id);
      Collection.renderStock();
      $('stock').querySelector('[data-packing-choice="' + id + '"]')?.focus();
    });
    $('stock').addEventListener('click', event => {
      const check = event.target.closest('[data-verify-packing]');
      if (check) task(() => verify(Number(check.dataset.verifyPacking)));
    });
  }
  return {clear, allowed, controls, verify, init};
})();
