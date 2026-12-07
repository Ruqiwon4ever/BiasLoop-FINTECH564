'use strict';
const Batch=(()=>{
  const cutoff=()=>mode==='local'?local.cutoff:chain?.cutoff()||0;
  const closed=()=>Boolean(cutoff() && M.now()>=cutoff());
  const propose=ids=>M.proposal(cards,ids,mode==='local'?M.now():chain.proposalTime(M.now()),cutoff()||Infinity);
  const verified=()=>mode!=='local' && Boolean(chain?.loaded());
  const scope=()=>mode==='local'?'Local simulation':mode==='evm'?'Browser EVM':'Base Sepolia';
  function copies(id){return cards.filter(item=>Shelf.referenceFor(item.id)?.c.id===id);}
  function swappable(id){return verified()&&!closed()&&copies(id).some(item=>item.status===1);}
  function badge(id){
    const stock=copies(id),n=stock.filter(i=>i.status===1).length;
    if(!stock.length)return ['Catalog reference','ref'];
    if(!verified())return [n&&!closed()?'Simulated holding':'Simulated · locked','sim'];
    if(!n||closed())return [scope()+' · swap locked','locked'];
    return [scope()+' · '+n+' open claim'+(n===1?'':'s'),'live'];
  }
  const types=[['Sticker',/sticker/i],['Postcard',/postcard/i],['Poster',/poster/i],['Ticket',/\bticket\b/i],['Photo print',/photo print/i],['Polaroid-style card',/polaroid/i],['Photocard',/photocard|objekt|visual card|concept card|symbol card|trading card/i]];
  const benefits=[['POB',/pre.?order|\bpob\b/i],['Lucky draw',/lucky draw/i],['Video call',/video call|fancall/i],['Fansign',/fansign|fan sign/i],['Tour VIP',/\bvip\b/i],['Merch card',/merch photocard/i],['Album PC',/album photocard/i],['Brand collaboration',/brand collaboration/i]];
  const shops=[['FANS SHOP',/fans\s?shop/i],['MusicPlant',/music\s?plant/i],['YES24',/yes\s?24/i],['MAKESTAR',/makestar/i],['Sony Music Japan',/sony music japan/i],['K-MONSTAR',/k-monstar/i],['Counting Stars',/counting stars/i],['Soundwave',/soundwave/i],['Apple Music',/apple music/i],['Withfans / Yizhiyu',/withfans|yizhiyu/i],['Ktown4u',/ktown4u/i],['hello82',/hello82/i],['Music Korea',/music\s?korea/i],['HMV',/\bhmv\b/i],['Jump Up',/jump\s?up/i],['IDOUSTAGE',/idoustage/i]];
  function metadata(c){
    const raw=c.variant||'',item=types.find(x=>x[1].test(raw))?.[0]||'Item type unlisted';
    const benefit=benefits.find(x=>x[1].test(raw))?.[0]||c.kind;
    const shop=shops.find(x=>x[1].test(raw))?.[0]||'Channel unlisted';
    const version=raw.match(/\b(?:are you alive|japan [a-z]|[a-z]|planet|photobook|binder|pattern|yg tag|wallflower|loved ive|standard|neptune|digipack|platform|keyring|nfc|limited|compact|zine) (?:version|ver\.)/i)?.[0];
    const round=raw.match(/\bround\s+\d+\b/i)?.[0];
    return {item,benefit,shop,edition:[version,round].filter(Boolean).join(' · ')||'Version unlisted'};
  }
  function pills(c){
    const a=metadata(c),[status,style]=badge(c.id);
    const first=(a.shop==='Channel unlisted'?'':a.shop+' · ')+a.benefit;
    return '<span class="batch-tags"><span>'+h(first)+'</span><span>'+h(a.item)+' · '+h(a.edition)+'</span><span class="'+style+'">'+h(status)+'</span></span>';
  }
  function releaseFields(c){
    const a=metadata(c);
    return '<dl class="edition-fields">'+[['Item',a.item],['Benefit',a.benefit],['Channel',a.shop],['Version',a.edition]].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+h(v)+'</dd></div>').join('')+'</dl>';
  }
  function comparison(give,take){
    if(!give||!take)return '';
    const a=metadata(give.c),b=metadata(take.c),differences=[];
    if(give.c.album!==take.c.album)differences.push('different releases');
    if(a.benefit!==b.benefit)differences.push(a.benefit+' → '+b.benefit);
    if(a.shop!==b.shop && ![a.shop,b.shop].includes('Channel unlisted'))differences.push(a.shop+' → '+b.shop);
    if(a.item!==b.item)differences.push(a.item+' → '+b.item);
    if(a.edition!==b.edition && ![a.edition,b.edition].includes('Version unlisted'))differences.push(a.edition+' → '+b.edition);
    return differences.length?'<p class="edition-comparison"><strong>Edition check</strong> · '+h(differences.join(' · '))+'</p>':'';
  }
  function timeline(){
    if(!cards.length)return '<p class="minor">Load an issued batch to see its dispatch window.</p>';
    const end=cutoff(),stamp=end?new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Seoul',dateStyle:'medium',timeStyle:'short'}).format(new Date(end*1000))+' KST':'No batch cutoff in this contract version';
    const groups=[...new Set(cards.map(c=>Shelf.referenceFor(c.id)?.m.group.name).filter(Boolean))];
    const group=groups.length===1?groups[0]:'Mixed collection';
    const address=chain?.loaded()||'';
    const batch=group+' · Warehouse demo batch'+(address?' · '+address.slice(0,6)+'…'+address.slice(-4):'');
    return '<section class="window-strip" aria-label="Pre-shipment window"><p class="eyebrow">'+h(batch)+'</p><div><strong>Pre-shipment window</strong> <small>'+h(scope())+' · '+cards.length+' demo claims</small></div><ol><li>Inventory recorded</li><li class="'+(closed()?'':'current')+'">'+(closed()?'Swap window closed':'Swap window open')+'</li><li>Redeem & dispatch</li></ol><div class="window-note">'+h(stamp)+(end?' · <b data-timer="'+end+'"></b>':'')+'</div><p class="window-rules">A claim can be redeemed once. Swaps close at cutoff, and incomplete or expired proposals cannot settle.</p></section>';
  }
  function tick(){
    document.querySelectorAll('[data-timer]').forEach(el=>{
      const left=Math.max(0,Number(el.dataset.timer)-M.now()),pad=n=>String(n).padStart(2,'0');
      el.textContent=left?pad(Math.floor(left/3600))+':'+pad(Math.floor(left/60)%60)+':'+pad(left%60)+' left':'Closed';
    });
  }
  function availableCard(c){return ['Photocard','Polaroid-style card'].includes(metadata(c).item);}
  function seed(m){return m.cards.find(availableCard);}
  function demoButton(c){
    return '<button class="primary" data-demo-edition="'+h(c?.id||'tour')+'">'+(c?'Try a 3-way swap with this edition':'Open tripleS three-way demo')+'</button>';
  }
  function memberIntro(m){
    const issued=m.cards.filter(c=>swappable(c.id)).length;
    return '<div class="member-batch"><div><p class="eyebrow">'+(issued?'Active event batch':'Catalog preview · wishlist only')+'</p><h3>'+ (issued?issued+' swappable edition'+(issued===1?'':'s')+' in this batch':'Try the warehouse swap')+'</h3><p>'+(issued?'Inspect a stored claim to choose an exact edition.':'No open warehouse claims for these editions here. Visit the tripleS pool or start a fresh edition-specific rehearsal.')+'</p></div><div class="actions">'+(issued?'<button class="primary" data-live-ref="'+m.cards.find(c=>swappable(c.id)).id+'">Review a swappable claim</button>':demoButton(seed(m))+'<button data-active-tour>Open tripleS tour swap pool →</button>')+'</div></div>';
  }
  function detailActions(c){
    const [status]=badge(c.id),enabled=availableCard(c);
    if(swappable(c.id))return '<div class="edition-actions"><b>'+h(status)+'</b><p>This exact edition is stored in the attached contract. Review the offer in the current batch.</p><button class="primary" data-live-ref="'+h(c.id)+'">Review this edition in Exchange</button></div>';
    return '<div class="edition-actions"><b>'+h(status)+'</b><p>'+(enabled?'Start a fresh browser EVM batch with this exact edition as the card you receive.':'Save this catalog item to your binder or try the tripleS photocard batch.')+'</p>'+demoButton(enabled?c:null)+'</div>';
  }
  function makeEditions(ref){
    const group=ref.m.group,others=group.members.filter(m=>m!==ref.m);
    if(group.slug==='babymonster')others.sort((a,b)=>rank(a)-rank(b));
    function rank(m){const i=['ahyeon','asa','ruka'].indexOf(m.slug);return i<0?4:i;}
    const desired=metadata(ref.c);
    function similarity(c){
      const other=metadata(c);
      return (c.album===ref.c.album?8:0)+(other.benefit===desired.benefit?4:0)+(other.item===desired.item?2:0)+(desired.edition!=='Version unlisted'&&desired.edition===other.edition?1:0);
    }
    const companions=others.map(m=>m.cards.filter(availableCard).sort((a,b)=>similarity(b)-similarity(a))[0]).filter(Boolean);
    if(companions.length<2)throw Error('This group needs two more identified photocard editions for the demo.');
    return [companions[0].id,ref.c.id,companions[1].id];
  }
  async function launch(key){
    const ref=key==='tour'?null:Shelf.byId(key);
    if(key!=='tour'&&(!ref||!availableCard(ref.c)))throw Error('Select a documented photocard edition.');
    await network('evm',ref?makeEditions(ref):null);
    await sync();$('rule').value='3';active=propose([1,2,3]);votes=[];
    if($('albumDialog').open)$('albumDialog').close();
    goTo('exchange');say('Three claims are ready. Compare your offer and the card you receive, then approve.');
  }
  async function reviewLive(id){
    await sync();
    const stock=copies(id).filter(c=>c.status===1);
    if(!stock.length||closed())throw Error('This claim has been locked or the exchange window has closed.');
    const item=stock.find(c=>c.owner!==role)||stock[0];
    if(role>=0&&role<6&&item.owner!==role)wishes[role]=item.id-1;
    const ring=Collection.matches().rings.find(r=>r.includes(item.id)&&r.some(n=>cards.find(c=>c.id===n)?.owner===role));
    if(pendingSigned()){
      if($('albumDialog').open)$('albumDialog').close();
      goTo('exchange');say('Preference saved. Your signed proposal is still available for settlement or withdrawal.');return;
    }
    if(ring){let reuse=false;
      if(active&&active.ids.join()===ring.join()){try{M.current(cards,active);reuse=true;}catch{}}
      if(!reuse)active=propose(ring);
    }else active=null;
    if($('albumDialog').open)$('albumDialog').close();
    goTo('exchange');say(ring?'Review the exact transfers and existing approvals.':'This claim is in storage. A compatible loop is still needed.');
  }
  function pendingSigned(){
    if(!active||!votes.length||closed())return false;
    try{M.current(cards,active);return true;}catch{return false;}
  }
  function progress(n){return '<div class="sign-progress"><progress max="'+n+'" value="'+votes.length+'"></progress> <b>'+votes.length+'/'+n+' signed</b></div>';}
  function loopSummary(items){
    const flow=[items[0],...items.slice(1).reverse()],names=flow.map(c=>M.aliases[c.owner]),path=names.concat(names[0]).join(' → '),n=items.length;
    const svg=n===3?'<svg class="loop-map" viewBox="0 0 260 105" role="img" aria-label="'+h(path)+'"><path d="M145 16 L208 66 M202 82 L61 82 M53 64 L111 18" stroke="currentColor" stroke-width="2" fill="none"/><path d="m207 56 2 12-12-2 M72 87l-13-5 13-5 M101 20l12-2-3 12" fill="none" stroke="currentColor" stroke-width="2"/>'+[[130,16],[229,87],[32,87]].map(([x,y],i)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle">'+h(names[i])+'</text>').join('')+'</svg>':'';
    return '<div class="loop-summary">'+(n===3?Desk.triangle(flow,path):svg)+'<div><small>Direction of card transfers</small><b>'+h(path)+'</b><p><strong>Atomic swap:</strong> '+(mode==='local'?'Simulated here. ':'')+'All '+n+' transfers settle in one transaction, or no cards move.</p>'+progress(n)+'</div></div>';
  }
  function receiptHTML(r){
    const hash=/^0x[a-f0-9]{64}$/i.test(r.hash||'')?r.hash:'';
    const code=hash?(r.network||mode)==='base'?'<a href="https://sepolia.basescan.org/tx/'+hash+'" target="_blank" rel="noreferrer">'+hash+' ↗</a>':'<code>'+hash+'</code>':'';
    return '<li><strong>'+h(r.label)+'</strong><span class="receipt-state">'+h(r.status||(mode==='local'?'Simulated':'Confirmed'))+'</span>'+(r.method?'<details><summary>Transaction details</summary><small>'+h(r.method)+(r.status==='Signed off-chain'?'':'()')+'</small><small>'+h(r.diff||'Ownership unchanged or unavailable')+'</small></details>':'')+(r.reason?'<small>'+h(r.reason)+'</small>':'')+code+'</li>';
  }
  function renderPanels(){
    const contract=chain?.loaded()||'';
    $('mode').textContent=scope()+(verified()?' · bytecode matched':'');
    $('contractBadge').innerHTML=contract?(mode==='base'?'<a target="_blank" rel="noreferrer" href="https://sepolia.basescan.org/address/'+h(contract)+'">'+h(contract)+' ↗</a>':'<code>'+h(contract)+'</code>'):'No contract attached';
    $('window').innerHTML=timeline();
    $('tradeFeed').innerHTML=receipts.slice(-4).reverse().map(receiptHTML).join('')||'<li>No actions in this session yet.</li>';
    $('ledger').innerHTML=receipts.slice().reverse().map(receiptHTML).join('')||'<li>No actions recorded yet.</li>';
    $('boxReceipts').innerHTML=receipts.filter(r=>r.who?.includes(role)).slice().reverse().map(receiptHTML).join('')||'<li>No receipts for this role yet.</li>';
    let items=[];try{if(!closed())items=M.current(cards,active);}catch{}
    const i=items.findIndex(c=>c.owner===role);
    $('boxProposal').innerHTML=i<0?'<p>No active proposal for this role.</p><a href="#exchange">Find a loop →</a>':progress(items.length)+Shelf.swapLine(items[i],items[(i+1)%items.length],votes.includes(role))+'<a href="#exchange">Review all transfers →</a>';
    $('boxStatus').textContent=(closed()?'Window closed':verified()?'Contract claims':'Simulated claims')+' · '+scope();tick();
  }
  function init(){
    document.addEventListener('click',e=>{const b=e.target.closest('[data-demo-edition]');if(b)task(()=>launch(b.dataset.demoEdition));const live=e.target.closest('[data-live-ref]');if(live)task(()=>reviewLive(live.dataset.liveRef));});
    let last=0;
    setInterval(()=>{const state=closed()?2:active&&active.deadline<=M.now()?1:0;if(last!==state&&!busy){last=state;render();}else tick();},1000);
  }
  return {init,tick,metadata,pendingSigned,comparison,renderPanels,closed,cutoff,propose,badge,swappable,pills,releaseFields,timeline,memberIntro,detailActions,loopSummary,receiptHTML};
})();
