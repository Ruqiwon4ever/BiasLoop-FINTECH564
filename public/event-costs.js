'use strict';

const EventCosts = (() => {
  const processing = {domestic: 103, target: 50};
  const fixedMonthly = 65000;
  const money = cents => (cents < 0 ? '−' : '') + '$' + (Math.abs(cents) / 100).toLocaleString('en-US', {minimumFractionDigits: 2, maximumFractionDigits: 2});

  // All costs and returns are in cents. Additional intake is charged once per admitted claim.
  function calculate({triples, events, sponsored, route, minimumShift, admitted, intakeCents}) {
    if (![triples, events, sponsored, admitted, intakeCents].every(n => Number.isSafeInteger(n) && n >= 0 && n <= 1000000)
        || events < 1 || sponsored > events || !(route in processing)) return null;
    const processingCents = processing[route];
    const support = Math.max(triples * 70, minimumShift ? 3500 : 0);
    const fanFees = triples * 450;
    const eventCost = triples * (2 + processingCents + 48) + support + admitted * intakeCents;
    const eventContribution = fanFees - eventCost;
    const breakEven = contribution => contribution > 0 ? Math.ceil(fixedMonthly / contribution) : null;
    return {processingCents, support, fanFees, eventCost, eventContribution,
      withoutSponsor: breakEven(eventContribution), withSponsor: breakEven(eventContribution + 10000),
      monthly: eventContribution * events + sponsored * 10000 - fixedMonthly};
  }

  function render() {
    const number = id => document.getElementById(id).valueAsNumber;
    const unit = document.getElementById('intakeCost');
    const intakeCents = Math.round(number('intakeCost') * 100);
    const plan = unit.validity.valid && calculate({triples: number('saleCount'), events: number('eventCount'),
      sponsored: number('sponsoredCount'), route: document.getElementById('processingRoute').value,
      minimumShift: document.getElementById('minimumShift').checked, admitted: number('admittedCount'), intakeCents});
    const out = document.getElementById('unitResult');
    if (!plan) {
      out.textContent = 'Use whole nonnegative counts, at least one event, and no more sponsored events than total events. Enter intake costs in cents or whole dollars.';
      return;
    }
    const events = number('eventCount'), grants = number('sponsoredCount') * 10000;
    out.innerHTML = '<p>Fan fees per event <b>' + money(plan.fanFees) + '</b></p><p>Variable costs per event <b>' + money(plan.eventCost) +
      '</b></p><p>Contribution before sponsorship <b>' + money(plan.eventContribution) +
      '</b></p><hr><strong>Monthly ' + (plan.monthly < 0 ? 'deficit' : 'balance') + ' ' + money(plan.monthly) +
      '</strong><p>' + events + ' × ' + money(plan.eventContribution) + ' + ' + money(grants) + ' net sponsorship − $650.00 monthly fixed costs.</p>'+
      '<div class="break-even"><h4>Monthly break-even at this event size</h4><p>Without sponsorship <b>'+(plan.withoutSponsor??'Unreachable')+(plan.withoutSponsor?' events':'')+'</b></p><p>With $100 net per event <b>'+(plan.withSponsor??'Unreachable')+(plan.withSponsor?' events':'')+'</b></p></div>';
  }
  return {calculate, money, render};
})();
if (typeof module !== 'undefined') module.exports = EventCosts;
