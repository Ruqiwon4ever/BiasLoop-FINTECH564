const {test}=require('node:test');
const assert=require('node:assert/strict');
const ganache=require('ganache');
const {ethers}=require('ethers');
const artifact=require('../dist/contract.json');
test('browser approvals stay off-chain until one relay settles the displayed loop',async()=>{
  const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
  const context=vm.createContext({ethers,Intake:require("../public/intake.js"),Ganache:ganache,fetch:async()=>({ok:true,json:async()=>artifact})});
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/chain.js'),'utf8'),context);
  const lab=await vm.runInContext("BiasChain.prepare('evm')",context);
  try{
    const height=async()=>Number(await lab.raw.request({method:'eth_blockNumber',params:[]}));
    const firstBlock=await height(),before=await lab.snapshot();
    const head=await lab.raw.request({method:'eth_getBlockByNumber',params:['latest',false]});
    const blockTime=Number(BigInt(head.timestamp));
    const idleTabTime=blockTime+15*60;
    const model=require('../public/model.js');
    const proposal=model.proposal(before,[1,2,3],lab.proposalTime(idleTabTime),lab.cutoff());
    assert.ok(proposal.deadline<=blockTime+86400);
    await lab.collectSignature(proposal,0);
    await assert.rejects(lab.signedSettlement(proposal,true),/Waiting/);
    await lab.collectSignature(proposal,1);
    await lab.collectSignature(proposal,2);
    assert.equal(await height(),firstBlock);
    assert.deepEqual(await lab.snapshot(),before);
    await lab.signedSettlement(proposal,true);
    assert.match(await lab.signedSettlement(proposal),/^0x[\da-f]{64}$/i);
    assert.equal(await height(),firstBlock+1);
    const rows=Array.from(await lab.snapshot());
    assert.deepEqual(rows.slice(0,3).map(c=>c.owner),[2,0,1]);
    assert.equal(lab.signedHolders(proposal).length,0);
  }finally{await lab.raw.disconnect();}
});
test('EVM issuance, consent, atomic settlement, revocation, dispatch and replay rules',async()=>{
  const rpc=ganache.provider({logging:{quiet:true},chain:{hardfork:'shanghai'},wallet:{totalAccounts:7}});
  try{
    const provider=new ethers.BrowserProvider(rpc);provider.pollingInterval=100;
    const [admin,...wallets]=await provider.listAccounts();
    const holders=await Promise.all(wallets.map(s=>s.getAddress()));
    const contract=await new ethers.ContractFactory(artifact.abi,artifact.bytecode,admin).deploy();
    await contract.waitForDeployment();
    assert.equal((await provider.getCode(await contract.getAddress())).toLowerCase(),artifact.runtime.toLowerCase());
    await assert.rejects(contract.connect(wallets[0]).openBatch.staticCall(holders));
    await (await contract.openBatch(holders)).wait();
    await assert.rejects(contract.openBatch.staticCall(holders));
    const time=(await provider.getBlock('latest')).timestamp;
    const p=[[1,2,3],[1,1,1],time+3600];
    await assert.rejects(contract.connect(wallets[5]).consent.staticCall(...p));
    await assert.rejects(contract.connect(wallets[0]).consent.staticCall(p[0],p[1],time));
    for(let i=0;i<2;i++)await (await contract.connect(wallets[i]).consent(...p)).wait();
    await assert.rejects(contract.settle.staticCall(...p));
    assert.equal(await contract.ownerOf(1),holders[0]);
    await (await contract.connect(wallets[2]).consent(...p)).wait();
    await (await contract.settle(...p)).wait();
    assert.deepEqual(await Promise.all([1,2,3].map(id=>contract.ownerOf(id))),[holders[2],holders[0],holders[1]]);
    await assert.rejects(contract.settle.staticCall(...p));
    await assert.rejects(contract.connect(wallets[2]).transferFrom.staticCall(holders[2],holders[0],1));
    const pair=[[4,5],[1,1],time+3700];
    for(const i of [3,4])await (await contract.connect(wallets[i]).consent(...pair)).wait();
    await (await contract.connect(wallets[3]).withdraw(4)).wait();
    await assert.rejects(contract.settle.staticCall(...pair));
    assert.equal(await contract.ownerOf(4),holders[3]);
    await assert.rejects(contract.connect(wallets[0]).claim.staticCall(1));
    await (await contract.connect(wallets[2]).claim(1)).wait();
    await assert.rejects(contract.connect(wallets[2]).claim.staticCall(1));
    await assert.rejects(contract.connect(wallets[2]).dispatch.staticCall(1));
    await (await contract.dispatch(1)).wait();
    assert.equal(await contract.status(1),3n);
    await assert.rejects(contract.dispatch.staticCall(1));
  }finally{await rpc.disconnect();}
});

