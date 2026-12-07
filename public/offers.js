'use strict';

const Offers = (() => {
  const offers = new Map();
  const signatures = new Map();
  function clear() { offers.clear(); signatures.clear(); }
  function remember(p) { if (p) offers.set(M.key(p), p); }
  function restore(list) {
    clear();
    for (const p of list || []) if (p && Array.isArray(p.ids) && Array.isArray(p.versions)) remember(p);
  }
  function valid(p) {
    try { return !Batch.closed() && Boolean(M.current(cards,p)); }
    catch { return false; }
  }
  function live() { return [...offers.values()].filter(valid); }
  function select(p) {
    remember(p);
    active = p;
    votes = p ? signatures.get(M.key(p)) || [] : [];
  }
  function review(ids) {
    if (!ids) { select(null); return; }
    const same = live().find(p => p.ids.length === ids.length && p.ids.every((id,i) => id === ids[i]));
    select(same || Batch.propose(ids));
  }
  function participant(p,who) { return p.ids.some(id => cards.find(c => c.id === id)?.owner === who); }
  function forRole(who) {
    if (who < 0 || who >= 6 || (active && valid(active) && participant(active,who))) return;
    const old = live().find(p => participant(p,who));
    if (old) select(old);
    else review(Collection.matches().rings.find(ids => participant({ids},who)));
  }
  async function syncVotes() {
    remember(active);
    const pending = live();
    const results = await Promise.all(pending.map(async p => {
      const key = M.key(p);
      const approvals = mode === 'local' ? local.approvals[key] || [] :
        mode === 'evm' ? chain.signedHolders(p) : await chain.approveList(p,cards);
      return [key,approvals];
    }));
    signatures.clear();
    for (const [key,signed] of results) signatures.set(key,signed);
    for (const [key,p] of offers) if (!valid(p) && p !== active) offers.delete(key);
    votes = active ? signatures.get(M.key(active)) || [] : [];
  }
  function waiting(who) {
    return live().filter(p => participant(p,who) && !(signatures.get(M.key(p))||[]).includes(who)).length;
  }
  function links(who) {
    return live().filter(p => p !== active && (who == null || participant(p,who))).map(p => {
      const names = p.ids.map(id => roles[cards.find(c=>c.id===id).owner]).join(' / ');
      return button('Review '+names+' · '+(signatures.get(M.key(p))||[]).length+'/'+p.ids.length+' signed','saved-offer',M.key(p));
    }).join('');
  }
  function open(key) {
    const p = offers.get(key);
    if (!p || !valid(p)) throw Error('This offer changed or expired. Run the matcher for a new offer.');
    select(p);
  }
  function dismiss() { if(active) offers.delete(M.key(active)); select(null); }
  return {clear,restore,select,review,forRole,syncVotes,waiting,links,open,dismiss,live};
})();
