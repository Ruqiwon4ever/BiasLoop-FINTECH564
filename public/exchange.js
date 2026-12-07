'use strict';
const Exchange=(()=>{
  const serial=id=>'#'+String(id).padStart(3,'0');
  const amount=n=>'$'+n.toFixed(2);
  let drafts=new Map(),cooldowns=new Map(),lastEditor='',lastOut='',timer;
  function clearSession(){
    drafts.clear();cooldowns.clear();lastEditor='';lastOut='';
    $('rule').value='3';$('probeResult').replaceChildren();$('draftNote').textContent='';
    $('exchangeOutcome').replaceChildren();$('exchangeOutcome').hidden=true;
  }
  function label(c){const ref=Shelf.referenceFor(c.id);return serial(c.id)+' '+(ref?ref.m.name+' · '+ref.c.album:(M.members[c.id-1]||'Claim'));}
  function owners(){return [...new Set(cards.map(c=>c.owner))].filter(i=>i>=0).sort((a,b)=>a-b);}
  function editor(){
    const holders=owners(),inputs=Collection.matchingInputs(),available=cards.filter(c=>c.status===1);
    const key=JSON.stringify([holders,inputs.desires,available.map(c=>[c.id,c.owner,label(c)]),mode,role]);
    if(key===lastEditor)return;lastEditor=key;
    $('wishEditor').innerHTML=holders.map(owner=>{
      const w=inputs.desires[owner],value=drafts.has(owner)?drafts.get(owner):Array.isArray(w)?w[0]:w;
      const present=available.some(c=>c.id-1===value);
      return '<label>'+h(roles[owner])+' wants<select aria-label="'+h(roles[owner])+' wants" data-wish-for="'+owner+'" '+(mode==='base'&&role!==owner?'disabled':'')+'>'+available.map(c=>option(label(c),c.id-1,c.id-1===value)).join('')+option('An unavailable edition',-1,!present)+'</select></label>';
    }).join('');
    $('runExchange').disabled=!holders.length||Batch.closed()||(mode==='base'&&role<0);
  }
  function validActive(){try{return !Batch.closed()&&!!M.current(cards,active);}catch{return false;}}
  function run(apply=true){
    if(busy)return;
    task(async()=>{
      if(apply){
        drafts.forEach((val,owner)=>{if(mode!=='base'||owner===role){wishes[owner]=val;if(mode==='local'&&local.wantRefs)delete local.wantRefs[owner];}});
        drafts.clear();lastEditor='';$('draftNote').textContent='Preferences applied.';
      }
      await sync();const match=Collection.matches();
      if(validActive()&&votes.length){say('Matching updated. Your signed proposal keeps its original terms until withdrawal, expiry or settlement.');return;}
      const ring=match.rings.find(ids=>ids.some(id=>cards.find(c=>c.id===id)?.owner===role))||match.rings[0];
      active=ring?Batch.propose(ring):null;votes=[];say(ring?'Matching updated. Review the exact editions in the proposal.':'No compatible loop for these preferences.');
    });
  }
  function graph(){
    const users=owners(),n=users.length,current=Number($('rule').value),m=Collection.matches(current);
    $('compareControls').querySelectorAll('button').forEach(b=>{
      const size=Number(b.dataset.size),res=size===current?m:Collection.matches(size);
      b.setAttribute('aria-pressed',String(size===current));b.textContent=(size===2?'Pairs only':'Pairs + triples')+' · '+res.count+'/'+n;
    });
    if(!n){$('compareChart').textContent='Load a batch to find available loops.';return;}
    const pos=[[62,82],[177,32],[177,132],[315,54],[449,54],[410,134]],out=[568,134],used=new Set(),chosen=new Set();
    for(const ring of m.rings){
      const a=ring.map(id=>cards.find(c=>c.id===id).owner);
      a.forEach((v,i)=>{used.add(v);chosen.add(v+','+a[(i+1)%a.length]);});
    }
    const {desires,offers}=Collection.matchingInputs(),edges=[];
    for(const i of users){
      if(!offers[i])continue;
      const wants=[].concat(desires[i]??[]),dest=users.filter(j=>wants.includes((offers[j]??0)-1)&&offers[j]);
      for(const j of dest.length?dest:[-1])if(i!==j)edges.push([i,j]);
    }
    function paths([i,j]){
      const [x,y]=pos[i],[X,Y]=pos[j]||out,dx=X-x,dy=Y-y,len=Math.hypot(dx,dy),u=dx/len,v=dy/len;
      const curve=edges.some(e=>e[0]===j&&e[1]===i)?22:0,hot=chosen.has(i+','+j);
      return '<path class="'+(hot?'edge-on':'edge-off')+'" d="M '+(x+u*26)+' '+(y+v*18)+' Q '+((x+X)/2-v*curve)+' '+((y+Y)/2+u*curve)+' '+(X-u*28)+' '+(Y-v*20)+'" marker-end="url(#arrow'+(hot?'On':'Off')+')"/>';
    }
    const nodes=users.map(i=>{const [x,y]=pos[i];return '<g class="'+(used.has(i)?'node-on':'node-off')+'"><rect x="'+(x-28)+'" y="'+(y-15)+'" width="56" height="30" rx="15"/><text x="'+x+'" y="'+(y+5)+'">'+h(roles[i])+'</text></g>';}).join('');
    const names=m.rings.map(r=>r.map(id=>roles[cards.find(c=>c.id===id).owner]).join(' ↔ ')).join(' / ');
    $('compareChart').innerHTML='<strong>'+m.count+'/'+n+' collectors matched</strong><svg class="wish-map" viewBox="0 0 620 160" role="img" aria-label="'+h(m.count+' of '+n+' matched. '+names)+'"><defs>'+['On','Off'].map((k,i)=>'<marker id="arrow'+k+'" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path fill="'+(i?'#a6a0a8':'#267155')+'" d="M0 0L10 5 0 10Z"/></marker>').join('')+'</defs>'+edges.map(paths).join('')+nodes+(edges.some(e=>e[1]===-1)?'<text x="570" y="139">No stock</text>':'')+'</svg><p class="minor">Solid arrows form eligible loops. Dashed arrows show wishes outside a complete loop.</p>';
  }
  function outcome(before,after,ids){
    const {desires}=Collection.matchingInputs(),people=ids.map(id=>before.find(c=>c.id===id).owner);
    function count(rows){return people.filter(person=>rows.some(c=>c.owner===person&&[].concat(desires[person]??[]).includes(c.id-1))).length;}
    return {n:people.length,before:count(before),after:count(after),inventory:after.length-before.length,
      outsidersSame:before.filter(c=>!ids.includes(c.id)).every(c=>after.some(x=>x.id===c.id&&x.owner===c.owner))};
  }
  function value(){
    const receipt=receipts.slice().reverse().find(r=>r.value),v=receipt?.value,n=v?.n||3;
    const fee=1.5*n,three=n===3;
    const fixed='Under the proposed model, the album purchase (for example ₩39,000) stays with the retailer. No charge is collected here.';
    $('valueReceipt').innerHTML=(v?'<p><strong>'+v.before+'/'+n+' → '+v.after+'/'+n+' participants hold a wanted edition.</strong> Inventory change: '+v.inventory+'. '+(v.outsidersSame?'All other claims retained their owners. ':'')+(v.before===0&&v.after===n&&v.outsidersSame?'The stated preferences imply a Pareto improvement before costs.':'Actual enjoyment and willingness to pay are unmeasured.')+'</p>':'<p>Illustrative three-way settlement. Your completed transaction will appear here.</p>')+
      '<p><strong>'+amount(fee)+' in proposed success fees</strong> · '+n+' participants × $1.50</p>'+
      (three?'<dl class="fee-lines"><div><dt>Sponsored gas allowance</dt><dd>$0.02</dd></div><div><dt>Payment processing</dt><dd>$0.50</dd></div><div><dt>Warehouse service reserve</dt><dd>$0.48</dd></div><div><dt>Platform share before support</dt><dd>$3.50</dd></div></dl><p>After $0.70 support, one completed loop contributes <strong>$2.80</strong>. Fifty loops plus $100 eligible sponsorship contribute $240.</p>':'<p>The published cost breakdown models a three-person loop.</p>')+'<p class="minor">'+fixed+'</p>';
    const price=$('outsideCost').valueAsNumber;
    $('avoided').textContent=Number.isFinite(price)&&price>=0?'If each of '+n+' fans would otherwise spend '+amount(price)+', their modeled net difference after fees is '+amount(n*price-fee)+'.':'Enter a nonnegative alternative cost.';
    const top=$('topUp').valueAsNumber;
    $('topUpResult').textContent=Number.isFinite(top)&&top>=0?'Proposed 3% fee: '+(Math.round((top*.03+Number.EPSILON)*100)/100).toFixed(2)+' USDC, rounded to cents.':'Enter a nonnegative agreed amount.';
    const key=receipt?(receipt.hash||receipt.diff):'';
    if(key!==lastOut){
      lastOut=key;$('exchangeOutcome').hidden=!receipt;
      if(receipt)$('exchangeOutcome').innerHTML='<div><strong>Swap settled · '+n+' transfers</strong><p>'+v.before+'/'+n+' → '+v.after+'/'+n+' collectors hold a wanted edition. Inventory change: '+v.inventory+'.</p></div><div class="actions"><a class="jump-box" href="#my-box">Go to MY BOX for shipping →</a><button id="openValue">See this swap’s value flow</button></div>';
    }
  }
  function ledger(){
    const rows=cards.map(c=>'<tr><td>'+h(label(c))+'</td><td>'+h(roles[c.owner])+'</td><td>'+h(M.states[c.status])+'</td><td>'+c.rev+'</td></tr>').join('');
    $('organizerLedger').innerHTML='<div class="ledger-wrap"><table><thead><tr><th>Issued claim</th><th>Current recipient</th><th>State</th><th>Revision</th></tr></thead><tbody>'+rows+'</tbody></table></div>';
    $('warehouseExport').hidden=role!==6;$('exportLocked').disabled=!cards.some(c=>c.status===2);
  }
  function exportList(){
    if(role!==6||!canBe(6))return;
    const list=cards.filter(c=>c.status===2);
    const csv=['claim,recipient,wallet,revision',...list.map(c=>[serial(c.id),roles[c.owner],chain?.ownerAddress(c.owner)||'',c.rev].join(','))].join('\r\n');
    if(!list.length)return;
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'})),a=document.createElement('a');a.href=url;a.download='biasloop-locked-claims.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function withdrawn(person){if(mode!=='base')cooldowns.set(person,M.now()+60);}
  function checkCooldown(person){if((cooldowns.get(person)||0)>M.now())throw Error('This demo has a 60-second cooling-off period for new approvals after withdrawal. Other holders can re-match now.');}
  function cooldown(){
    const left=(cooldowns.get(role)||0)-M.now();
    $('cooldownNote').textContent=left>0?'You withdrew. Your card stayed in storage. New approvals resume in '+left+'s (browser demo policy).':'';
  }
  function draw(){graph();editor();value();ledger();cooldown();$('resetExchange').disabled=mode==='base';}
  async function probe(kind){
    const result=$('probeResult');result.textContent='Running the selected check on a separate browser EVM…';
    let lab;
    try{
      lab=await BiasChain.prepare('evm');
      const start=await lab.snapshot(),p=M.proposal(start,[1,2,3],M.now(),lab.cutoff());
      const approve=async(plan,people)=>{for(const i of people)await lab.send('consent',i,plan);};
      let trial=p,actor=0,expected='',explanation='';
      if(kind==='withdraw'){
        await approve(p,[0,1,2]);await lab.send('withdraw',2,3);expected='PROPOSAL_WITHDRAWN';
        explanation='Cam withdrew before settlement. All cards remain available. In the active browser demo, only the withdrawing collector enters a 60-second approval cooldown.';
      }else if(kind==='lock'){
        await approve(p,[0,1,2]);await lab.send('settle',0,p);
        trial=M.proposal(await lab.snapshot(),[1,2,3],M.now(),lab.cutoff());await approve(trial,[0,1,2]);
        await lab.send('claim',2,1);expected='CLAIM_LOCKED_FOR_SHIPPING';explanation='Cam received #001 in a completed loop, then locked it for shipping. A second swap cannot move it.';
      }else if(kind==='conflict'){
        trial=M.proposal(start,[1,3,2],M.now(),lab.cutoff());await approve(p,[0,1,2]);await approve(trial,[0,1,2]);await lab.send('settle',0,p);
        expected='STALE_REVISION';explanation='Both distinct proposals had all three consents at revision 1. The first settled. The second still refers to the old revisions.';
      }else if(kind==='organizer'){
        actor=6;expected='UNAUTHORIZED_NO_OWNER_SIGNATURE';explanation='The issuer submitted the settlement with zero owner approvals. The issuer has no special ownership override.';
      }else if(kind==='expiry'){
        await approve(p,[0,1,2]);await lab.raw.request({method:'evm_increaseTime',params:[p.deadline-M.now()+5]});await lab.raw.request({method:'evm_mine',params:[]});
        expected='PROPOSAL_EXPIRED';explanation='Only the isolated test clock advanced. The signing deadline passed while the batch was still open. A fresh proposal can use these claims.';
      }else throw Error('Unknown protection check.');
      const before=await lab.snapshot();let reason='';
      try{await lab.checkSettlement(trial);}catch(e){reason=e.reason||e.shortMessage||e.message;}
      if(!reason.includes(expected))throw Error('Unexpected settlement check: '+reason);
      async function reject(cmd,who,arg,why){
        let hash;try{await lab.send(cmd,who,arg,true);}catch(e){if(e.receipt?.status!==0)throw e;hash=e.receipt.hash;}
        const after=await lab.snapshot();if(!hash||JSON.stringify(before)!==JSON.stringify(after))throw Error('Rejected receipt and unchanged inventory were not both confirmed.');
        return {scope:'Isolated browser EVM',network:'evm',method:cmd,label:cmd==='settle'?'Settlement rejected':'Repeat shipping lock rejected',reason:why,diff:Desk.diff(before,after,[1,2,3]),hash,status:'Reverted',who:[]};
      }
      const rows=[await reject('settle',actor,trial,expected)];
      if(kind==='lock')rows.push(await reject('claim',2,1,'Claim already locked'));
      result.innerHTML='<div class="rejection"><h4>Contract refused the transfer</h4><strong>'+h(expected)+'</strong><p>'+h(explanation)+'</p><b>0 of 3 owners changed in the rejected call</b><p>'+h(rows[0].diff)+'</p></div><ol class="receipt-list">'+rows.map(Batch.receiptHTML).join('')+'</ol>';
      Desk.notify(rows[0]);
    }catch(e){result.textContent='The check did not complete. '+(e.shortMessage||e.message);throw e;}finally{await lab?.raw.disconnect?.();}
  }
  async function quote(){
    const b=$('feeQuote'),out=$('feeOutput');b.disabled=true;out.textContent='Reading public network fees…';
    try{const response=await fetch('/api/fee-estimate');if(!response.ok)throw Error();const v=await response.json();
      const fmt=x=>v.usd?'$'+(Number(x)*v.usd).toFixed(4):Number(x).toFixed(8)+' ETH';
      out.textContent='Ethereum '+fmt(v.ethereum)+' · Base '+fmt(v.base)+' (execution plus an L1 data upper estimate). Same illustrative 100,000 gas and 400 unsigned bytes. Sampled '+new Date(v.at).toLocaleString()+'.';
    }catch{out.textContent='Live prices are unavailable. Network fees fluctuate with execution and data costs. Retry to fetch a new estimate.';}finally{b.disabled=false;}
  }
  function init(){
    $('wishEditor').onchange=e=>{const select=e.target.closest('[data-wish-for]');if(!select)return;drafts.set(+select.dataset.wishFor,Number(select.value));$('draftNote').textContent='Changes ready. Run the matcher to apply.';};
    $('runExchange').onclick=()=>run();
    $('compareControls').onclick=e=>{const b=e.target.closest('[data-size]');if(!b||busy)return;$('rule').value=b.dataset.size;run(false);};
    $('resetExchange').onclick=()=>{if(mode!=='base')task(async()=>{await network('evm');say('Fresh six-card sandbox ready. Original owners and wishlists restored.');});};
    $('exchangeOutcome').onclick=e=>{if(e.target.closest('#openValue')){$('valueDrawer').open=true;$('valueDrawer').scrollIntoView({block:'start'});}};
    $('exportLocked').onclick=exportList;$('outsideCost').oninput=value;$('topUp').oninput=value;$('feeQuote').onclick=quote;
    timer=setInterval(cooldown,1000);
  }
  return {init,draw,run,clearSession,outcome,withdrawn,checkCooldown,probe};
})();