test('edition-bound member batch enforces its warehouse cutoff while preserving redemption',async()=>{
  const rpc=ganache.provider({logging:{quiet:true},chain:{hardfork:'shanghai'},wallet:{totalAccounts:4}});
  try{
    const provider=new ethers.BrowserProvider(rpc);provider.pollingInterval=100;
    const [admin,...fans]=await provider.listAccounts();
    const holders=await Promise.all(fans.map(f=>f.getAddress()));
    const c=await new ethers.ContractFactory(artifact.abi,artifact.bytecode,admin).deploy();
    await c.waitForDeployment();
    const refs=['ahyeon-edition','ruka-edition','asa-edition'];
    await assert.rejects(c.connect(fans[0]).openMemberBatch.staticCall(holders,refs));
    await assert.rejects(c.openMemberBatch.staticCall(holders,[refs[0],refs[0],refs[2]]));
    const receipt=await (await c.openMemberBatch(holders,refs)).wait();
    const opened=(await provider.getBlock(receipt.blockNumber)).timestamp;
    const end=Number(await c.swapCutoff());
    assert.equal(end-opened,48*3600);assert.equal(await c.batchSize(),3n);
    assert.deepEqual(await Promise.all([1,2,3].map(i=>c.catalogId(i))),refs);
    await assert.rejects(c.openMemberBatch.staticCall(holders,refs));
    const plan=[[1,2,3],[1,1,1],opened+3600];
    for(const signer of fans)await (await c.connect(signer).consent(...plan)).wait();
    await (await c.settle(...plan)).wait();
    assert.equal(await c.ownerOf(2),holders[0]);assert.equal(await c.catalogId(2),refs[1]);
    await rpc.request({method:'evm_increaseTime',params:[48*3600+1]});await rpc.request({method:'evm_mine',params:[]});
    const late=[[1,2,3],[2,2,2],end+900];
    await assert.rejects(c.connect(fans[0]).consent.staticCall(...late),/swap window closed/);
    await assert.rejects(c.settle.staticCall(...late),/swap window closed/);
    await (await c.connect(fans[0]).claim(2)).wait();await (await c.dispatch(2)).wait();
    await assert.rejects(c.connect(fans[0]).claim.staticCall(2));assert.equal(await c.status(2),3n);
  }finally{await rpc.disconnect();}
});

test('three typed approvals settle through the relayer and the rejected transaction has a mined receipt',async()=>{
  const rpc=ganache.provider({logging:{quiet:true},chain:{hardfork:'shanghai',chainId:84532}});
  try{
    const provider=new ethers.BrowserProvider(rpc);provider.pollingInterval=100;
    const [relay,...signers]=await provider.listAccounts();
    const c=await new ethers.ContractFactory(artifact.abi,artifact.bytecode,relay).deploy();await c.waitForDeployment();
    const owners=await Promise.all(signers.slice(0,3).map(w=>w.getAddress()));
    await (await c.openMemberBatch(owners,['one','two','three'])).wait();
    const args=[[1,2,3],[1,1,1],(await provider.getBlock('latest')).timestamp+86000];
    const getOwners=()=>Promise.all(args[0].map(id=>c.ownerOf(id)));
    const rejected=await c.settle(...args,{gasLimit:350000});
    await assert.rejects(rejected.wait(),e=>e.receipt.status===0&&e.receipt.hash===rejected.hash);
    assert.deepEqual(await getOwners(),owners);
    const domain={name:'BiasLoop',version:'1',chainId:84532,verifyingContract:await c.getAddress()};
    const types={ApproveSwap:[{name:'proposal',type:'bytes32'}]},value={proposal:await c.proposalKey(...args)};
    const sign=(owner,d)=>rpc.request({method:'eth_signTypedData_v4',params:[owner,ethers.TypedDataEncoder.getPayload(d,types,value)]});
    await assert.rejects(c.consentBySig.staticCall(...args,await sign(owners[0],{...domain,chainId:1337})));
    const signatures=await Promise.all(owners.map(owner=>sign(owner,domain)));
    await assert.rejects(c.settleSigned.staticCall(...args,[signatures[0],signatures[0],signatures[2]]));
    const receipt=await (await c.settleSigned(...args,signatures)).wait();
    assert.equal(receipt.status,1);assert.deepEqual(await getOwners(),[owners[2],owners[0],owners[1]]);
    assert.ok(receipt.logs.some(log=>{const e=c.interface.parseLog(log);return e.name==='Settled'&&e.args[1].length===3;}));
    const {validatePublicReceipts}=require('../public/public-proof.js');
    const addr=await c.getAddress(),failed=await provider.getTransactionReceipt(rejected.hash);
    const verify=success=>validatePublicReceipts(addr,c.interface,success,failed,rejected);
    assert.deepEqual(verify(receipt).map(t=>t.to),[owners[2],owners[0],owners[1]]);
    const delegated={status:1,to:await relay.getAddress(),logs:receipt.logs};
    assert.deepEqual(verify(delegated),verify(receipt));
    const eventLogs=receipt.logs.filter(log=>c.interface.parseLog(log).name!=='Transfer');
    assert.throws(()=>verify({...delegated,logs:eventLogs}),/matching transfers/);
    assert.throws(()=>verify({...delegated,logs:receipt.logs.map(log=>({topics:log.topics,data:log.data,address:owners[0]}))}),/matching transfers/);
    assert.throws(()=>validatePublicReceipts(addr,c.interface,delegated,{status:0,to:owners[0]},rejected),/directly/);
    await assert.rejects(c.settleSigned.staticCall(...args,signatures));
  }finally{await rpc.disconnect();}
});


