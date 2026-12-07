'use strict';
const M=BiasModel, $=id=>document.getElementById(id);
const q=new URLSearchParams(location.search);
const roles=[...M.aliases,'Warehouse'];
const names={local:'Local walkthrough',evm:'Browser EVM',base:'Base Sepolia'};
let mode='local',chain=null,role=0,active=null,votes=[],cards=[],wishes=[...M.defaults],busy=false;
let local=M.fresh(),receipts=[],baseAttached=false;
try {const prior=JSON.parse(sessionStorage.getItem('biasloop.v1'));if(prior){local=prior.local;Offers.restore(prior.offers);active=prior.active;wishes=prior.wishes;receipts=prior.receipts;}}catch{}
if(!local.cutoff)local.cutoff=M.now()+48*3600;
local.batchId ||= crypto.randomUUID();
function save(){if(mode==='local'){try{sessionStorage.setItem('biasloop.v1',JSON.stringify({local,active,offers:Offers.live(),wishes,receipts}));}catch{}}}
const h=(s)=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function say(s){$('message').textContent=s;}
function button(label,cmd,n='',disabled=false,cls=''){return '<button class="'+cls+'" data-do="'+cmd+'" data-id="'+h(n)+'" '+(disabled?'disabled':'')+'>'+h(label)+'</button>';}
function option(label,value,selected){return '<option value="'+value+'" '+(selected?'selected':'')+'>'+h(label)+'</option>';}
function canBe(i){if(mode==='evm')return i===6||i<chain.size();return mode!=='base'||(i===6?chain.isIssuer():chain.holder()===i);}
function showTab(name){
  if($(name).hidden)say('');
  document.querySelectorAll('.tab').forEach(x=>x.hidden=x.id!==name);
  $('cover').hidden=name!=='catalog';
  document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('sel',b.dataset.tab===name);b.setAttribute('aria-pressed',String(b.dataset.tab===name));});
}
async function sync(){
  cards=mode==='local'?local.cards:await chain.snapshot();
  await Offers.syncVotes();
}
function render(){
  $('mode').textContent=names[mode];
  const opts=roles.map((x,i)=>canBe(i)?option(x,i,i===role):'').join('');
  for(const id of ['role','stockRole','galleryRole','browseRole']){$(id).innerHTML=opts||option('Observer',-1,true);$(id).disabled=mode==='base'&&!opts;}
  const match=Collection.matches();
  $('coverage').textContent=cards.length?match.count+' of '+new Set(cards.map(c=>c.owner)).size+' holders can receive a preferred card in this batch.':'Load or issue a batch in Network & receipts.';
  $('rings').innerHTML=match.rings.map(ids=>'<div class="ring"><b>'+ids.length+'-person loop</b> · '+ids.map(id=>M.aliases[cards.find(c=>c.id===id).owner]).join(' / ')+'<br>'+button('Review loop','review',ids.join(','))+'</div>').join('')||(cards.length?'No compatible cycle remains for these wishes.':'');
  $('wish').innerHTML=M.members.map((x,i)=>option(x,i,i===wishes[role])).join('');
  $('wish').disabled=role<0||role>5;
  let proposalHTML='Select a loop to see exactly which card each holder gives and receives.';
  if(active){
    let valid=!Batch.closed();try{M.current(cards,active);}catch{valid=false;}
    if(!valid){proposalHTML='<p>This proposal expired or one of its claims changed. Current owners are shown in the inventory.</p>'+button('Check settlement eligibility','check')+button('Dismiss proposal','dismiss');}
    else{
      const items=active.ids.map(id=>cards.find(c=>c.id===id));
      proposalHTML=Batch.loopSummary(items)+items.map((c,i)=>Shelf.swapLine(c,items[(i+1)%items.length],votes.includes(c.owner))).join('');
      const mine=items.find(c=>c.owner===role);
      proposalHTML+='<p class="minor">Expires <b data-timer="'+active.deadline+'"></b>. '+votes.length+' / '+items.length+' approved.</p><div class="actions">'
        +button('Confirm swap as '+(roles[role]||'observer'),'consent','',!mine||votes.includes(role),'primary')
        +button('Withdraw approval','withdraw',mine?.id||0,!mine||!votes.includes(role))
        +button('Check settlement eligibility','check')+button('Settle loop','settle','',votes.length!==items.length,'primary')
        +(mode==='base'?button('Copy proposal link','share'):'')+'</div>';
    }
  }
  $('proposal').innerHTML=proposalHTML;
  $('otherOffers').innerHTML=Offers.links(null);
  Collection.renderStock();
  Gallery.draw();
  if($('cardDialog').open)showDetail(Number($('cardDialog').dataset.item));
  Shelf.drawExchange();
  $('basebox').hidden=mode!=='base';$('issuebox').hidden=mode!=='base'||!baseAttached||chain.initialized()||!chain.isIssuer();
  $('modeDetails').textContent={local:'A local simulation with six roles. You control the demo. This tab keeps your walkthrough when refreshed.',evm:'The Solidity contract runs on a fresh in-browser Ethereum chain. Each action uses a test signer. Refreshing creates a new session.',base:'Public testnet mode. Wallet confirmations authorize real testnet transactions. Each browser keeps its own wish list.'}[mode];
  Batch.renderPanels();Desk.render();ClaimHistory.render();if($('editionCopies').open)Batch.copyList();Shelf.refreshMember();
  Gallery.refresh();
}
async function task(fn){
  if(busy)return;
  const controls=[$('inventory'),$('exchange'),$('basebox')];
  for(const panel of controls){panel.inert=true;panel.setAttribute('aria-busy','true');}
  busy=true;document.body.style.cursor='progress';say('Working…');
  try{await fn();await sync();render();save();if($('message').textContent==='Working…')say('Done.');}
  catch(err){say(err.shortMessage||err.message||String(err));try{await sync();render();}catch{}}
  finally{busy=false;document.body.style.cursor='';for(const panel of controls){panel.inert=false;panel.removeAttribute('aria-busy');}}
}
async function action(cmd,arg){
  const who=Array.isArray(arg?.ids)?arg.ids.map(id=>cards.find(c=>c.id===id)?.owner):[role,cards.find(c=>c.id===arg)?.owner];
  const label={consent:'Approval recorded',withdraw:'Approval withdrawn · earlier proposal invalidated',settle:'Loop settled atomically',claim:'Claim locked for shipping',dispatch:'Warehouse dispatch recorded'}[cmd];
  const before=cards.map(c=>({...c})), operation=mode==='evm'&&cmd==='consent'?'EIP-712 signature':mode==='evm'&&cmd==='settle'?'settleSigned':cmd;
  if(cmd==='dispatch'){
    const item=cards.find(c=>c.id===arg);
    if(!item||!Packing.allowed(item))throw Error('Verify the draft label against the current locked claim first.');
    if(mode==='base'&&!await chain.finalizedLock(item))throw Error('Waiting for a finalized shipping lock.');
  }
  let hash='';
  try{
    if(mode==='local')local=M.change(local,cmd,role,arg);
    else if(mode==='evm'&&cmd==='consent')await chain.collectSignature(arg,role);
    else if(mode==='evm'&&cmd==='settle')hash=await chain.signedSettlement(arg);
    else hash=await chain.send(cmd,role,arg);
  }catch(err){
    const reason=err.reason||err.shortMessage||err.message;
    receipts.push({label,method:operation,reason,who,hash:err.receipt?.hash||'',status:err.receipt?.status===0?'Reverted':err.code==='ACTION_REJECTED'?'Declined':'Not submitted'});
    Desk.notify(receipts.at(-1));throw err;
  }
  const after=mode==='local'?local.cards:await chain.snapshot();
  receipts.push({method:operation,diff:Desk.diff(before,after,Array.isArray(arg?.ids)?arg.ids:[arg]),label:label+' · '+(roles[role]||'relay'),hash,who,status:mode==='local'?'Simulated':mode==='evm'&&cmd==='consent'?'Signed off-chain':cmd==='settle'?'Settled':'Confirmed'});
  const receipt=receipts.at(-1);
  Object.assign(receipt,{kind:cmd,network:mode,at:Date.now(),changes:ClaimHistory.changes(cmd,before,after,arg,role)});
  if(cmd==='settle'){receipt.value=Exchange.outcome(before,after,arg.ids);Offers.dismiss();}
  if (cmd==='consent'||cmd==='claim') ReviewTrial.observe(cmd);
  Desk.notify(receipt);
  say(label+'.');
}
async function bind(address){
  const previous=chain.loaded();await chain.attach(address);if(previous&&previous.toLowerCase()!==address.toLowerCase()){Packing.clear();Collection.reset();Offers.clear();receipts=[];active=null;wishes=[...M.defaults];}baseAttached=true;
  $('address').value=address;$('contract').textContent='Contract · '+address;
  role=chain.holder()>=0?chain.holder():(chain.isIssuer()?6:-1);
}
function loadShared(){
  if(!q.has('loop')||q.get('contract')?.toLowerCase()!==$('address').value.toLowerCase())return;
  try{const p=JSON.parse(q.get('loop'));if(p.ids?.length<=3)active=p;}catch{}
}
async function network(next,editions=null){
  if(next==='local' && mode==='local'){say('Local walkthrough is active.');return;}
  const prepared=next==='local'?null:await BiasChain.prepare(next,editions);
  const old=chain;
  if(old?.raw?.removeListener && old.handle){for(const event of ['accountsChanged','chainChanged'])old.raw.removeListener(event,old.handle);}
  if(old?.mode==='evm')await old.raw.disconnect?.();
  Packing.clear();Collection.reset();Offers.clear();Exchange.clearSession();chain=prepared;mode=next;receipts=[];active=null;wishes=[...M.defaults];baseAttached=false;$('contract').textContent='';
  role=mode==='base'?-1:0;
  if(mode==='base'){
    chain.handle=()=>location.reload();
    for(const event of ['accountsChanged','chainChanged'])chain.raw.on?.(event,chain.handle);
    if(/^0x[0-9a-f]{40}$/i.test(q.get('contract')||'')){await bind(q.get('contract'));loadShared();}
  }
  if(mode==='evm'){$('contract').textContent='Session contract · '+await chain.address();receipts=[...chain.startup];}
  if(mode==='local'){try{const saved=JSON.parse(sessionStorage.getItem('biasloop.v1'));if(saved){local=saved.local;Offers.restore(saved.offers);active=saved.active;wishes=saved.wishes;receipts=saved.receipts;}}catch{}}
  if(mode==='local'){local.cutoff ||= M.now()+48*3600;local.batchId ||= crypto.randomUUID();}
  if(mode==='evm'){await sync();Offers.review([1,2,3]);}
  say(names[mode]+' ready.');
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{goTo(b.dataset.tab);});
function economics(){
  const fields=[$('swapcost'),$('bookvalue')],values=fields.map(x=>x.valueAsNumber);
  if(values.some(n=>!Number.isFinite(n)||n<0)){ $('savings').textContent='Enter two nonnegative amounts.';return; }
  const [cost,value]=values,net=39000-cost-value;
  const krw=x=>new Intl.NumberFormat('en-US',{style:'currency',currency:'KRW',maximumFractionDigits:0}).format(x);
  $('savings').textContent='Cash outlay difference: '+krw(39000-cost)+'. After the value given up: '+krw(net)+'.';
}
for(const id of ['swapcost','bookvalue'])$(id).oninput=economics;
economics();
document.querySelector('.brand').onclick=e=>{e.preventDefault();Shelf.home();showTab('catalog');window.scrollTo(0,0);};
Batch.init();
setupGallery();
Shelf.init();
$('stock').onclick=e=>{const b=e.target.closest('[data-open-card]'),offer=e.target.closest('[data-box-offer]');
  if(b)openCard(Number(b.dataset.openCard));
  if(offer&&!busy){const id=Number(offer.dataset.boxOffer),item=cards.find(c=>c.id===id&&c.status===1&&c.owner===role);if(!item||Batch.closed())return;
    Collection.offer(id);
    const ring=Collection.matches().rings.find(r=>r.includes(id));
    Offers.review(ring);
    goTo('exchange');save();task(async()=>{await sync();});}};
