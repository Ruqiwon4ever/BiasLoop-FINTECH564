'use strict';
const Collection = (() => {
  const selectedHoldings = new Map();
  const collector = () => role >= 0 && role < M.aliases.length;
  function holding(owner=role) {
    const mine=cards.filter(c=>c.owner===owner && c.status===1);
    return mine.find(c=>c.id===(mode==='local'?local.offers?.[owner]:selectedHoldings.get(owner))) || mine[0];
  }
  function offer(id) {
    if(mode==='local'){local.offers??={};local.offers[role]=id;}
    else selectedHoldings.set(role,id);
  }
  function wanted(owner=role) {
    return mode==='local' && local.wantRefs?.[owner] ? Shelf.byId(local.wantRefs[owner]) : Shelf.referenceFor(wishes[owner]+1);
  }
  function matchingInputs() {
    const offers={}, desires=[...wishes];
    for(let i=0;i<M.aliases.length;i++){
      offers[i]=holding(i)?.id;
      if(mode==='local' && local.wantRefs?.[i]){
        desires[i]=cards.filter(c=>Shelf.referenceFor(c.id)?.c.id===local.wantRefs[i]).map(c=>c.id-1);
      }
    }
    return {desires,offers};
  }
  function matches(size=Number($('rule').value)) {
    if(Batch.closed())return {rings:[],count:0};
    const {desires,offers}=matchingInputs();
    return M.matches(cards,desires,size,offers);
  }
  function pairCard(ref,label,action,extra=''){
    const attrs=action || '';
    return '<button class="pair-item" '+attrs+'><span class="pair-img">'+(ref?Shelf.front(ref.m,ref.c,true):'<span class="empty-slot">＋</span>')+'</span><span class="pair-copy"><small>'+h(label)+'</small><strong>'+h(ref?.m.name||'Choose a card')+'</strong><span>'+h(ref?.c.album||'Browse available cards')+'</span>'+(ref?'<span class="edition">'+h(ref.c.variant)+'</span>'+Batch.pills(ref.c):'')+extra+'</span></button>';
  }
  function renderPair(){
    if(!collector()){$('visualPair').innerHTML='';return;}
    const give=holding(),take=wanted(),a=give?Shelf.referenceFor(give.id):null;
    $('visualPair').innerHTML='<div class="trade-pics">'+pairCard(a,'My holding',(Batch.closed()?'disabled':'data-pick="holding"'),'<b class="choose-card">Choose holding</b>')+'<span class="swap-arrow" aria-hidden="true">⇄</span>'+pairCard(take,'My wanted card',(Batch.closed()?'disabled':'data-pick="wanted"'),((mode!=='local'||!local.wantRefs?.[role])&&cards.find(c=>c.id===wishes[role]+1)?Intake.fields(cards.find(c=>c.id===wishes[role]+1)):'')+'<b class="choose-card">Choose wanted card</b>')+'</div>'+Batch.comparison(a,take);
  }
  function renderStock(){
    const staff=role===6, list=cards.filter(c=>staff?c.status===2:c.owner===role);
    $('stockTitle').textContent=staff?'Warehouse dispatch queue':'MY BOX';
    $('stockHelp').textContent=staff?'Choose a locked claim to record its simulated dispatch.':'Review your card and edition. Claiming it for shipping closes it to further swaps.';
    $('stock').innerHTML=list.map(item=>{
      const ref=Shelf.referenceFor(item.id);if(!ref)return '';
      const {m,c}=ref, act=item.status===1?button('Review shipping lock','claim',item.id,false,'primary'):staff?Packing.controls(item):'';
      return '<article class="cardbox my-claim"><button class="claim-preview" aria-label="View '+h(m.name)+' card" data-open-card="'+item.id+'">'+Shelf.front(m,c,true)+'</button><div class="claim-copy"><p class="eyebrow">'+h(m.group.name)+' · '+h(m.name)+'</p><h3>'+h(c.album)+'</h3><p>'+h(c.variant)+'</p>'+Intake.fields(item)+'<div class="claim-status"><span class="tag">'+(item.status===2?'Locked for shipping':M.states[item.status])+'</span><small>Claim #'+String(item.id).padStart(3,'0')+'</small></div>'+(staff?'<p><strong>Ship to '+h(roles[item.owner])+'</strong> · Final claim holder</p>':'')+(!staff&&item.status===1&&!Batch.closed()?'<button data-box-offer="'+item.id+'">Offer this claim</button>':'')+act+'<p class="dispatch-note">One redemption locks this claim against future transfers. The warehouse verifies the physical item and handles delivery or damage evidence off-chain.</p></div></article>';
    }).join('')||'<p class="empty">'+(staff?'No claims are waiting for dispatch.':role<0?'Connect a registered holder wallet to see its claims.':'You have no issued claims in this batch.')+'</p>';
  }
  let side='',scope='';
  function picker(modeSide) {
    if(!collector()||Batch.closed())return;
    side=modeSide;scope=side==='holding'?'mine':'all';
    $('pickSearch').value='';$('pickPage').value='1';$('pickTitle').textContent=side==='holding'?'Choose my holding':'Choose my wanted card';
    $('pickHelp').textContent=side==='holding'?(mode==='local'?'Select a stored claim or use a catalog card as a new simulated holding. Each added copy stays in this walkthrough.':'Only stored claims belonging to your current account can be offered.'):(mode==='local'?'Select the exact edition. A loop becomes available when another participant offers a matching copy.':'Choose another stored claim in this batch.');
    drawPicker();$('pickDialog').showModal();
  }
  function drawPicker(){
    const b=Shelf.binder(), all=Shelf.all(), mine=cards.filter(c=>c.owner===role && c.status===1);
    const mineIds=new Set(mine.map(c=>Shelf.referenceFor(c.id)?.c.id));
    const otherIds=new Set(cards.filter(c=>c.owner!==role && c.status===1).map(c=>Shelf.referenceFor(c.id)?.c.id));
    const filters=side==='holding'?(mode==='local'?[['mine','My holdings & owned list'],['all','Entire catalog']]:[['mine','My holdings']]):(mode==='local'?[['all','Entire catalog'],['available','In this batch'],['saved','Wanted list']]:[['available','In this batch']]);
    if(!filters.some(k=>k[0]===scope))scope=filters[0][0];
    $('pickScopes').innerHTML=filters.map(([key,name])=>'<button data-scope="'+key+'" aria-pressed="'+(scope===key)+'">'+name+'</button>').join('');
    const query=$('pickSearch').value.trim().toLowerCase();
    const rows=all.filter(({m,c})=>{
      if(!query.split(/\s+/).every(term=>Gallery.searchable(m,c).includes(term)))return false;
      if(side==='holding'){
        if(mode!=='local')return mineIds.has(c.id);
        if(!mineIds.has(c.id) && local.cards.some(item=>item.registrant===role && item.refId===c.id))return false;
        return scope==='all'||mineIds.has(c.id)||b.own.includes(c.id);
      }
      return scope==='available'?otherIds.has(c.id):scope==='saved'?b.want.includes(c.id):true;
    });
    if(side==='holding')rows.sort((a,b)=>Number(mineIds.has(b.c.id))-Number(mineIds.has(a.c.id)));
    const choices=rows.flatMap(ref=>{
      if(side==='wanted' && scope==='available'){
        return cards.filter(x=>x.status===1 && x.owner!==role && Shelf.referenceFor(x.id)?.c.id===ref.c.id).map(copy=>({...ref,copy}));
      }
      if(side!=='holding')return [ref];
      const copies=mine.filter(copy=>Shelf.referenceFor(copy.id)?.c.id===ref.c.id);
      return copies.length?copies.map(copy=>({...ref,copy})): [ref];
    });
    const pages=Math.max(1,Math.ceil(choices.length/12)), page=Math.min(pages,Number($('pickPage').value)||1);
    $('pickPage').value=page;
    $('pickCount').textContent=choices.length+(choices.length===1?' card · Page ':' cards · Page ')+page+' of '+pages;
    $('pickPrev').disabled=page<=1;$('pickNext').disabled=page>=pages;
    $('pickItems').innerHTML=choices.slice((page-1)*12,page*12).map(({m,c,copy})=>'<button class="pick-tile" data-select-ref="'+c.id+'" data-copy="'+(copy?.id||'')+'"><span class="scan">'+Shelf.front(m,c)+'</span><small>'+h(m.group.name)+' · '+h(m.name)+'</small><strong>'+h(c.album)+'</strong><span>'+h(c.variant)+'</span>'+(copy?'<b>Claim #'+String(copy.id).padStart(3,'0')+'</b>'+Intake.fields(copy):side==='holding'?'<b>Add demo copy</b>':'')+'</button>').join('')||'<p class="empty">No cards match this selection.</p>';
  }
  function choose(id,copyId){
    const ref=Shelf.byId(id);if(!ref||!collector()||busy)return;
    if(side==='holding'){
      let item=cards.find(c=>(!copyId||c.id===copyId)&&c.owner===role && c.status===1 && Shelf.referenceFor(c.id)?.c.id===id);
      if(!item && mode==='local' && !local.cards.some(c=>c.registrant===role&&c.refId===id)){
        item={id:Math.max(7,...local.cards.map(c=>c.id))+1,owner:role,status:1,rev:1,refId:id,registrant:role};
        local.cards.push(item);cards=local.cards;Shelf.mark('own',id,true);
      }
      if(!item)return;
      offer(item.id);
    }else if(mode==='local'&&!copyId){local.wantRefs??={};local.wantRefs[role]=id;Shelf.mark('want',id,true);}
    else{
      const item=cards.find(c=>(!copyId||c.id===copyId)&&c.owner!==role&&c.status===1&&Shelf.referenceFor(c.id)?.c.id===id);
      if(!item)return;if(mode==='local'&&local.wantRefs)delete local.wantRefs[role];wishes[role]=item.id-1;
    }
    if (copyId && side==='wanted') ReviewTrial.observe('choose');
    const ring=matches().rings.find(ids=>ids.includes(holding()?.id));
    Offers.review(ring);
    $('pickDialog').close();save();render();
    say(Batch.pendingSigned()?'Selection saved. Your signed proposal remains active.':ring?'Matching loop available. Review the exact cards before approving.':'Selection saved. Waiting for a compatible offer in this batch.');
    if(mode!=='local')task(async()=>{await sync();});
  }
  function init(){
    $('visualPair').onclick=e=>{const b=e.target.closest('[data-pick]');if(b)picker(b.dataset.pick);};
    $('pickSearch').oninput=()=>{$('pickPage').value=1;drawPicker();};
    $('pickDialog').onclick=e=>{
      const b=e.target.closest('button');
      if(e.target===$('pickDialog')||b?.id==='pickClose')$('pickDialog').close();
      if(b?.dataset.scope){scope=b.dataset.scope;$('pickPage').value=1;drawPicker();}
      if(b?.dataset.selectRef)choose(b.dataset.selectRef,Number(b.dataset.copy));
      if(b?.id==='pickNext'||b?.id==='pickPrev'){$('pickPage').value=Number($('pickPage').value)+(b.id==='pickNext'?1:-1);drawPicker();$('pickDialog').scrollTop=0;}
    };
  }
  return {reset:()=>selectedHoldings.clear(),offer,holding,wanted,matches,matchingInputs,pairCard,renderPair,renderStock,init};
})();
