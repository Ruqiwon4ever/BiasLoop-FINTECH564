const ClaimHistory = (() => {
  const copyNumber = item => Intake.forItem(item).label;
  function scopeLabel(network) {
    return network === 'base' ? 'Base Sepolia transaction' : network === 'evm' ? 'Browser EVM transaction' : 'Walkthrough action';
  }
  function changes(command, before, after, argument, actor) {
    const items = Array.isArray(argument?.ids) ? argument.ids : [argument];
    return items.flatMap(id => {
      const old = before.find(c => c.id===id), next = after.find(c => c.id===id);
      if (!old || !next || (command==='consent' && old.owner!==actor)) return [];
      return [{id, from:old.owner, to:next.owner, revision:next.rev}];
    });
  }
  function scanned(item) {
    const record=Intake.forItem(item);
    receipts.push({kind:'scan',method:'Copy and recipient check',network:mode,at:Date.now(),who:[6,item.owner],
      label:'Warehouse matched '+record.label+' to '+roles[item.owner],status:'Operator check · simulated scan',
      changes:[{id:item.id,from:item.owner,to:item.owner,revision:item.rev}]});
  }
  function eventsFor(id,session) {
    return session.filter(r=>r.kind && r.changes?.some(change=>change.id===id));
  }
  function row(receipt,item) {
    const change=receipt.changes.find(c=>c.id===item.id);
    const owner=roles[change.to], original=roles[change.from];
    const label={
      consent:original+' approved the offer', withdraw:original+' withdrew approval',
      settle:original+' → '+owner+' · claim transferred', claim:owner+' locked the claim for shipping',
      scan:'Warehouse checked '+copyNumber(item)+' and the label for '+owner,
      dispatch:'Warehouse recorded dispatch to '+owner
    }[receipt.kind];
    const source=receipt.kind==='scan'?'Warehouse operator · simulated physical scan':
      receipt.status==='Signed off-chain'?'Browser signature · off-chain':scopeLabel(receipt.network);
    const time=new Date(receipt.at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'});
    const link=receipt.network==='base' && /^0x[0-9a-f]{64}$/i.test(receipt.hash||'')?
      ' · <a href="https://sepolia.basescan.org/tx/'+receipt.hash+'" target="_blank" rel="noreferrer">Receipt ↗</a>':'';
    return '<li><strong>'+h(label)+'</strong><small>'+h(source)+' · revision '+change.revision+' · '+h(time)+link+'</small></li>';
  }
  function render() {
    const visible=cards.filter(c=>role===6 || c.owner===role);
    const selector=$('traceCopy'), old=Number(selector.value);
    const selected=visible.find(c=>c.id===old) || visible[0];
    $('tracePanel').hidden=!selected;
    if (!selected) {selector.replaceChildren();return;}
    const options=visible.map(c=>option(copyNumber(c)+' · claim #'+String(c.id).padStart(3,'0'),c.id,c.id===selected.id)).join('');
    if (selector.innerHTML!==options) selector.innerHTML=options;
    selector.value=String(selected.id);
    const start=roles[selected.registrant ?? selected.id-1];
    const history=eventsFor(selected.id,receipts);
    $('traceState').textContent='Current holder: '+roles[selected.owner]+' · '+M.states[selected.status]+' · revision '+selected.rev;
    $('traceSteps').innerHTML='<li><strong>Originally allocated to '+h(start)+'</strong><small>'+h(mode==='local'?'Walkthrough inventory':'Contract batch roster')+'</small></li>'+
      history.map(r=>row(r,selected)).join('');
  }
  function init() { $('traceCopy').onchange=render; }
  return {changes,scanned,eventsFor,render,init};
})();