for(const id of ['role','stockRole','galleryRole','browseRole']) $(id).onchange=e=>{if(busy){render();return;}role=Number(e.target.value);Offers.forRole(role);render();if(mode==="base")task(sync);};
$('rule').onchange=()=>Exchange.run(false);
$('wish').onchange=e=>{if(role<0||role>5)return;wishes[role]=Number(e.target.value);render();save();say('Preference saved. Existing signed offers retain their exact terms until withdrawn or expired.');};
document.querySelector('main').addEventListener('click',e=>{
  const b=e.target.closest('[data-do]');if(!b)return;
  if(['consent','claim'].includes(b.dataset.do)){if(!busy)Desk.confirm(b.dataset.do,Number(b.dataset.id));return;}
  task(async()=>{
    const cmd=b.dataset.do,n=b.dataset.id;
    if(cmd==='review'){if(Batch.closed())throw Error('Swap window closed.');Offers.review(n.split(',').map(Number));say('Review the card each person receives before approving.');}
    else if(cmd==='saved-offer')Offers.open(n);
    else if(cmd==='check'){
      const who=active?.ids.map(id=>cards.find(c=>c.id===id)?.owner)||[];
      try{if(mode==='local')M.change(local,'settle',role,active);else if(mode==='evm')await chain.signedSettlement(active,true);else await chain.checkSettlement(active);
        receipts.push({label:'Settlement check',status:'Eligible',who});say('Current approvals allow settlement.');
      }catch(e){const reason=e.reason||e.shortMessage||e.message;receipts.push({label:'Settlement check',status:'Preflight blocked',reason,who});say('Settlement blocked: '+reason);}
    }
    else if(cmd==='dismiss'){Offers.dismiss();say('Proposal dismissed.');}
    else if(cmd==='share'){
      const u=new URL(location.href);u.search='';u.searchParams.set('contract',await chain.address());u.searchParams.set('loop',JSON.stringify(active));await navigator.clipboard.writeText(u.href);say('Proposal link copied. Other holders can open it and connect to Base Sepolia.');
    }else await action(cmd,['settle','consent'].includes(cmd)?active:Number(n));
  });
});
for(const id of ['local','evm','base'])$(id).onclick=()=>task(()=>network(id));
$('attachProof').onclick=()=>task(async()=>{
  const address=PublicProof.verifiedAddress();
  if(mode!=='base'||!address)throw Error('Connect to Base Sepolia and verify the public receipts first.');
  await bind(address);loadShared();say('Verified public contract loaded.');
});
$('attach').onclick=()=>task(async()=>{await bind($('address').value.trim());loadShared();say('Contract loaded.');});
$('deploy').onclick=()=>task(async()=>{const addr=await chain.deploy();await bind(addr);receipts.push(chain.startup.at(-1));say('Contract deployed. The issuer can now open the six-card batch.');});
$('issue').onclick=()=>task(async()=>{const tx=await chain.open($('holders').value.trim().split(/[\s,]+/));await bind(await chain.address());receipts.push({label:'Six demo claims issued',hash:tx,who:[0,1,2,3,4,5,6],status:'Confirmed'});say('Batch opened.');});
$('reset').onclick=()=>task(async()=>{if(mode!=='local'){say('Switch to Local walkthrough to reset its sample data.');return;}Packing.clear();Collection.reset();Offers.clear();local=M.fresh();local.batchId=crypto.randomUUID();active=null;wishes=[...M.defaults];receipts=[];role=0;say('Walkthrough reset.');});
if(q.has('contract')){showTab('network');say('Connect to Base Sepolia to load the shared contract and proposal.');}
Packing.init();ClaimHistory.init();Exchange.init();Desk.init();
sync().then(async()=>{save();render();if(!q.has('contract'))await task(()=>network('evm'));});
setInterval(()=>{if(mode==='base'&&baseAttached&&!busy){task(async()=>{say('Testnet state refreshed.');});}else if(active&&!busy){render();}},20000);
