'use strict';
function validatePublicReceipts(address,iface,success,failure,failedTx){
  const target=address.toLowerCase();
  if(!success||!failure||!failedTx)throw Error('A public transaction or receipt is not available yet. Check again shortly.');
  if(success.status!==1||failure.status!==0)throw Error('Expected one confirmed settlement and one reverted transaction.');
  if(failure.to?.toLowerCase()!==target||failedTx.to?.toLowerCase()!==target)throw Error('The rejected transaction must call the selected contract directly.');
  const failedCall=iface.parseTransaction({data:failedTx.data});
  if(!['settle','settleSigned'].includes(failedCall?.name)||failedCall.args[0].length!==3)throw Error('The rejected call must attempt a three-claim settlement.');

  // A wallet can route the successful call through a delegation manager.
  // Its settlement is identified by the emitting contract and its three transfers.
  let moves=[];
  for(const log of success.logs){
    if(log.address.toLowerCase()!==target)continue;
    const event=iface.parseLog(log);
    if(event?.name==='Transfer')moves.push(event.args);
    if(event?.name!=='Settled')continue;
    const ids=event.args[1],cycle=moves.slice(-3);
    if(ids.length===3&&new Set(ids.map(String)).size===3&&cycle.length===3&&
      new Set(cycle.map(m=>m.from)).size===3&&cycle.every((m,i)=>m.tokenId===ids[i]&&m.to===cycle[(i+2)%3].from))
      return cycle.map(m=>({id:String(m.tokenId),from:m.from,to:m.to}));
    moves=[];
  }
  throw Error('The selected contract did not emit a three-claim settlement with matching transfers.');
}
if(typeof module!=='undefined'&&module.exports)module.exports={validatePublicReceipts};
const PublicProof=(()=>{
  const explorer='https://sepolia.basescan.org/',fields=['proofAddr','proofYes','proofNo'];
  let verified=null,working=false;
  const read=()=>fields.map(k=>$(k).value.trim());
  const fill=values=>fields.forEach((k,i)=>$(k).value=values[i]||'');
  async function assets(){
    if(!window.ethers)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='ethers.js';s.onload=ok;s.onerror=no;document.head.append(s);});
    return (await fetch('contract.json')).json();
  }
  async function verify(input,provider=null){
    verified=null;$('attachProof').disabled=true;$('copyProof').disabled=true;$('proofRecords').textContent='Checking public evidence…';
    const artifact=await assets(),[addr,yes,no]=input;
    if(!ethers.isAddress(addr)||![yes,no].every(x=>/^0x[0-9a-f]{64}$/i.test(x))||yes.toLowerCase()===no.toLowerCase())throw Error('Enter the contract address and two distinct transaction hashes.');
    const rpc=provider||new ethers.JsonRpcProvider('https://sepolia.base.org',84532,{staticNetwork:true});
    try{
      if(BigInt(await rpc.send('eth_chainId',[]))!==84532n)throw Error('Expected Base Sepolia.');
      const code=await rpc.getCode(addr),digest=ethers.sha256(code);
      if(code.toLowerCase()!==artifact.runtime.toLowerCase()&&!['0xc537eef01140a91631435a241d6b96fb0068c5ff576dbc63e43ebd19c27f1b72','0x717f951cb241ae0a4af0815758b8aa87f1ef9bcdc8b6a6887d2426f377348a2f','0xa93321dc8c0fa4100552ae1965c78448ed0a8ea7192aaf4fb66984cef56ab371','0xc27b210158d54bb4890baa7714939b99ec63ec09f10b9c3d4730817010aaa7e7'].includes(digest))throw Error('Unrecognized BiasLoop bytecode.');
      const [a,b,tx]=await Promise.all([rpc.getTransactionReceipt(yes),rpc.getTransactionReceipt(no),rpc.getTransaction(no)]);
      const transfers=validatePublicReceipts(addr,new ethers.Interface(artifact.abi),a,b,tx);
      const rows=[['Contract','address/'+addr],['Settled · three claims','tx/'+yes],['Reverted · zero transfers','tx/'+no]];
      const addressLink=account=>'<a target="_blank" rel="noreferrer" aria-label="Inspect address '+account+'" href="'+explorer+'address/'+account+'">'+account.slice(0,6)+'…'+account.slice(-4)+'</a>';
      $('proofRecords').innerHTML='<p>Verified on chain 84532.</p><div class="evidence-links">'+rows.map(([t,u])=>'<div><strong>'+t+'</strong><a rel="noreferrer" target="_blank" href="'+explorer+u+'">'+u.split('/')[1]+' ↗</a></div>').join('')+'</div>'+
        '<table class="transfer-receipt"><caption>Change of holder in the successful transaction · block '+a.blockNumber+'</caption><thead><tr><th scope="col">Claim</th><th scope="col">From</th><th scope="col">To</th></tr></thead><tbody>'+
        transfers.map(t=>'<tr><th scope="row">#'+t.id.padStart(3,'0')+'</th><td>'+addressLink(t.from)+'</td><td>'+addressLink(t.to)+'</td></tr>').join('')+'</tbody></table>';
      verified=input;$('attachProof').disabled=false;$('copyProof').disabled=false;
      try{localStorage.setItem('biasloop.public.evidence',JSON.stringify(input));}catch{}
    }finally{if(!provider)rpc.destroy();}
  }
  async function publish(){
    if(!window.ethereum)throw Error('Open this page with a Base Sepolia wallet.');
    const artifact=await assets(),raw=window.ethereum;await raw.request({method:'eth_requestAccounts'});
    if(BigInt(await raw.request({method:'eth_chainId'}))!==84532n)throw Error('Switch your wallet to Base Sepolia (84532), then resume.');
    const rpc=new ethers.BrowserProvider(raw),signer=await rpc.getSigner(),owner=await signer.getAddress();
    const state=JSON.parse(localStorage.getItem('biasloop.public.run')||'null')||{owner};
    if(state.owner!==owner)throw Error('Resume with the same deployment wallet.');
    const save=()=>localStorage.setItem('biasloop.public.run',JSON.stringify(state)),msg=s=>$('proofWork').textContent=s;
    async function stage(k,status,fn){
      if(BigInt(await raw.request({method:'eth_chainId'}))!==84532n)throw Error('Return to Base Sepolia to continue.');
      const accounts=await raw.request({method:'eth_accounts'});if(accounts[0]?.toLowerCase()!==owner.toLowerCase())throw Error('Return to the original signing wallet.');
      if(!state[k]){const tx=await fn();state[k]=tx.hash;save();}
      const r=await rpc.waitForTransaction(state[k],1,180000);
      if(!r)throw Error('Pending transaction. Resume to check its receipt.');
      if(r.status!==status){delete state[k];save();throw Error('Unexpected outcome. Check the explorer before retrying.');}
      return r;
    }
    msg('1 of 4 · Confirm deployment in your wallet.');
    const deployed=await stage('deployment',1,async()=>{const c=await new ethers.ContractFactory(artifact.abi,artifact.bytecode,signer).deploy({chainId:84532});return c.deploymentTransaction();});
    const addr=deployed.contractAddress,c=new ethers.Contract(addr,artifact.abi,signer);
    const deployedCode=await rpc.getCode(addr);
    if(deployedCode.toLowerCase()!==artifact.runtime.toLowerCase() && ethers.sha256(deployedCode)!=='0x717f951cb241ae0a4af0815758b8aa87f1ef9bcdc8b6a6887d2426f377348a2f')throw Error('Deployed bytecode mismatch.');
    if(!state.fans){
      const fans=Array.from({length:3},()=>ethers.Wallet.createRandom()),block=await rpc.getBlock('latest');
      state.deadline=block.timestamp+86000;state.fans=fans.map(f=>f.address);
      const domain={name:'BiasLoop',version:'1',chainId:84532,verifyingContract:addr},types={ApproveSwap:[{name:'proposal',type:'bytes32'}]};
      const proposal=await c.proposalKey([1,2,3],[1,1,1],state.deadline);
      state.signatures=await Promise.all(fans.map(f=>f.signTypedData(domain,types,{proposal})));save();
    }
    const args=[[1,2,3],[1,1,1],state.deadline];
    msg('2 of 4 · Issue three fictional claims to separate demo signers.');
    const ids=[1,2,3].map(id=>Shelf.referenceFor(id)?.c.id);
    if(ids.some(id=>!id))throw Error('Wait for the catalog and resume.');
    await stage('issued',1,()=>c.openMemberBatch(state.fans,ids,{chainId:84532}));
    msg('3 of 4 · This test transaction is expected to fail because approvals are missing. It uses test ETH gas.');
    await stage('failed',0,()=>c.settle(...args,{gasLimit:350000,chainId:84532}));
    msg('4 of 4 · Relay three signed approvals and settle all three claims.');
    await stage('success',1,()=>c.settleSigned(...args,state.signatures,{chainId:84532}));
    fill([addr,state.success,state.failed]);await verify(read(),rpc);msg('Public evidence verified. Copy your proof link.');
  }
  async function run(fn){if(working)return;working=true;$('makeProof').disabled=$('verifyProof').disabled=true;try{await fn();}catch(e){$('proofWork').textContent=e.shortMessage||e.message||'Unable to verify.';if($('proofRecords').textContent==='Checking public evidence…')$('proofRecords').textContent='Public evidence could not be verified.';}finally{working=false;$('makeProof').disabled=$('verifyProof').disabled=false;}}
  async function init(){
    $('makeProof').onclick=()=>run(publish);$('verifyProof').onclick=()=>run(()=>verify(read()));
    $('copyProof').onclick=()=>run(async()=>{if(!verified)return;const u=new URL(location.href);u.search='';['proof','ok','failed'].forEach((k,i)=>u.searchParams.set(k,verified[i]));u.hash='network';await navigator.clipboard.writeText(u.href);$('proofWork').textContent='Public evidence link copied.';});
    let published;
    try { published=await (await fetch('base-proof.json')).json(); } catch {}
    if(Array.isArray(published) && /^0x[0-9a-f]{40}$/i.test(published[0]) &&
       published.length===3 && published.slice(1).every(v=>/^0x[0-9a-f]{64}$/i.test(v))) {
      const links=published.map((id,i)=>'<a href="'+explorer+(i?'tx/':'address/')+id+'" target="_blank" rel="noreferrer">'+['Contract','Successful settlement','Rejected settlement'][i]+'</a>');
      $('proofFallback').innerHTML='<details><summary>Published explorer links</summary><p>'+links.join(' · ')+'</p><small>These saved links remain available while live verification is pending or unavailable.</small></details>';
    }
    let values;if(q.has('proof'))values=['proof','ok','failed'].map(k=>q.get(k));else try{values=JSON.parse(localStorage.getItem('biasloop.public.evidence'))||published;}catch{}
    if(values?.length===3&&values.every(Boolean)){fill(values);await run(()=>verify(values));}
    else $('proofRecords').textContent='Public settlement evidence is pending. Browser EVM receipts belong to this session.';
  }
  return {init,verifiedAddress:()=>verified?.[0]};
})();
