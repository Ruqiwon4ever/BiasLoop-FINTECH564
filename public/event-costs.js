'use strict';

const EventCosts = (() => {
  const processing = {domestic: 103, target: 50};
  const fixedMonthly = 65000;
  const money = cents => (cents < 0 ? '−' : '') + '$' + (Math.abs(cents) / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});

  // All costs and returns are in cents. Additional intake is charged once per admitted claim.
  function inventoryIssue({triples,admitted,opening=0,repeats=false}) {
    const stock = admitted + opening, slots = 3 * triples;
    if (triples > 0 && stock < 3) return 'Each three-way swap needs at least three eligible copies held by three different collectors. Increase stock or reduce paid swaps.';
    if (!repeats && slots > stock) return 'Single-use inventory covers '+stock+' participant slots. The entered swaps require '+slots+'. Add stock, reduce swaps or explicitly allow repeat trades.';
    return '';
  }
  function calculate({triples, events, sponsored, route, minimumShift, admitted, intakeCents, opening=0, repeats=false, unpaidFees=0}) {
    if (![triples, events, sponsored, admitted, intakeCents, opening].every(n => Number.isSafeInteger(n) && n >= 0 && n <= 1000000)
        || !Number.isSafeInteger(unpaidFees) || unpaidFees < 0 || unpaidFees > triples*events*3
        || events < 1 || sponsored > events || !(route in processing) || inventoryIssue({triples,admitted,opening,repeats})) return null;
    const processingCents = processing[route];
    const support = Math.max(triples * 70, minimumShift ? 3500 : 0);
    const fanFees = triples * 450;
    const eventCost = triples * (2 + processingCents + 48) + support + admitted * intakeCents;
    const eventContribution = fanFees - eventCost;
    const breakEven = contribution => contribution > 0 ? Math.ceil(fixedMonthly / contribution) : null;
    const monthly = eventContribution * events + sponsored * 10000 - fixedMonthly;
    const outstanding = unpaidFees * 150;
    return {outstanding, cashBalance:monthly-outstanding, processingCents, support, fanFees, eventCost, eventContribution,
      withoutSponsor: breakEven(eventContribution), withSponsor: breakEven(eventContribution + 10000),
      monthly};
  }

  function render() {
    const number = id => document.getElementById(id).valueAsNumber;
    const unit = document.getElementById('intakeCost');
    const intakeCents = Math.round(number('intakeCost') * 100);
    const plan = unit.validity.valid && calculate({triples: number('saleCount'), events: number('eventCount'),
      sponsored: number('sponsoredCount'), opening:number('openingCount'), repeats:$('repeatTrades').checked, route: document.getElementById('processingRoute').value,
      minimumShift: document.getElementById('minimumShift').checked, admitted: number('admittedCount'), intakeCents, unpaidFees:number('unpaidFees')});
    const out = document.getElementById('unitResult');
    if (!plan) {
      const inventory = inventoryIssue({triples:number('saleCount'),admitted:number('admittedCount'),opening:number('openingCount'),repeats:$('repeatTrades').checked});
      const owed=number('unpaidFees'), slots=3*number('saleCount')*number('eventCount');
      const invalidOwed=!Number.isSafeInteger(owed)||owed<0||owed>slots;
      out.textContent = inventory || (invalidOwed?'Enter a whole number of outstanding fees from zero to '+slots+' participant charges.':'') || 'Use whole nonnegative counts, at least one event, and no more sponsored events than total events. Enter intake costs in cents or whole dollars.';
      return;
    }
    const events = number('eventCount'), grants = number('sponsoredCount') * 10000;
    out.innerHTML = '<p>'+ (3*number('saleCount'))+' participant slots per event · '+(number('openingCount')+number('admittedCount'))+' available copies.</p><p>Fan fees per event <b>' + money(plan.fanFees) + '</b></p><p>Variable costs per event <b>' + money(plan.eventCost) +
      '</b></p><p>Contribution before sponsorship <b>' + money(plan.eventContribution) +
      '</b></p><hr><dl class="cash-totals"><dt>Expected monthly operating balance</dt><dd>' + money(plan.monthly) +
      '</dd><dt>Fees outstanding at month-end</dt><dd>'+money(plan.outstanding)+'</dd><dt>Month-end cash balance</dt><dd>'+money(plan.cashBalance)+'</dd></dl>'+
      '<p>'+events+' × '+money(plan.eventContribution)+' + '+money(grants)+' sponsorship − $650.00 fixed costs, before collection timing. Each outstanding fee reduces cash by $1.50. Recovery restores cash. All modeled operating costs are held constant.</p>'+
      '<div class="break-even"><h4>Monthly break-even at this event size</h4><p>Without sponsorship <b>'+(plan.withoutSponsor??'Unreachable')+(plan.withoutSponsor?' events':'')+'</b></p><p>With $100 net per event <b>'+(plan.withSponsor??'Unreachable')+(plan.withSponsor?' events':'')+'</b></p></div>';
  }
  return {calculate, inventoryIssue, money, render};
})();
if (typeof module !== 'undefined') module.exports = EventCosts;
