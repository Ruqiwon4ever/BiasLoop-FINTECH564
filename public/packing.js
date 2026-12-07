'use strict';

const Packing = (() => {
  const reviewed = new Map();
  const choices = new Map();
  const scans = new Map();
  function clear() { reviewed.clear(); choices.clear(); scans.clear(); }
  function initialRecipient(item) { return item.registrant ?? (item.id - 1); }
  function chosen(item) { return choices.get(item.id) ?? initialRecipient(item); }
  function allowed(item) {
    const check = reviewed.get(item.id);
    return item.status === 2 && check?.owner === item.owner && check.rev === item.rev && chosen(item) === item.owner &&
      Intake.scanMatches(Intake.forItem(item), scans.get(item.id)) && check.intake === scans.get(item.id);
  }
  function controls(item) {
    const owner = chosen(item), ready = allowed(item);
    const options = roles.slice(0, chain?.size() || 6).slice(0,6).map((name,i) => option(name,i,owner===i)).join('');
    const record = Intake.forItem(item);
    const samples = cards.map(c => {
      const intake = Intake.forItem(c), name = Shelf.referenceFor(c.id)?.m.name || 'Card';
      return option(h(intake.label+' · '+name+' · '+intake.condition),h(intake.intake),scans.get(item.id)===intake.intake);
    }).join('');
    const wrong = scans.has(item.id) && !Intake.scanMatches(record,scans.get(item.id));
    const message = ready ? 'Recipient and scanned copy verified.' : wrong ? 'Hold packing. This scan identifies another physical copy.'  : owner !== item.owner ?
      'Hold packing. The draft label still names a different recipient.' : 'Check this label against the locked claim before dispatch.';
    return '<div class="packing-check"><label>Draft label recipient<select data-packing-choice="' + item.id + '">' +
      options + '</select></label><label>Simulate a physical copy scan<select data-packing-scan="'+item.id+'"><option value="">Select the scanned label</option>'+samples+'</select></label><p role="status">'  + message + '</p><button data-verify-packing="' + item.id +
      '">Verify recipient and copy</button> ' + button('Record demo dispatch','dispatch',item.id,!ready,'primary') + '</div>';
  }
  async function verify(id) {
    await sync();
    const item = cards.find(c => c.id === id);
    if (role !== 6 || !canBe(6) || item?.status !== 2) throw Error('A warehouse role and a locked claim are required.');
    reviewed.delete(id);
    if (chosen(item) !== item.owner) throw Error('Packing on hold. Update the draft label to the current claim holder and verify again.');
    const intake = Intake.forItem(item);
    if (!Intake.scanMatches(intake,scans.get(id))) throw Error('Packing on hold. Scan the physical copy assigned to this claim.');
    if (mode === 'base' && !await chain.finalizedLock(item)) throw Error('Packing on hold. The lock and recipient must appear in a finalized Base block. Try again later.');
    ClaimHistory.scanned(item);
    reviewed.set(id, {owner:item.owner, rev:item.rev, intake:intake.intake});
    say(mode === 'base' ? 'Finalized testnet lock and draft recipient agree.' : 'The demo recipient and physical copy match the locked claim.');
  }
  function manifest(list) {
    const version = 'v1-' + cards.map(c=>[c.id,c.owner,c.rev,c.status].join('.')).join('_');
    const rows = [['network','contract','batch','token_id','intake_id','edition_id','condition','inspection_version',
      'recipient','wallet','claim_revision','manifest_version','packing_check']];
    for (const c of list) {
      const r = Intake.forItem(c);
      rows.push([r.network,r.contract,r.batch,r.token,r.intake,r.edition,r.condition,r.conditionVersion,
        roles[c.owner],chain?.ownerAddress(c.owner)||'',c.rev,version,allowed(c)?'verified':'pending']);
    }
    const quote = cell => '"' + String(cell ?? '').replaceAll('"','""') + '"';
    return rows.map(row=>row.map(quote).join(',')).join('\r\n');
  }
  function init() {
    $('stock').addEventListener('change', event => {
      const select = event.target.closest('[data-packing-choice], [data-packing-scan]');
      if (!select || busy) return;
      const scan = select.hasAttribute('data-packing-scan');
      const id = Number(scan ? select.dataset.packingScan : select.dataset.packingChoice);
      if (scan) scans.set(id,select.value);
      else choices.set(id,Number(select.value));
      reviewed.delete(id);
      Collection.renderStock();
      $('stock').querySelector((scan?'[data-packing-scan="':'[data-packing-choice="') + id + '"]')?.focus();
    });
    $('stock').addEventListener('click', event => {
      const check = event.target.closest('[data-verify-packing]');
      if (check) task(() => verify(Number(check.dataset.verifyPacking)));
    });
  }
  return {clear, allowed, controls, verify, manifest, init};
})();
