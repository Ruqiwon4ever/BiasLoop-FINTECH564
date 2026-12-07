const {test}=require('node:test');
const assert=require('node:assert/strict');
const m=require('../public/model.js');
const base=m.fresh(),p=m.proposal(base.cards,[1,2,3],1000);
const doIt=(s,a,r,x)=>m.change(s,a,r,x,1001);
test('pair and triple coverage share the same six wishes',()=>{
  assert.equal(m.matches(base.cards,m.defaults,2).count,2);
  assert.equal(m.matches(base.cards,m.defaults,3).count,5);
});
test('three consents deliver precisely the three desired items; no replay',()=>{
  let s=base;for(let r=0;r<3;r++)s=doIt(s,'consent',r,p);
  s=doIt(s,'settle',0,p);
  assert.deepEqual(s.cards.map(c=>c.owner),[2,0,1,3,4,5]);
  assert.throws(()=>doIt(s,'settle',0,p));assert.equal(m.matches(s.cards,m.defaults,3).count,2);
});
test('outsider, missing consent and withdrawal leave balances intact',()=>{
  assert.throws(()=>doIt(base,'consent',4,p));
  let s=doIt(base,'consent',0,p);assert.throws(()=>doIt(s,'settle',0,p));
  s=doIt(s,'withdraw',0,1);assert.throws(()=>doIt(s,'consent',1,p));
  assert.deepEqual(s.cards.map(c=>c.owner),base.cards.map(c=>c.owner));
});
test('claim and dispatch require correct roles, cannot be repeated',()=>{
  assert.throws(()=>doIt(base,'claim',3,1));
  let s=doIt(base,'claim',0,1);
  assert.throws(()=>doIt(s,'claim',0,1));assert.throws(()=>doIt(s,'consent',0,p));
  assert.throws(()=>doIt(s,'dispatch',1,1));
  s=doIt(s,'dispatch',6,1);assert.equal(s.cards[0].status,3);assert.throws(()=>doIt(s,'dispatch',6,1));
});
test('expiry, duplicate holder and no wanted counterparty',()=>{
  assert.throws(()=>m.change(base,'consent',0,p,p.deadline));
  assert.throws(()=>m.current(base.cards,{...p,ids:[1,1,3]},1001));
  assert.equal(m.matches(base.cards,Array(6).fill(6)).count,0);
});
test('alternative wishlist and pair settlement update the same inventory',()=>{
  const wants=[1,0,6,6,6,6];assert.equal(m.matches(base.cards,wants).count,2);
  const p2=m.proposal(base.cards,[1,2],1000);
  const s=doIt(doIt(doIt(base,'consent',0,p2),'consent',1,p2),'settle',0,p2);
  assert.deepEqual(s.cards.slice(0,2).map(x=>x.owner),[1,0]);assert.throws(()=>doIt(s,'claim',0,1));
});

test('selecting one copy limits offers and still matches the exact wanted edition',()=>{
  const cards=[...base.cards,{id:8,owner:0,status:1,rev:1}];
  const wants=[[1],[0,7],[],[],[],[]];
  assert.deepEqual(m.matches(cards,wants,2,{0:8}).rings,[[2,8]]);
  assert.deepEqual(m.matches(cards,wants,2,{0:1}).rings,[[1,2]]);
  const locked=cards.map(c=>c.id===8?{...c,status:2}:c);
  assert.equal(m.matches(locked,wants,2,{0:8}).count,0);
});

test('local offers end at the same persisted batch cutoff and redemption stays open',()=>{
  const s=m.fresh(1000),end=s.cutoff;
  const offer=m.proposal(s.cards,[1,2,3],end-100,end);
  assert.equal(end,1000+48*3600);assert.equal(offer.deadline,end);
  assert.throws(()=>m.change(s,'consent',0,offer,end),/window closed/);
  assert.equal(m.change(s,'claim',0,1,end+100).cards[0].status,2);
});


test('editing a wishlist changes the eligible loops and realized preference count',()=>{
  const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
  const model=require('../public/model.js'),inventory=model.fresh().cards, wishes=[...model.defaults];
  const context=vm.createContext({Collection:{matchingInputs:()=>({desires:wishes})}});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/exchange.js'),'utf8'),context);
  const outcome=vm.runInContext('Exchange.outcome',context);
  const after=inventory.map(c=>c.id<=3?{...c,owner:(c.owner+2)%3}:c);
  assert.equal(outcome(inventory,after,[1,2,3]).before,0);
  assert.equal(outcome(inventory,after,[1,2,3]).after,3);
  wishes[2]=-1;
  assert.equal(model.matches(inventory,wishes,3).count,2);
  assert.equal(outcome(inventory,after,[1,2,3]).after,2);
  wishes.fill(-1);assert.equal(model.matches(inventory,wishes,3).count,0);
});