test('all five protection checks observe mined rejections and preserve the tested inventory',async()=>{
  const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
  const M=require('../public/model.js'),nodes=new Map(),seen=[];
  const node=id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id);};
  const context=vm.createContext({ethers,Intake:require("../public/intake.js"),Ganache:ganache,fetch:async()=>({ok:true,json:async()=>artifact}),M,$:node,
    h:String,Batch:{receiptHTML:r=>r.reason},
    Desk:{diff:(before,after,ids)=>{assert.deepEqual(before,after);return ids.join(',');},notify:r=>seen.push(r)}
  });
  for(const file of ['chain.js','exchange.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../public',file),'utf8'),context);
  const checks={withdraw:'PROPOSAL_WITHDRAWN',lock:'CLAIM_LOCKED_FOR_SHIPPING',conflict:'STALE_REVISION',organizer:'UNAUTHORIZED_NO_OWNER_SIGNATURE',expiry:'PROPOSAL_EXPIRED'};
  for(const [name,reason] of Object.entries(checks)){
    await vm.runInContext('Exchange.probe('+JSON.stringify(name)+')',context);
    const receipt=seen.at(-1);assert.equal(receipt.reason,reason);assert.equal(receipt.status,'Reverted');
    assert.match(receipt.hash,/^0x[a-f0-9]{64}$/i);
    assert.ok(node('probeResult').innerHTML.includes('0 of 3 owners changed'));
  }
});

test('duplicate editions remain individually identifiable and independent loops can settle in either order',async()=>{
  const fs=require('node:fs'),vm=require('node:vm'),intake=require('../public/intake.js');
  const ctx=vm.createContext({ethers,Intake:intake,Ganache:ganache,fetch:async()=>({ok:true,json:async()=>artifact})});
  vm.runInContext(fs.readFileSync(require.resolve('../public/chain.js'),'utf8'),ctx);
  const refs=[...intake.classic];refs[5]=refs[1];ctx.refs=refs;
  const chain=await vm.runInContext("BiasChain.prepare('evm',refs)",ctx);
  try {
    const model=require('../public/model.js'),before=await chain.snapshot();
    assert.equal(before[1].refId,before[5].refId);
    assert.deepEqual(Array.from(before,c=>c.refId),refs);
    const plan=ids=>model.proposal(before,ids,chain.proposalTime(model.now()),chain.cutoff());
    const a=plan([1,2,3]),b=plan([4,5]);
    await chain.collectSignature(a,0);
    for(const holder of [3,4])await chain.collectSignature(b,holder);
    await chain.signedSettlement(b);
    assert.deepEqual(Array.from(chain.signedHolders(a)),[0]);
    for(const holder of [1,2])await chain.collectSignature(a,holder);
    await chain.signedSettlement(a);
    const after=await chain.snapshot();
    assert.deepEqual(Array.from(after,c=>c.owner),[2,0,1,4,3,5]);
    assert.deepEqual(Array.from(after,c=>c.refId),refs);
  }finally{await chain.raw.disconnect();}
});
