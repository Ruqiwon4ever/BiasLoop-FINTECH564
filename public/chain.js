/* Wallet keys remain inside the selected provider. The classroom chain is ephemeral. */
(function(root){
  const load = src=>new Promise((ok,fail)=>{
    const s=document.createElement('script');s.src=src;s.onload=ok;
    s.onerror=()=>{s.remove();fail(Error('Chain assets are available after npm run build. The local walkthrough is ready.'));};
    document.head.append(s);
  });
  async function prepare(mode, editions=null){
    if(!root.ethers) await load('ethers.js');
    const response=await fetch('contract.json');
    if(!response.ok) throw Error('Compiled contract is missing. Run the project build.');
    const artifact=await response.json();
    let raw;
    if(mode==='evm'){
      if(!root.Ganache) await load('ganache.js');
      raw=root.Ganache.provider({logging:{quiet:true},wallet:{totalAccounts:7},chain:{chainId:1337,hardfork:'shanghai'}});
    }else{
      raw=root.ethereum;
      if(!raw) throw Error('Open this site in a browser with an Ethereum wallet.');
      await raw.request({method:'eth_requestAccounts'});
      if(BigInt(await raw.request({method:'eth_chainId'}))!==84532n) throw Error('Switch your wallet to Base Sepolia (84532), then reconnect.');
    }
    const provider=new ethers.BrowserProvider(raw);provider.pollingInterval=250;
    const actor=await provider.getSigner(), who=await actor.getAddress();
    let contract, origin=[], issuer, cutoff=0, ids=[], legacy=false, loadedAddress='';
    const startup=[];
    const packets=new Map();
    let latestBlockTime=0, supportsInventory=false;
    function proposalTime(wallTime){
      return Math.min(wallTime,latestBlockTime);
    }
    const packetKey=p=>JSON.stringify([p.ids,p.versions,p.deadline]);
    const signedHolders=p=>[...(packets.get(packetKey(p))?.keys()||[])];
    async function collectSignature(p,role){
      const args=[p.ids,p.versions,p.deadline], key=packetKey(p);
      if(mode!=='evm')throw Error('Off-chain classroom signing requires Browser EVM.');
      const signer=origin[role],domain={name:'BiasLoop',version:'1',chainId:1337,verifyingContract:loadedAddress};
      const types={ApproveSwap:[{name:'proposal',type:'bytes32'}]};
      const value={proposal:await contract.proposalKey(...args)};
      const signature=await raw.request({method:'eth_signTypedData_v4',params:[signer,ethers.TypedDataEncoder.getPayload(domain,types,value)]});
      await contract.consentBySig.staticCall(...args,signature);
      let packet=packets.get(key);
      if(!packet){packet=new Map();packets.set(key,packet);}
      packet.set(role,signature);
    }
    async function signedSettlement(p,preview=false){
      const key=packetKey(p), packet=packets.get(key);
      if(!packet || packet.size!==p.ids.length)throw Error('Waiting for all holders to sign. No transfer has been submitted.');
      const args=[p.ids,p.versions,p.deadline,[...packet.values()]];
      if(preview)return contract.settleSigned.staticCall(...args);
      const receipt=await (await contract.settleSigned(...args)).wait();
      packets.delete(key);
      return receipt.hash;
    }
    async function finalizedLock(item){
      const block=await provider.getBlock('finalized');
      if(!block)return false;
      const at={blockTag:block.number};
      const [state,owner,rev]=await Promise.all([contract.status(item.id,at),contract.ownerOf(item.id,at),contract.revision(item.id,at)]);
      return Number(state)===2 && Number(rev)===item.rev && owner.toLowerCase()===origin[item.owner].toLowerCase();
    }
    async function attach(address){
      const code=await provider.getCode(address);
      const oldRuntime=ethers.sha256(code)==='0xc27b210158d54bb4890baa7714939b99ec63ec09f10b9c3d4730817010aaa7e7';
      const priorBatch=['0xc537eef01140a91631435a241d6b96fb0068c5ff576dbc63e43ebd19c27f1b72','0x717f951cb241ae0a4af0815758b8aa87f1ef9bcdc8b6a6887d2426f377348a2f','0xa93321dc8c0fa4100552ae1965c78448ed0a8ea7192aaf4fb66984cef56ab371'].includes(ethers.sha256(code));
      if(!oldRuntime && !priorBatch && code.toLowerCase()!==artifact.runtime.toLowerCase())throw Error('No matching BiasLoop contract at this address.');
      const next=new ethers.Contract(address,artifact.abi,actor);
      const [admin,opened]=await Promise.all([next.issuer(),next.opened()]);
      const n=opened?(oldRuntime?6:Number(await next.batchSize())):0;
      const indices=Array.from({length:n},(_,i)=>i);
      const [owners,refs,end]=await Promise.all([
        Promise.all(indices.map(i=>next.originalHolders(i))),
        oldRuntime?[]:Promise.all(indices.map(i=>next.catalogId(i+1))),
        oldRuntime?0:next.swapCutoff()
      ]);
      supportsInventory=!oldRuntime && !priorBatch;contract=next;issuer=admin;origin=owners;ids=refs;cutoff=Number(end);legacy=oldRuntime;loadedAddress=address;
    }
    async function deploy(){
      const factory=new ethers.ContractFactory(artifact.abi,artifact.bytecode,actor);
      const c=await factory.deploy();await c.waitForDeployment();
      const addr=await c.getAddress();await attach(addr);startup.push({label:'Contract deployed',hash:c.deploymentTransaction().hash,status:'Confirmed',who:[]});return addr;
    }
    async function open(holders,refs=Intake.classic){
      if(holders.length!==6 || holders.some(a=>!ethers.isAddress(a)||a.toLowerCase()===ethers.ZeroAddress) || new Set(holders.map(x=>x.toLowerCase())).size!==6) throw Error('Enter six distinct, nonzero test wallet addresses.');
      const tx=supportsInventory?await contract.openInventoryBatch(holders,refs):await contract.openBatch(holders);
      const receipt=await tx.wait();
      await attach(await contract.getAddress());return receipt.hash;
    }
    if(mode==='evm'){
      const signers=await provider.listAccounts();
      await deploy();
      const owners=await Promise.all(signers.slice(1,editions?.length===3?4:7).map(s=>s.getAddress()));
      let hash;
      if(editions?.length===3){
        hash=(await (await contract.openMemberBatch(owners,editions)).wait()).hash;
        await attach(loadedAddress);
      }else hash=await open(owners,editions || Intake.classic);
      startup.push({label:owners.length+' warehouse demo claims issued',hash,status:'Confirmed',who:owners.map((_,i)=>i)});
    }
    const index=a=>origin.findIndex(x=>x.toLowerCase()===a.toLowerCase());
    async function snapshot(){
      if(!contract || !origin.length) return [];
      const head=await raw.request({method:'eth_getBlockByNumber',params:['latest',false]});
      latestBlockTime=Number(BigInt(head.timestamp));
      return Promise.all(Array.from({length:origin.length},async(_,i)=>{
        const id=i+1, [owner,rev,status]=await Promise.all([contract.ownerOf(id),contract.revision(id),contract.status(id)]);
        return {id,refId:ids[i]||null,owner:index(owner),rev:Number(rev),status:Number(status)};
      }));
    }
    async function approveList(p,cards){
      const k=await contract.proposalKey(p.ids,p.versions,p.deadline);
      const holders=p.ids.map(id=>cards.find(c=>c.id===id).owner);
      const flags=await Promise.all(holders.map(i=>contract.approvedLoop(k,origin[i])));
      return holders.filter((_,i)=>flags[i]);
    }
    async function send(action,role,arg,mineRejection=false){
      if(mode==='base' && BigInt(await raw.request({method:'eth_chainId'}))!==84532n) throw Error('Reconnect to Base Sepolia.');
      let signer=actor;
      if(mode==='evm') signer=await provider.getSigner(role===6?issuer:origin[role]);
      const api=contract.connect(signer);
      if(action==='consent' && mode==='evm'){
        const args=[arg.ids,arg.versions,arg.deadline];
        const domain={name:'BiasLoop',version:'1',chainId:1337,verifyingContract:loadedAddress};
        const types={ApproveSwap:[{name:'proposal',type:'bytes32'}]};
        const value={proposal:await contract.proposalKey(...args)};
        const payload=ethers.TypedDataEncoder.getPayload(domain,types,value);
        const signature=await raw.request({method:'eth_signTypedData_v4',params:[origin[role],payload]});
        return (await (await contract.connect(actor).consentBySig(...args,signature)).wait()).hash;
      }
      const options=mineRejection && mode==='evm'?{gasLimit:700000}:{};
      const tx=['settle','consent'].includes(action)?await api[action](arg.ids,arg.versions,arg.deadline,options):await api[action](arg,options);
      return (await tx.wait()).hash;
    }
    async function checkSettlement(proposal){
      await contract.settle.staticCall(proposal.ids,proposal.versions,proposal.deadline);
    }
    return {deploy,attach,open,snapshot,proposalTime,approveList,send,checkSettlement,collectSignature,signedHolders,signedSettlement,finalizedLock,who,raw,mode,startup,
      ownerAddress:i=>origin[i]||null,loaded:()=>loadedAddress,cutoff:()=>cutoff,legacy:()=>legacy,size:()=>origin.length,
      holder:()=>index(who),isIssuer:()=>issuer?.toLowerCase()===who.toLowerCase(),
      address:async()=>contract?contract.getAddress():'',initialized:()=>origin.length>0};
  }
  root.BiasChain={prepare};
})(globalThis);
