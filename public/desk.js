'use strict';
const Desk=(()=>{
  let dismissal, pending;
  const tag=id=>'#'+String(id).padStart(3,'0');
  function items(){try{return Batch.closed()?[]:M.current(cards,active);}catch{return [];}}
  function pair(list,index){
    return '<div class="decision-pair">'+[list[index],list[(index+1)%list.length]].map((item,i)=>{
      const ref=Shelf.referenceFor(item.id);
      return '<figure><figcaption>'+ (i?'You receive':'You give')+'</figcaption>'+(ref?Shelf.front(ref.m,ref.c,true)+'<small class="photo-note">Edition reference photo</small><b>'+h(ref.m.name)+' · '+h(ref.c.album)+'</b>'+Batch.releaseFields(ref.c)+Intake.fields(item):'Edition loading')+'<small>Claim '+tag(item.id)+' · revision '+item.rev+'</small></figure>';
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
    if(r.value)$('resultText').insertAdjacentHTML('beforeend','<a href="#my-box">Go to MY BOX to lock for shipping →</a>');
    $('liveResult').hidden=false;clearTimeout(dismissal);dismissal=setTimeout(()=>$('liveResult').hidden=true,12000);
  }
  function render(){
    const list=items(),i=list.findIndex(c=>c.owner===role);
    $('roleBar').innerHTML=roles.map((name,j)=>{
      if(!canBe(j))return '';
      const mine=cards.filter(c=>c.owner===j),waiting=j===6?cards.filter(c=>c.status===2).length:Offers.waiting(j);
      return '<button data-role="'+j+'" aria-pressed="'+(role===j)+'" aria-label="'+h(name)+(waiting?', '+waiting+' pending':'')+'">'+h(name)+(mine.length?' <small>'+mine.map(c=>tag(c.id)).join(', ')+'</small>':'')+(waiting?' <span class="count">'+waiting+'</span>':'')+'</button>';
    }).join('');
    if(i>=0){
      const signed=votes.includes(role);
      $('boxProposal').innerHTML='<div class="desk-status"><strong>'+votes.length+'/'+list.length+' signed</strong><progress max="'+list.length+'" value="'+votes.length+'"></progress><span data-timer="'+active.deadline+'"></span></div>'+pair(list,i)+'<div class="actions">'+button(signed?'You approved':'Confirm this swap','consent','',signed,'primary')+button('Withdraw approval','withdraw',list[i].id,!signed)+button('Settle all transfers','settle','',votes.length!==list.length,'primary')+'</div><p class="minor">Pending proposals expire within 24 hours or at the batch cutoff. You keep your current card unless every holder approves and the loop settles. You can withdraw before settlement.</p>';
    }
    $('boxOtherOffers').innerHTML=Offers.links(role);
    const next=list.find(c=>!votes.includes(c.owner));
    if(mode==='evm'&&i>=0&&votes.includes(role)&&next){
      const handoff='<button class="next-signer" data-role="'+next.owner+'">Review as '+h(roles[next.owner])+' →</button>';
      $('boxProposal').insertAdjacentHTML('beforeend',handoff);
      $('proposal').insertAdjacentHTML('beforeend',handoff);
    }
    $('personalDecision').innerHTML=i<0?'<p>No offer is selected for this collector. Choose a loop below or update your wishlist.</p>':
      '<div class="desk-status"><strong>'+votes.length+'/'+list.length+' signed</strong><span data-timer="'+active.deadline+'"></span></div>'+
      pair(list,i)+'<div class="actions">'+button(votes.includes(role)?'You approved':'Review and confirm swap','consent','',votes.includes(role),'primary')+
      button('Withdraw my approval','withdraw',list[i].id,!votes.includes(role))+button('Settle this swap','settle','',votes.length!==list.length)+'</div>'+
      (mode==='evm'&&votes.includes(role)&&next?'<button class="next-signer" data-role="'+next.owner+'">Review as '+h(roles[next.owner])+'</button>':'');
    $('exchangeLoop').innerHTML=list.length===3?Batch.loopSummary(list):'';
    $('issuedTitle').textContent=role===6?'Locked claims awaiting dispatch':mode==='local'?'My simulated warehouse claims':'My issued on-chain claims';
    $('boxCutoff').innerHTML=Batch.cutoff()?'Warehouse batch · '+(Batch.closed()?'swap window closed':'time to swap cutoff <b data-timer="'+Batch.cutoff()+'"></b>'):'';
    const b=role>=0&&role<6?Shelf.binder():{want:[],own:[]};
    $('mySaved').innerHTML=['want','own'].map(k=>'<details><summary>'+ (k==='want'?'Wanted':'Marked owned')+' · '+b[k].length+'</summary><div class="saved-list">'+b[k].map(id=>{const r=Shelf.byId(id);return r?'<button data-box-ref="'+h(id)+'">'+Shelf.front(r.m,r.c)+h(r.m.name)+' · '+h(r.c.album)+'</button>':'';}).join('')+'</div></details>').join('');
    $('copyStudy').disabled=mode==='base';Exchange.draw();Batch.tick();
  }
  function terms(){return mode==='evm'?'Your signature stays in this browser until every holder signs. Signing costs $0.00. The demo relayer submits one settlement transaction.':mode==='base'?'Your connected wallet submits the approval and shows the test ETH network fee.':'This walkthrough records a simulated approval on this device.';}
  function authorization(list,index) {
    const give=Intake.forItem(list[index]), take=Intake.forItem(list[(index+1)%list.length]);
    return '<dl class="approval-terms"><dt>You authorize</dt><dd>Give '+h(give.label)+' and receive '+h(take.label)+' in this proposal.</dd>'+
      '<dt>Charged today</dt><dd>$0.00 service fee. Inspection and proposed pricing are off-chain information.</dd></dl>';
  }
  function confirm(cmd,id){
    const list=items(),i=list.findIndex(c=>c.owner===role),c=cards.find(x=>x.id===id);
    if(cmd==='consent'&&(i<0||votes.includes(role))||cmd==='claim'&&(!c||c.owner!==role||c.status!==1))return;
    pending={cmd,id,role,mode,chain,rev:c?.rev,key:active&&M.key(active)};
    $('decisionTitle').textContent=cmd==='consent'?'Confirm your exchange':'Review shipping lock';
    $('decisionBody').innerHTML=cmd==='consent'?pair(list,i)+authorization(list,i)+'<p>'+terms()+'</p><p>The proposed service fee is $1.50 per person on successful settlement. This demo charges $0. If a holder withdraws or the offer expires within 24 hours, no cards move.</p><details><summary>Signature and execution details</summary><p>The Browser EVM signature covers the ordered claim IDs, revisions and deadline for this chain and contract. The inspection and proposed fee appear here as off-chain information. This signature does not authorize a charge or certify a physical inspection.</p></details><div class="actions"><button data-dismiss>Cancel</button><button class="primary" data-commit>Confirm as '+h(roles[role])+'</button></div>':'<p>Claim '+tag(id)+' will be permanently locked against further transfers. Only the warehouse can mark it dispatched. This demo uses a fictional delivery destination.</p><div class="actions"><button data-dismiss>Keep swappable</button><button data-shipping-next class="primary">Continue to delivery details</button></div>';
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
  function money(){
    const cost=$('swapcost').valueAsNumber,value=$('bookvalue').valueAsNumber,price=+$('singlePrice').value;
    $('singleOut').textContent=price.toLocaleString();$('bookslider').value=String(value||0);
    $('singleNet').textContent=Number.isFinite(cost)&&cost>=0?'Buying this exact secondhand card instead of swapping would cost ₩'+Math.abs(price-cost).toLocaleString('en-US')+(price>=cost?' more.':' less.'):'Enter a nonnegative swap cost.';
    EventCosts.render();
  }
  function init(){
    try{$('quickGuide').hidden=sessionStorage.getItem('biasloop.guide')==='closed';}catch{}
    $('hideGuide').onclick=()=>{$('quickGuide').hidden=true;try{sessionStorage.setItem('biasloop.guide','closed');}catch{}};
    function collectionExample(){
      const paid=Number($('captureCount').value);
      $('captureExample').textContent='Cash collected: $'+(1.5*paid).toFixed(2)+'. Outstanding: $'+(1.5*(3-paid)).toFixed(2)+'. All three recipients keep their settled claims. Outstanding charges enter payment reconciliation. No payment is taken in this example.';
    }
    $('captureCount').onchange=collectionExample;collectionExample();
    function responseOdds(){
      const p=$('responseChance').valueAsNumber/100;
      $('responsePercent').textContent=Math.round(p*100)+'%';
      $('pairChance').textContent=(100*p**2).toFixed(1)+'%';
      $('tripleChance').textContent=(100*p**3).toFixed(1)+'%';
    }
    $('responseChance').oninput=responseOdds;responseOdds();
    $('copyStudy').onclick=()=>{if(mode!=='base')task(async()=>{
      const refs=[...Intake.classic];refs[5]=refs[1];
      await network('evm',refs);wishes[5]=0;goTo('exchange');
      say('Copy comparison batch ready. My wanted card lets Ari compare both NaKyoung copies.');
    });};
    $('closeResult').onclick=()=>$('liveResult').hidden=true;
    for(const preset of document.querySelectorAll('[data-cost-case]'))preset.onclick=()=>{
      const example=preset.dataset.costCase;
      $('saleCount').value=example==='slow'?25:50;
      $('processingRoute').value=example==='target'?'target':'domestic';
      $('minimumShift').checked=example==='slow';
      $('eventCount').value=4;$('sponsoredCount').value=2;
      $('openingCount').value='0';$('repeatTrades').checked=false;$('admittedCount').value=+$('saleCount').value*3;$('intakeCost').value=example==='intake'?'0.01':'0.00';
      $('unpaidFees').value=example==='unpaid'?'3':'0';
      money();
    };
    $('closeDecision').onclick=()=>$('decisionDialog').close();
    $('decisionDialog').onclose=()=>{pending=null;};
    document.addEventListener('click',e=>{
      const b=e.target.closest('button');if(!b)return;
      if(b.hasAttribute('data-dismiss'))$('decisionDialog').close();
      if(b.hasAttribute('data-show-guards')){goTo('exchange');$('guardrails').open=true;setTimeout(()=>$('guardrails').scrollIntoView({block:'center'}),50);}
      if(b.dataset.boxRef)Shelf.openRef(b.dataset.boxRef);
      if(b.hasAttribute('data-active-tour')){
        goTo('exchange');
        if(!busy && !(mode==='evm'&&cards.length===6&&!Batch.closed()))task(()=>network('evm'));
      }
      if(b.dataset.role&&!busy&&canBe(+b.dataset.role)){$('stockRole').value=b.dataset.role;$('stockRole').dispatchEvent(new Event('change'));}
      if(b.dataset.probe&&!busy)task(()=>Exchange.probe(b.dataset.probe));
      if(b.hasAttribute('data-shipping-next')&&pending){
        $('decisionTitle').textContent='Choose a demo delivery address';
        $('decisionBody').innerHTML='<label>Fictional fulfillment destination<select id="mockDestination"><option>Demo Collector · 101 Sample Lane · Demo City</option><option>Demo Pickup · 202 Studio Road · Demo City</option></select></label><p>The sample address is encrypted on this device. Your delivery address stays off-chain. The public testnet records the wallet, contract and shipping lock. A production warehouse would need its own authenticated delivery service.</p><div class="actions"><button data-dismiss>Cancel</button><button class="primary" data-commit>Lock for shipping</button></div>';
      }
      if(b.hasAttribute('data-commit')&&pending&&!busy){const p=pending,d=$('mockDestination')?.value;$('decisionDialog').close();task(()=>commit(p,d));}
    });
    for(const id of ['swapcost','bookvalue','singlePrice','saleCount','processingRoute','eventCount','sponsoredCount','minimumShift','admittedCount','openingCount','repeatTrades','intakeCost','unpaidFees'])$(id).addEventListener('input',money);
    $('bookslider').oninput=()=>{$('bookvalue').value=$('bookslider').value;economics();money();};money();PublicProof.init();ReviewTrial.init();
  }
  return {init,render,triangle,diff,notify,confirm};
})();
