const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const model = require('../public/model.js');
const intake = require('../public/intake.js');
const {calculate} = require('../public/event-costs.js');

test('stock supports paid slots and repeat trades only with sufficient inventory', () => {
  const plan={triples:50,events:4,sponsored:2,route:'domestic',minimumShift:false,admitted:0,intakeCents:0};
  for(const repeats of [false,true]){
    assert.equal(calculate({...plan,repeats}),null);
    assert.equal(calculate({...plan,repeats,opening:2}),null);
  }
  assert.equal(calculate({...plan,opening:149}),null);
  assert.equal(calculate({...plan,opening:3,repeats:true}).monthly,400);
  assert.equal(calculate({...plan,admitted:100,opening:50}).eventContribution,11350);
  assert.equal(calculate({...plan,triples:0}).fanFees,0);
});

test('two copies of one edition retain distinct condition and batch-scoped intake IDs', () => {
  const scope={network:'1337',contract:'0xdemo',batch:'1'};
  const clean=intake.record({id:2},scope,intake.classic[1]);
  const creased=intake.record({id:6},scope,intake.classic[1]);
  assert.equal(clean.edition,creased.edition);
  assert.notEqual(clean.condition,creased.condition);
  assert.ok(intake.scanMatches(clean,clean.intake));
  assert.ok(!intake.scanMatches(clean,creased.intake));
  const other=intake.record({id:2},{...scope,contract:'0xother'},clean.edition);
  assert.ok(!intake.scanMatches(clean,other.intake));
});

test('reviewing and settling a disjoint pair preserves the signed triple; a changed revision invalidates competing offers',async()=>{
  const local=model.fresh();
  const ctx=vm.createContext({M:model,local,cards:local.cards,active:null,votes:[],mode:'local',
    Batch:{closed:()=>false,propose:ids=>model.proposal(ctx.cards,ids)}});
  const run=code=>vm.runInContext(code,ctx);
  run(fs.readFileSync(path.join(__dirname,'../public/offers.js'),'utf8'));
  run('Offers.review([1,2,3])');
  const triple=ctx.active;
  ctx.local=model.change(ctx.local,'consent',0,triple);
  await run('Offers.syncVotes()');
  run('Offers.review([4,5])');
  const pair=ctx.active;
  for(const owner of [3,4])ctx.local=model.change(ctx.local,'consent',owner,pair);
  ctx.local=model.change(ctx.local,'settle',3,pair);ctx.cards=ctx.local.cards;
  run('Offers.dismiss(); Offers.review([1,2,3])');await run('Offers.syncVotes()');
  assert.equal(ctx.active,triple);
  assert.deepEqual(Array.from(ctx.votes),[0]);
  run('Offers.review([1,3])');
  ctx.local=model.change(ctx.local,'withdraw',0,1);ctx.cards=ctx.local.cards;
  await run('Offers.syncVotes()');
  assert.equal(run('Offers.live().length'),0);
});

test('warehouse verification requires recipient and scoped copy, and manifest preserves identity',async()=>{
  const rows=model.fresh().cards;rows[1].owner=0;rows[1].status=2;
  const listeners={};const stock={addEventListener:(k,cb)=>listeners[k]=cb,querySelector:()=>null};
  const ctx=vm.createContext({cards:rows,roles:model.aliases,mode:'local',chain:null,
    local:{batchId:'example'},role:6,canBe:()=>true,busy:false,sync:async()=>{},say:()=>{},
    receipts:[],Collection:{renderStock:()=>{}},$:()=>stock});
  const run=code=>vm.runInContext(code,ctx);
  for(const file of ['intake','claim-history','packing'])run(fs.readFileSync(path.join(__dirname,'../public/'+file+'.js'),'utf8'));
  run('Packing.init()');
  const pick=(scan,value)=>listeners.change({target:{closest:()=>({value,hasAttribute:()=>scan,dataset:scan?{packingScan:'2'}:{packingChoice:'2'}})}});
  const id=run('Intake.forItem(cards[1]).intake');
  pick(true,id);await assert.rejects(run('Packing.verify(2)'),/draft label/);
  pick(false,'0');pick(true,run('Intake.forItem(cards[0]).intake'));
  await assert.rejects(run('Packing.verify(2)'),/physical copy/);
  assert.equal(run('Packing.allowed(cards[1])'),false);
  pick(true,id);await run('Packing.verify(2)');assert.equal(run('Packing.allowed(cards[1])'),true);
  const csv=run('Packing.manifest([cards[1]])');
  assert.ok(csv.includes(id)&&csv.includes('"manifest_version"')&&csv.includes('"verified"'));
  assert.equal(run('ClaimHistory.eventsFor(2,receipts)[0].kind'),'scan');
  assert.equal(run('ClaimHistory.eventsFor(1,receipts).length'),0);
  rows[1].rev++;assert.equal(run('Packing.allowed(cards[1])'),false);
});
