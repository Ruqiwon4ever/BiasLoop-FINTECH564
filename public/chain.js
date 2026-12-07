/* Wallet keys remain inside the selected provider. The classroom chain is ephemeral. */
(function(root){
  const load = src=>new Promise((ok,fail)=>{
    const s=document.createElement('script');s.src=src;s.onload=ok;
    s.onerror=()=>{s.remove();fail(Error('Chain assets are available after npm run build. The local walkthrough is ready.'));};
    document.head.append(s);
  });
  async function prepare(mode){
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
    let contract, origin=[], issuer;
    async function attach(address){
      const code=await provider.getCode(address);
      if(code.toLowerCase()!==artifact.runtime.toLowerCase()) throw Error('This address does not contain this exact BiasLoop contract.');
      contract=new ethers.Contract(address,artifact.abi,actor);
      issuer=await contract.issuer();
      origin=(await contract.opened())?await Promise.all(Array.from({length:6},(_,i)=>contract.originalHolders(i))):[];
    }
    async function deploy(){
      const factory=new ethers.ContractFactory(artifact.abi,artifact.bytecode,actor);
      const c=await factory.deploy();await c.waitForDeployment();
      const addr=await c.getAddress();await attach(addr);return addr;
    }
    async function open(holders){
      if(holders.length!==6 || holders.some(a=>!ethers.isAddress(a)||a.toLowerCase()===ethers.ZeroAddress) || new Set(holders.map(x=>x.toLowerCase())).size!==6) throw Error('Enter six distinct, nonzero test wallet addresses.');
      const receipt=await (await contract.openBatch(holders)).wait();
      await attach(await contract.getAddress());return receipt.hash;
    }
    if(mode==='evm'){
      const signers=await provider.listAccounts();
      await deploy();await open(await Promise.all(signers.slice(1,7).map(s=>s.getAddress())));
    }
    const index=a=>origin.findIndex(x=>x.toLowerCase()===a.toLowerCase());
    async function snapshot(){
      if(!contract || !origin.length) return [];
      return Promise.all(Array.from({length:6},async(_,i)=>{
        const id=i+1, [owner,rev,status]=await Promise.all([contract.ownerOf(id),contract.revision(id),contract.status(id)]);
        return {id,owner:index(owner),rev:Number(rev),status:Number(status)};
      }));
    }
    async function approveList(p,cards){
      const k=await contract.proposalKey(p.ids,p.versions,p.deadline);
      const holders=p.ids.map(id=>cards.find(c=>c.id===id).owner);
      const flags=await Promise.all(holders.map(i=>contract.approvedLoop(k,origin[i])));
      return holders.filter((_,i)=>flags[i]);
    }
    async function send(action,role,arg){
      if(mode==='base' && BigInt(await raw.request({method:'eth_chainId'}))!==84532n) throw Error('Reconnect to Base Sepolia.');
      let signer=actor;
      if(mode==='evm') signer=await provider.getSigner(role===6?issuer:origin[role]);
      const api=contract.connect(signer);
      const tx=['settle','consent'].includes(action)?await api[action](arg.ids,arg.versions,arg.deadline):await api[action](arg);
      return (await tx.wait()).hash;
    }
    return {deploy,attach,open,snapshot,approveList,send,who,raw,mode,
      holder:()=>index(who),isIssuer:()=>issuer?.toLowerCase()===who.toLowerCase(),
      address:async()=>contract?contract.getAddress():'',initialized:()=>origin.length===6};
  }
  root.BiasChain={prepare};
})(globalThis);
