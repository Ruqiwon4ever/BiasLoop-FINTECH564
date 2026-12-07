const test = require('node:test');
const assert = require('node:assert/strict');
const {calculate} = require('../public/event-costs.js');

const base = {triples:50, events:4, sponsored:2, route:'domestic', minimumShift:false, admitted:150, intakeCents:0};
test('published monthly and mixed-sponsorship examples agree to the cent', () => {
  assert.equal(calculate(base).monthly,400);
  assert.equal(calculate({...base,events:3,sponsored:3}).monthly,-950);
  assert.equal(calculate({...base,events:6,sponsored:0}).monthly,3100);
  assert.equal(calculate({...base,route:'target'}).eventContribution,14000);
  assert.equal(calculate(base).withoutSponsor,6);
  assert.equal(calculate({...base,route:'target'}).withSponsor,3);
});
test('intake applies to untraded claims and the support shift is a floor', () => {
  assert.equal(calculate({...base,triples:0,intakeCents:2}).eventCost,300);
  assert.equal(calculate({...base,triples:25,minimumShift:true}).eventContribution,3925);
  assert.equal(calculate({...base,triples:25,minimumShift:true}).withoutSponsor,17);
  assert.equal(calculate({...base,triples:25,minimumShift:true}).withSponsor,5);
  assert.equal(calculate({...base,triples:0}).withoutSponsor,null);
  assert.equal(calculate({...base,sponsored:5}),null);
  assert.equal(calculate({...base,triples:1.2}),null);
});

test('uncollected fees affect cash, while intake costs affect both cash and contribution', () => {
  const partial=calculate({...base,unpaidFees:3});
  assert.equal(partial.monthly,400);
  assert.equal(partial.outstanding,450);
  assert.equal(partial.cashBalance,-50);
  assert.equal(calculate({...base,unpaidFees:0}).cashBalance,400);
  assert.equal(calculate({...base,intakeCents:1}).monthly,-200);
  assert.equal(calculate({...base,unpaidFees:601}),null);
  assert.equal(calculate({...base,unpaidFees:1.2}),null);
});
