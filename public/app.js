'use strict';
const M=BiasModel, $=id=>document.getElementById(id);
const q=new URLSearchParams(location.search);
const roles=[...M.aliases,'Warehouse'];
const names={local:'Local walkthrough',evm:'Browser EVM',base:'Base Sepolia'};
let mode='local',chain=null,role=0,active=null,votes=[],cards=[],wishes=[...M.defaults],busy=false;
let local=M.fresh(),receipts=[],baseAttached=false;
try {const prior=JSON.parse(sessionStorage.getItem('biasloop.v1'));if(prior){local=prior.local;active=prior.active;wishes=prior.wishes;receipts=prior.receipts;}}catch{}
function save(){if(mode==='local'){try{sessionStorage.setItem('biasloop.v1',JSON.stringify({local,active,wishes,receipts}));}catch{}}}
const h=(s)=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function say(s){$('message').textContent=s;}
function button(label,cmd,n='',disabled=false,cls=''){return '<button class="'+cls+'" data-do="'+cmd+'" data-id="'+h(n)+'" '+(disabled?'disabled':'')+'>'+h(label)+'</button>';}
function option(label,value,selected){return '<option value="'+value+'" '+(selected?'selected':'')+'>'+h(label)+'</option>';}
function canBe(i){return mode!=='base'||(i===6?chain.isIssuer():chain.holder()===i);}
function showTab(name){
  document.querySelectorAll('.tab').forEach(x=>x.hidden=x.id!==name);
  $('cover').hidden=name!=='catalog';
  document.querySelectorAll('[data-tab]').forEach(b=>{b.classList.toggle('sel',b.dataset.tab===name);b.setAttribute('aria-pressed',String(b.dataset.tab===name));});
}
async function sync(){
  cards=mode==='local'?local.cards:await chain.snapshot();
  votes=[];
  if(active){
    try{M.current(cards,active);votes=mode==='local'?(local.approvals[M.key(active)]||[]):await chain.approveList(active,cards);}
    catch{votes=[];}
  }
}
function render(){
  $('mode').textContent=names[mode];
  const opts=roles.map((x,i)=>canBe(i)?option(x,i,i===role):'').join('');
  for(const id of ['role','stockRole','galleryRole']){$(id).innerHTML=opts||option('Observer',-1,true);$(id).disabled=mode==='base'&&!opts;}
  const match=M.matches(cards,wishes,Number($('rule').value));
  $('coverage').textContent=cards.length?match.count+' of '+cards.length+' holders can receive a preferred card in this batch.':'Load or issue a batch in Network & receipts.';
  $('rings').innerHTML=match.rings.map(ids=>'<div class="ring"><b>'+ids.length+'-person loop</b> · '+ids.map(id=>M.aliases[cards.find(c=>c.id===id).owner]).join(' / ')+'<br>'+button('Review loop','review',ids.join(','))+'</div>').join('')||(cards.length?'No compatible cycle remains for these wishes.':'');
  $('wish').innerHTML=M.members.map((x,i)=>option(x,i,i===wishes[role])).join('');
  $('wish').disabled=role<0||role>5;
  let proposalHTML='Select a loop to see exactly which card each holder gives and receives.';
  if(active){
    let valid=true;try{M.current(cards,active);}catch{valid=false;}
    if(!valid){proposalHTML='<p>This proposal expired or one of its claims changed. Current owners are shown in the inventory.</p>'+button('Dismiss proposal','dismiss');}
    else{
      const items=active.ids.map(id=>cards.find(c=>c.id===id));
      proposalHTML=items.map((c,i)=>'<div class="listrow"><b>'+M.aliases[c.owner]+'</b> gives '+M.members[c.id-1]+' and receives '+M.members[items[(i+1)%items.length].id-1]+'. <span class="'+(votes.includes(c.owner)?'ok':'minor')+'">'+(votes.includes(c.owner)?'Approved':'Pending')+'</span></div>').join('');
      const mine=items.find(c=>c.owner===role);
      proposalHTML+='<p class="minor">Expires '+new Date(active.deadline*1000).toLocaleTimeString()+'. '+votes.length+' / '+items.length+' approved.</p><div class="actions">'
        +button('Approve as '+(roles[role]||'observer'),'consent','',!mine||votes.includes(role),'primary')
        +button('Withdraw approval','withdraw',mine?.id||0,!mine||!votes.includes(role))
        +button('Settle loop','settle','',votes.length!==items.length,'primary')
        +(mode==='base'?button('Copy proposal link','share'):'')+'</div>';
    }
  }
  $('proposal').innerHTML=proposalHTML;
  $('stock').innerHTML=cards.map(c=>'<article class="cardbox"><p class="eyebrow">Claim #'+String(c.id).padStart(3,'0')+'</p><h3>'+M.members[c.id-1]+'</h3><p>Holder · <b>'+M.aliases[c.owner]+'</b></p><span class="tag">'+M.states[c.status]+'</span><div class="actions">'+(c.status===1?button('Claim for shipping','claim',c.id,c.owner!==role,'primary'):c.status===2?button('Mark dispatched','dispatch',c.id,role!==6,'primary'):'')+'</div></article>').join('')||'<p>Load a batch first.</p>';
  $('stock').querySelectorAll('.cardbox').forEach((box,i)=>{
    const a=BiasArt.cards[cards[i].id-1];
    box.insertAdjacentHTML('afterbegin','<div class="stockPhoto">'+picture(a,'miniPhoto')+'<button data-open-card="'+a.id+'">View card</button></div>');
  });
  renderGallery();
  $('basebox').hidden=mode!=='base';$('issuebox').hidden=mode!=='base'||!baseAttached||chain.initialized()||!chain.isIssuer();
  $('modeDetails').textContent={local:'A local simulation with six roles. You control the demo. This tab keeps your walkthrough when refreshed.',evm:'The Solidity contract runs on a fresh in-browser Ethereum chain. Each action uses a test signer. Refreshing creates a new session.',base:'Public testnet mode. Wallet confirmations authorize real testnet transactions. Each browser keeps its own wish list.'}[mode];
  $('ledger').innerHTML=receipts.slice().reverse().map(r=>'<li><b>'+h(r.label)+'</b><br><span class="minor">'+(mode==='base'&&/^0x[0-9a-f]{64}$/i.test(r.hash)?'<a target="_blank" rel="noreferrer" href="https://sepolia.basescan.org/tx/'+h(r.hash)+'">'+h(r.hash)+'</a>':h(r.hash||'Local simulation'))+'</span></li>').join('')||'<li>No actions recorded yet.</li>';
}
async function task(fn){
  if(busy)return;
  busy=true;document.body.style.cursor='progress';say('Working…');
  try{await fn();await sync();render();save();if($('message').textContent==='Working…')say('Done.');}
  catch(err){say(err.shortMessage||err.message||String(err));try{await sync();render();}catch{}}
  finally{busy=false;document.body.style.cursor='';}
}
async function action(cmd,arg){
  if(mode==='local') local=M.change(local,cmd,role,arg);
  const hash=mode==='local'?'':await chain.send(cmd,role,arg);
  const text={consent:'Approval recorded',withdraw:'Approval withdrawn',settle:'Loop settled atomically',claim:'Claim locked for shipping',dispatch:'Warehouse dispatch recorded'}[cmd];
  receipts.push({label:text+' · '+(roles[role]||'test wallet'),hash});
  if(cmd==='settle')active=null;
  say(text+'.');
}
async function bind(address){
  await chain.attach(address);baseAttached=true;
  $('address').value=address;$('contract').textContent='Contract · '+address;
  role=chain.holder()>=0?chain.holder():(chain.isIssuer()?6:-1);
}
function loadShared(){
  if(!q.has('loop')||q.get('contract')?.toLowerCase()!==$('address').value.toLowerCase())return;
  try{const p=JSON.parse(q.get('loop'));if(p.ids?.length<=3)active=p;}catch{}
}
async function network(next){
  if(next==='local' && mode==='local'){say('Local walkthrough is active.');return;}
  const prepared=next==='local'?null:await BiasChain.prepare(next);
  const old=chain;
  if(old?.raw?.removeListener && old.handle){for(const event of ['accountsChanged','chainChanged'])old.raw.removeListener(event,old.handle);}
  chain=prepared;mode=next;receipts=[];active=null;wishes=[...M.defaults];baseAttached=false;$('contract').textContent='';
  role=mode==='base'?-1:0;
  if(mode==='base'){
    chain.handle=()=>location.reload();
    for(const event of ['accountsChanged','chainChanged'])chain.raw.on?.(event,chain.handle);
    if(/^0x[0-9a-f]{40}$/i.test(q.get('contract')||'')){await bind(q.get('contract'));loadShared();}
  }
  if(mode==='evm'){$('contract').textContent='Session contract · '+await chain.address();receipts.push({label:'Contract deployed and six demo claims issued',hash:'Local browser EVM'});}
  if(mode==='local'){try{const saved=JSON.parse(sessionStorage.getItem('biasloop.v1'));if(saved){local=saved.local;active=saved.active;wishes=saved.wishes;receipts=saved.receipts;}}catch{}}
  say(names[mode]+' ready.');
}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>showTab(b.dataset.tab));
function economics(){
  const fields=[$('swapcost'),$('bookvalue')],values=fields.map(x=>x.valueAsNumber);
  if(values.some(n=>!Number.isFinite(n)||n<0)){ $('savings').textContent='Enter two nonnegative amounts.';return; }
  const [cost,value]=values,net=39000-cost-value;
  const krw=x=>new Intl.NumberFormat('en-US',{style:'currency',currency:'KRW',maximumFractionDigits:0}).format(x);
  $('savings').textContent='Cash outlay difference: '+krw(39000-cost)+'. After the value given up: '+krw(net)+'.';
}
for(const id of ['swapcost','bookvalue'])$(id).oninput=economics;
economics();
document.querySelector('.brand').onclick=e=>{e.preventDefault();showTab('catalog');window.scrollTo(0,0);};
setupGallery();
$('stock').onclick=e=>{const b=e.target.closest('[data-open-card]');if(b)openCard(Number(b.dataset.openCard));};
for(const id of ['role','stockRole','galleryRole']) $(id).onchange=e=>{role=Number(e.target.value);render();};
$('rule').onchange=()=>render();
$('wish').onchange=e=>{if(role<0||role>5)return;wishes[role]=Number(e.target.value);render();save();say('Preference saved. Existing signed offers retain their exact terms until withdrawn or expired.');};
document.querySelector('main').addEventListener('click',e=>{
  const b=e.target.closest('[data-do]');if(!b)return;
  task(async()=>{
    const cmd=b.dataset.do,n=b.dataset.id;
    if(cmd==='review'){active=M.proposal(cards,n.split(',').map(Number));say('Review the card each person receives before approving.');}
    else if(cmd==='dismiss'){active=null;say('Proposal dismissed.');}
    else if(cmd==='share'){
      const u=new URL(location.href);u.search='';u.searchParams.set('contract',await chain.address());u.searchParams.set('loop',JSON.stringify(active));await navigator.clipboard.writeText(u.href);say('Proposal link copied. Other holders can open it and connect to Base Sepolia.');
    }else await action(cmd,['settle','consent'].includes(cmd)?active:Number(n));
  });
});
for(const id of ['local','evm','base'])$(id).onclick=()=>task(()=>network(id));
$('attach').onclick=()=>task(async()=>{await bind($('address').value.trim());loadShared();say('Contract loaded.');});
$('deploy').onclick=()=>task(async()=>{const addr=await chain.deploy();await bind(addr);say('Contract deployed. The issuer can now open the six-card batch.');});
$('issue').onclick=()=>task(async()=>{const tx=await chain.open($('holders').value.trim().split(/[\s,]+/));await bind(await chain.address());receipts.push({label:'Six demo claims issued',hash:tx});say('Batch opened.');});
$('reset').onclick=()=>task(async()=>{if(mode!=='local'){say('Switch to Local walkthrough to reset its sample data.');return;}local=M.fresh();active=null;wishes=[...M.defaults];receipts=[];role=0;say('Walkthrough reset.');});
if(q.has('contract')){showTab('network');say('Connect to Base Sepolia to load the shared contract and proposal.');}
sync().then(render);
setInterval(()=>{if(mode==='base'&&baseAttached&&!busy){task(async()=>{say('Testnet state refreshed.');});}else if(active&&!busy){render();}},20000);
