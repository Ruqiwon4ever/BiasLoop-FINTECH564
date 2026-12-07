'use strict';
const Desk=(()=>{
  let matchSize=3, dismissal, pending;
  const tag=id=>'#'+String(id).padStart(3,'0');
  function items(){try{return Batch.closed()?[]:M.current(cards,active);}catch{return [];}}
  function pair(list,index){
    return '<div class="decision-pair">'+[list[index],list[(index+1)%list.length]].map((item,i)=>{
      const ref=Shelf.referenceFor(item.id);
      return '<figure><figcaption>'+ (i?'You receive':'You give')+'</figcaption>'+(ref?Shelf.front(ref.m,ref.c,true)+'<b>'+h(ref.m.name)+' · '+h(ref.c.album)+'</b>'+Batch.releaseFields(ref.c):'Edition loading')+'<small>Claim '+tag(item.id)+' · revision '+item.rev+'</small></figure>';
    }).join('')+'</div>';
  }
  function triangle(flow,path){
    return '<figure class="transfer-map" aria-label="'+h(path)+'"><svg viewBox="0 0 300 160" aria-hidden="true"><path d="M175 28l65 69m-12-3 12 3-3-12 M220 130H85m10-6-10 6 10 6 M58 99l65-70m-1 12 1-12-12 3"/></svg>'+flow.map((c,i)=>{
      const ref=Shelf.referenceFor(c.id);
      return '<div class="node node-'+i+'">'+(ref?Shelf.front(ref.m,ref.c):'')+'<b>'+h(roles[c.owner])+' · '+tag(c.id)+'</b></div>';
    }).join('')+'</figure>';
  }
  function diff(a,b,ids){return ids.map(id=>{const x=a.find(c=>c.id===id),y=b.find(c=>c.id===id);return x&&y?tag(id)+' '+roles[x.owner]+' → '+roles[y.owner]+(x.rev!==y.rev?' (r'+x.rev+' → r'+y.rev+')':''):'';}).filter(Boolean).join(' · ');}
  function notify(r){
    $('resultText').innerHTML='<small>'+h(r.scope||({evm:'Browser EVM',base:'Base Sepolia',local:'Walkthrough'}[mode]))+'</small><ol class="receipt-list">'+Batch.receiptHTML(r)+'</ol>';
    $('liveResult').hidden=false;clearTimeout(dismissal);dismissal=setTimeout(()=>$('liveResult').hidden=true,12000);
  }
  function render(){
    const list=items(),i=list.findIndex(c=>c.owner===role);
    $('roleBar').innerHTML=roles.map((name,j)=>{
      if(!canBe(j))return '';
      const mine=cards.filter(c=>c.owner===j),waiting=j===6?cards.filter(c=>c.status===2).length:Number(list.some(c=>c.owner===j)&&!votes.includes(j));
      return '<button data-role="'+j+'" aria-pressed="'+(role===j)+'" aria-label="'+h(name)+(waiting?', '+waiting+' pending':'')+'">'+h(name)+(mine.length?' <small>'+mine.map(c=>tag(c.id)).join(', ')+'</small>':'')+(waiting?' <span class="count">'+waiting+'</span>':'')+'</button>';
    }).join('');
    if(i>=0){
      const signed=votes.includes(role);
      $('boxProposal').innerHTML='<div class="desk-status"><strong>'+votes.length+'/'+list.length+' signed</strong><progress max="'+list.length+'" value="'+votes.length+'"></progress><span data-timer="'+active.deadline+'"></span></div>'+pair(list,i)+'<div class="actions">'+button(signed?'You approved':'Confirm this swap','consent','',signed,'primary')+button('Withdraw approval','withdraw',list[i].id,!signed)+button('Settle all transfers','settle','',votes.length!==list.length,'primary')+'</div><p class="minor">Pending proposals expire within 24 hours or at the batch cutoff. You keep your current card unless every holder approves and the loop settles. You can withdraw before settlement.</p>';
    }
    $('exchangeLoop').innerHTML=list.length===3?Batch.loopSummary(list):'';
    $('issuedTitle').textContent=role===6?'Locked claims awaiting dispatch':mode==='local'?'My simulated warehouse claims':'My issued on-chain claims';
    $('boxCutoff').innerHTML=Batch.cutoff()?'Warehouse batch · '+(Batch.closed()?'swap window closed':'time to swap cutoff <b data-timer="'+Batch.cutoff()+'"></b>'):'';
    const b=role>=0&&role<6?Shelf.binder():{want:[],own:[]};
    $('mySaved').innerHTML=['want','own'].map(k=>'<details><summary>'+ (k==='want'?'Wanted':'Marked owned')+' · '+b[k].length+'</summary><div class="saved-list">'+b[k].map(id=>{const r=Shelf.byId(id);return r?'<button data-box-ref="'+h(id)+'">'+Shelf.front(r.m,r.c)+h(r.m.name)+' · '+h(r.c.album)+'</button>':'';}).join('')+'</div></details>').join('');
    chart();Batch.tick();
  }
  function chart(){
    const sample=M.fresh(),res=M.matches(sample.cards,M.defaults,matchSize),used=new Set(res.rings.flat());
    $('compareControls').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.size)===matchSize)));
    $('compareChart').innerHTML='<strong>'+res.count+'/6 collectors matched</strong><div class="match-dots">'+sample.cards.map(c=>'<span class="'+(used.has(c.id)?'matched':'')+'">'+h(roles[c.owner])+'</span>').join('')+'</div><p>'+res.rings.map(r=>r.map(n=>roles[n-1]).concat(roles[r[0]-1]).reverse().join(' → ')).join(' &nbsp; / &nbsp; ')+' · Fran wants an unissued edition.</p>';
  }
  function terms(){return mode==='evm'?'Your EIP-712 signature is free. A demo relayer pays the browser-chain gas. Cost to you: $0.00.':mode==='base'?'Your connected wallet submits the approval and shows the test ETH network fee.':'This walkthrough records a simulated approval on this device.';}
  function confirm(cmd,id){
    const list=items(),i=list.findIndex(c=>c.owner===role),c=cards.find(x=>x.id===id);
    if(cmd==='consent'&&(i<0||votes.includes(role))||cmd==='claim'&&(!c||c.owner!==role||c.status!==1))return;
    pending={cmd,id,role,mode,chain,rev:c?.rev,key:active&&M.key(active)};
    $('decisionTitle').textContent=cmd==='consent'?'Confirm your exchange':'Review shipping lock';
    $('decisionBody').innerHTML=cmd==='consent'?pair(list,i)+'<p>'+terms()+'</p><details><summary>Signature and execution details</summary><p>Approval binds the exact claims, revisions, contract, chain and deadline. Public account abstraction and paymaster sponsorship are planned.</p></details><div class="actions"><button data-dismiss>Cancel</button><button class="primary" data-commit>Confirm as '+h(roles[role])+'</button></div>':'<p>Claim '+tag(id)+' will be permanently locked against further transfers. Only the warehouse can mark it dispatched. This demo uses a fictional delivery destination.</p><div class="actions"><button data-dismiss>Keep swappable</button><button data-shipping-next class="primary">Continue to delivery details</button></div>';
    $('decisionDialog').showModal();
  }
  async function shippingDraft(p,destination){
    const key=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']),iv=crypto.getRandomValues(new Uint8Array(12));
    const cipher=await crypto.subtle.encrypt({name:'AES-GCM',iv},key,new TextEncoder().encode(destination));
    const db=await new Promise((ok,no)=>{const req=indexedDB.open('BiasLoopMockDispatch',1);req.onupgradeneeded=()=>req.result.createObjectStore('envelopes');req.onsuccess=()=>ok(req.result);req.onerror=()=>no(req.error);});
    const index=(p.chain?.loaded()||'walkthrough')+'/'+p.id+'/'+p.rev;
    async function store(remove){await new Promise((ok,no)=>{const t=db.transaction('envelopes','readwrite');if(remove)t.objectStore('envelopes').delete(index);else t.objectStore('envelopes').put({cipher,key,iv},index);t.oncomplete=ok;t.onerror=()=>no(t.error);t.onabort=()=>no(t.error);});}
    await store(false);return {rollback:()=>store(true),close:()=>db.close()};
  }
  async function commit(p,destination){
    await sync();
    if(p.role!==role||p.mode!==mode||p.chain!==chain)throw Error('The active role or network changed. Review again.');
    if(p.cmd==='consent'){
      if(!active||p.key!==M.key(active)||!items().some(c=>c.owner===role)||votes.includes(role))throw Error('The proposal changed. Review the latest terms.');
      await action('consent',active);return;
    }
    const c=cards.find(v=>v.id===p.id);
    if(!c||c.owner!==role||c.rev!==p.rev||c.status!==1)throw Error('This claim has changed.');
    const draft=await shippingDraft(p,destination);
    try{await action('claim',p.id);}catch(e){await draft.rollback();throw e;}finally{draft.close();}
  }
  async function probe(kind){
    const result=$('probeResult');result.textContent='Opening an isolated Browser EVM and collecting three signed approvals…';
    const lab=await BiasChain.prepare('evm');
    try{
      const start=await lab.snapshot(),p=M.proposal(start,[1,2,3],M.now(),lab.cutoff());
      for(const person of [0,1,2])await lab.send('consent',person,p);
      await lab.send(kind==='withdraw'?'withdraw':'claim',2,3);
      const pre=await lab.snapshot();
      async function rejected(cmd,arg){
        let reason='',hash='';
        if(cmd==='settle'){try{await lab.checkSettlement(arg);}catch(e){reason=e.reason||e.shortMessage||e.message;}}
        try{await lab.send(cmd,cmd==='claim'?2:0,arg,true);}catch(e){if(e.receipt?.status===0)hash=e.receipt.hash;else throw e;}
        if(!hash)throw Error('Expected rejection was not observed.');
        const after=await lab.snapshot();
        if(JSON.stringify(pre)!==JSON.stringify(after))throw Error('Inventory changed during the rejected call.');
        const r={scope:'Isolated browser EVM',network:'evm',label:cmd==='settle'?'Rejected settlement':'Rejected repeat shipping lock',method:cmd,reason:reason||'Claim already locked',diff:diff(pre,after,p.ids),hash,status:'Reverted',who:[]};
        notify(r);return Batch.receiptHTML(r);
      }
      const rows=[await rejected('settle',p)];
      if(kind==='lock')rows.push(await rejected('claim',3));
      result.innerHTML='<h4>Contract rejected the request</h4><p>All three owners retained their cards. Your active batch is separate.</p><ol class="receipt-list">'+rows.join('')+'</ol>';
    }catch(e){result.textContent='Test could not complete: '+(e.shortMessage||e.message);throw e;}finally{await lab.raw.disconnect?.();}
  }
  function money(){
    const cost=$('swapcost').valueAsNumber,value=$('bookvalue').valueAsNumber,price=+$('singlePrice').value;
    $('singleOut').textContent=price.toLocaleString();$('bookslider').value=String(value||0);
    $('singleNet').textContent=Number.isFinite(cost)&&cost>=0?'Buying this exact secondhand card instead of swapping would cost ₩'+Math.abs(price-cost).toLocaleString('en-US')+(price>=cost?' more.':' less.'):'Enter a nonnegative swap cost.';
    const n=$('saleCount').valueAsNumber;if(!Number.isInteger(n)||n<0){$('unitResult').textContent='Enter a nonnegative number of completed swaps.';return;}
    const sponsor=Number($('sponsor').value),revenue=n*4.5+sponsor,costs=n*1.7,margin=revenue-costs;
    const usd=n=>'$'+n.toLocaleString('en-US',{maximumFractionDigits:2});
    $('unitResult').innerHTML='<p>'+usd(n*4.5)+' fan fees + '+usd(sponsor)+' sponsor − '+usd(costs)+' variable cost</p><strong>'+usd(margin)+' contribution per event</strong><p>'+ (margin>0?Math.ceil(650/margin)+' similar event(s) cover $650 fixed cost.':'Fixed costs cannot be covered at this volume.')+'</p>';
  }
  function init(){
    try{$('quickGuide').hidden=sessionStorage.getItem('biasloop.guide')==='closed';}catch{}
    $('hideGuide').onclick=()=>{$('quickGuide').hidden=true;try{sessionStorage.setItem('biasloop.guide','closed');}catch{}};
    $('closeResult').onclick=()=>$('liveResult').hidden=true;
    $('closeDecision').onclick=()=>$('decisionDialog').close();
    $('decisionDialog').onclose=()=>{pending=null;};
    document.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-dismiss'))$('decisionDialog').close();
      if(b.hasAttribute('data-show-guards')){goTo('exchange');setTimeout(()=>$('guardrails').scrollIntoView({block:'center'}),50);}
      if(b.dataset.size){matchSize=+b.dataset.size;chart();}
      if(b.dataset.boxRef)Shelf.openRef(b.dataset.boxRef);
      if(b.hasAttribute('data-active-tour')&&!busy){if(mode==='evm'&&cards.length===6&&!Batch.closed())goTo('exchange');else task(async()=>{await network('evm');goTo('exchange');});}
      if(b.dataset.role&&!busy&&canBe(+b.dataset.role)){$('stockRole').value=b.dataset.role;$('stockRole').dispatchEvent(new Event('change'));}
      if(b.dataset.probe&&!busy)task(()=>probe(b.dataset.probe));
      if(b.hasAttribute('data-shipping-next')&&pending){
        $('decisionTitle').textContent='Choose a demo delivery address';
        $('decisionBody').innerHTML='<label>Fictional fulfillment destination<select id="mockDestination"><option>Demo Collector · 101 Sample Lane · Demo City</option><option>Demo Pickup · 202 Studio Road · Demo City</option></select></label><p>The sample address is encrypted on this device. Only the claim ID goes on-chain. A production warehouse would need its own authenticated delivery service.</p><div class="actions"><button data-dismiss>Cancel</button><button class="primary" data-commit>Lock for shipping</button></div>';
      }
      if(b.hasAttribute('data-commit')&&pending&&!busy){const p=pending,d=$('mockDestination')?.value;$('decisionDialog').close();task(()=>commit(p,d));}
    });
    for(const id of ['swapcost','bookvalue','singlePrice','saleCount','sponsor'])$(id).addEventListener('input',money);
    $('bookslider').oninput=()=>{$('bookvalue').value=$('bookslider').value;economics();money();};money();PublicProof.init();
  }
  return {init,render,triangle,diff,notify,confirm};
})();
